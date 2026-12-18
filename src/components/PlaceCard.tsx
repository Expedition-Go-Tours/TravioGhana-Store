import { PlaceDetailPage } from '../lib/storefrontPages'
import { createElement, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Gem,
  MapPin,
  Mountain,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react'
import OptimizedImage from './shared/OptimizedImage'
import { toPlaceWishlistItem, useOptionalWishlist } from '../context/WishlistContext'
import { trackPlaceClick, trackPlaceSaved } from '../lib/analytics'
import { placeIcon } from '../lib/placeIcons'
import { placeSignature } from '../data/placeSignatures'
import { derivePlaceBadges, placeKindBadge, placeKindOf } from '../lib/exploreBadges'
import type { PlaceSummary, PlaceTag } from '../hooks/usePlaces'
import './TourCard.css'
import './PlaceCard.css'
import './ContinueExploringCard.css'

const PLACE_TAGS: Record<PlaceTag, { label: string; Icon: LucideIcon }> = {
  featured: { label: 'Featured', Icon: Sparkles },
  popular: { label: 'Popular', Icon: TrendingUp },
  'hidden-gem': { label: 'Hidden gem', Icon: Gem },
  'top-rated': { label: 'Top rated', Icon: Star },
  family: { label: 'Family-friendly', Icon: Users },
  scenic: { label: 'Scenic', Icon: Mountain },
}

export function PlaceTagChips({ tags, showIcon = true }: { tags?: PlaceTag[]; showIcon?: boolean }) {
  if (!tags?.length) return null
  return (
    <>
      {tags.map((tag) => {
        const meta = PLACE_TAGS[tag]
        if (!meta) return null
        return (
          <span key={tag} className={`tour-card-badge place-card__tag place-card__tag--${tag}`}>
            {showIcon && <meta.Icon size={12} strokeWidth={2.2} aria-hidden="true" />}
            {meta.label}
          </span>
        )
      })}
    </>
  )
}

// Keep the indicator to five dots and slide the window with the active photo.
const MAX_PHOTO_DOTS = 5
/** Above this length the title drops to the smaller step, as the design does. */
const LONG_TITLE = 26

/** Warm the lazy place-detail chunk on hover/focus/touch so the click does not
 *  pay a route-fallback loader before the page's own skeleton appears. */
let placeDetailWarmed = false
function warmPlaceDetailChunk() {
  if (placeDetailWarmed) return
  placeDetailWarmed = true
  void PlaceDetailPage.preload().catch(() => {})
}

interface PlaceCardProps {
  place: PlaceSummary
  /** Priority image loading for the first row above the fold. */
  priority?: boolean
  /** Where the card sits, for analytics. */
  section?: string
  position?: number
  /**
   * `results` adds the decision-making metadata the /places catalogue returns
   * (category, tour count and a short description) so result cards do not look
   * emptier than the home rails.
   */
  variant?: 'default' | 'results'
}

interface PlaceScore {
  rating: number
  reviews: number | null
  source: 'tripadvisor' | 'travio'
}

/**
 * The place card: a portrait photo with the save control, photo arrows and
 * photo dots, then the place's name, where it is, its one-line signature and a
 * ruled footer.
 *
 * The whole card reads as one unit and navigates as one, but only the title is
 * a tab stop. The photo and the footer cue are real links with `tabIndex={-1}`
 * so a mouse or a thumb can hit them while a keyboard or screen reader meets
 * every card exactly once. The gallery is one more control: the dot strip is a
 * single tab stop that steps with the arrow keys, and the arrow buttons are
 * pointer affordances for it.
 */
export default function PlaceCard({ place, priority = false, section = 'places', position = 0, variant = 'default' }: PlaceCardProps) {
  const wishlist = useOptionalWishlist()
  const itemId = place.id || place.slug || place.name
  const saved = wishlist?.isInWishlist(itemId) ?? false

  const [current, setCurrent] = useState(0)
  const photos = [...new Set([place.image, ...(place.photos ?? [])].filter(Boolean) as string[])]
  const slides = photos
  const isCarousel = photos.length > 1
  const signatureIcon = placeIcon(place.category)
  const dotStart = Math.max(
    0,
    Math.min(current - Math.floor(MAX_PHOTO_DOTS / 2), slides.length - MAX_PHOTO_DOTS),
  )
  const visibleDots = slides
    .slice(dotStart, dotStart + MAX_PHOTO_DOTS)
    .map((_, index) => dotStart + index)

  useEffect(() => {
    // A card can be replaced by another place in the same rail slot; never
    // leave the carousel pointing at a photo the new gallery does not have.
    setCurrent(0)
  }, [itemId])

  const goTo = (direction: -1 | 1) => {
    setCurrent((index) => (index + direction + slides.length) % slides.length)
  }

  // The dot strip is the card's one photo control for keyboards and assistive
  // tech: one tab stop, with Left/Right/Home/End stepping through the gallery
  // the way the arrows and swipes do for a pointer or a thumb.
  const dotsRef = useRef<HTMLDivElement | null>(null)
  const focusDotRef = useRef(false)

  // A keyboard step moves the roving tabindex to the new dot — carry focus
  // with it, so the strip stays one tab stop and lands where the eye is.
  useEffect(() => {
    if (!focusDotRef.current) return
    focusDotRef.current = false
    dotsRef.current
      ?.querySelector<HTMLButtonElement>(`[data-index="${current}"]`)
      ?.focus()
  }, [current])

  const onDotsKeyDown = (event: React.KeyboardEvent) => {
    let next: number | null = null
    if (event.key === 'ArrowLeft') next = (current - 1 + slides.length) % slides.length
    else if (event.key === 'ArrowRight') next = (current + 1) % slides.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = slides.length - 1
    if (next == null) return
    event.preventDefault()
    event.stopPropagation()
    focusDotRef.current = true
    setCurrent(next)
  }

  // Swipe the photo strip to move between images. Read start/end positions
  // only (touch-action: pan-y keeps the page scrolling) and swallow the click
  // the browser fires after a swipe so it cannot open the place while the
  // traveller is browsing photos.
  const touchStartX = useRef<number | null>(null)
  const swipeJustHappened = useRef(false)
  const onShotTouchStart = (e: React.TouchEvent) => {
    if (!isCarousel) return
    touchStartX.current = e.touches[0]?.clientX ?? null
  }
  const onShotTouchEnd = (e: React.TouchEvent) => {
    if (!isCarousel) return
    const start = touchStartX.current
    touchStartX.current = null
    if (start == null) return
    const end = e.changedTouches[0]?.clientX ?? start
    const dx = end - start
    if (Math.abs(dx) > 40) {
      swipeJustHappened.current = true
      if (dx > 0) goTo(-1)
      else goTo(1)
    }
  }

  const town = place.city || place.region
  const location = [town, place.region && town !== place.region ? place.region : null]
    .filter(Boolean)
    .join(', ')
  const href = place.slug ? `/places/${place.slug}` : `/places?q=${encodeURIComponent(place.name)}`
  const signature = placeSignature(place.slug)
  const isLongTitle = place.name.length > LONG_TITLE

  /**
   * One score, from the best source that has one. Tripadvisor is a real
   * traveller rating with an auditable review count; a Travio review mean is
   * ours. They are never blended — the label names the source.
   */
  const score: PlaceScore | null = (() => {
    const tripadvisorRating = place.tripadvisorRating
    if (tripadvisorRating != null && tripadvisorRating > 0) {
      return {
        rating: tripadvisorRating,
        reviews: place.tripadvisorReviewCount ?? null,
        source: 'tripadvisor',
      }
    }
    const travioRating = place.reviewAvgRating
    if (travioRating != null && travioRating > 0 && (place.reviewCount ?? 0) > 0) {
      return { rating: travioRating, reviews: place.reviewCount ?? null, source: 'travio' }
    }
    return null
  })()

  const scoreLabel = score
    ? `${score.rating.toFixed(1)} out of 5${score.reviews != null ? `, ${score.reviews.toLocaleString()} reviews` : ''} on ${score.source === 'tripadvisor' ? 'Tripadvisor' : 'Travio'}`
    : null

  const placeKind = placeKindOf(place)
  const typeBadge = placeKindBadge(placeKind)
  const resultBadges =
    variant === 'results'
      ? derivePlaceBadges({
          name: place.name,
          category: place.category,
          placeType: place.type,
          placeKind,
          tags: place.tags,
          tourCount: place.tourCount,
          region: place.region,
          score: score?.rating ?? null,
        })
      : []

  const onNavigate = () => {
    if (swipeJustHappened.current) {
      swipeJustHappened.current = false
      return false
    }
    trackPlaceClick(itemId, section, position, place.category, place.region)
    return true
  }

  const toggleSaved = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!wishlist) return
    trackPlaceSaved(itemId, saved ? 'remove' : 'add')
    if (saved) wishlist.removeFromWishlist(itemId)
    else wishlist.addToWishlist(toPlaceWishlistItem(place))
  }

  return (
    <article
      className={`place-card${variant === 'results' ? ' place-card--results' : ''}`}
      onMouseEnter={warmPlaceDetailChunk}
      onFocus={warmPlaceDetailChunk}
      onTouchStart={warmPlaceDetailChunk}
    >
      <div className="place-card__shot" onTouchStart={onShotTouchStart} onTouchEnd={onShotTouchEnd}>
        <Link
          to={href}
          className="place-card__shot-link"
          tabIndex={-1}
          aria-hidden="true"
          onClick={(event) => {
            if (!onNavigate()) event.preventDefault()
          }}
        >
          {slides.length > 0 ? (
            <div className="place-card__slides" style={{ transform: `translateX(-${current * 100}%)` }}>
              {slides.map((src, index) => (
                <div key={`${src}-${index}`} className="place-card__slide">
                  {/* Mount only the visible slide and its neighbours — a
                      five-photo card used to fetch every photo up front. */}
                  {Math.abs(index - current) <= 1 && (
                    <OptimizedImage
                      src={src}
                      alt={index === 0 ? place.name : ''}
                      width={300}
                      height={249}
                      fit="crop"
                      gravity="auto"
                      sizes="(max-width: 530px) 84vw, (max-width: 730px) 45vw, (max-width: 1000px) 32vw, (max-width: 1290px) 24vw, 295px"
                      loading={priority && index === 0 ? 'eager' : 'lazy'}
                      priority={priority && index === 0}
                      lqip={priority && index === 0}
                    />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="place-card__shot-empty">
              <span className="place-card__shot-icon">
                {createElement(signatureIcon, { size: 24, 'aria-hidden': true })}
              </span>
              <span className="place-card__shot-note">Photo coming soon</span>
            </div>
          )}
        </Link>

        {isCarousel && (
          <>
            {/* Photo arrows, same contract as the restaurant card: shown on
                hover (or when the card is focused) on pointer devices. They are
                not tab stops — the dot strip below is the card's one photo
                control and steps with arrow keys — so a rail of cards never
                adds two stops per photo. */}
            <button
              type="button"
              className="place-card__arrow place-card__arrow--prev"
              aria-hidden="true"
              tabIndex={-1}
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                goTo(-1)
              }}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              className="place-card__arrow place-card__arrow--next"
              aria-hidden="true"
              tabIndex={-1}
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                goTo(1)
              }}
            >
              <ChevronRight aria-hidden="true" />
            </button>

            <div
              className="place-card__dots"
              role="group"
              aria-label={`Photos of ${place.name}`}
              ref={dotsRef}
              onKeyDown={onDotsKeyDown}
            >
              {visibleDots.map((index) => (
                <button
                  key={index}
                  type="button"
                  data-index={index}
                  className={`place-card__dot${index === current ? ' place-card__dot--active' : ''}`}
                  aria-label={`Photo ${index + 1} of ${slides.length}`}
                  aria-current={index === current}
                  /* Roving tabindex: the dot strip is one tab stop, not five. */
                  tabIndex={index === current ? 0 : -1}
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    setCurrent(index)
                  }}
                />
              ))}
            </div>
          </>
        )}

        <button
          type="button"
          className={`place-card__heart${saved ? ' place-card__heart--saved' : ''}`}
          onClick={toggleSaved}
          aria-label={saved ? `Remove ${place.name} from your wishlist` : `Save ${place.name} to your wishlist`}
          aria-pressed={saved}
        >
          <svg viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
      </div>

      <div className="place-card__body">
        <div className="place-card__head">
          <h3 className={`place-card__name${isLongTitle ? ' place-card__name--long' : ''}`}>
            <Link
              to={href}
              onClick={(event) => {
                if (!onNavigate()) event.preventDefault()
              }}
            >
              {place.name}
            </Link>
          </h3>

          {score && (
            <span className="place-card__score" aria-label={scoreLabel ?? undefined}>
              <Star
                className={`place-card__star${score.source === 'tripadvisor' ? ' place-card__star--tripadvisor' : ''}`}
                size={14}
                fill="currentColor"
                strokeWidth={0}
                aria-hidden="true"
              />
              <strong>{score.rating.toFixed(1)}</strong>
              {score.reviews != null && (
                <span className="place-card__score-count">({score.reviews.toLocaleString()})</span>
              )}
            </span>
          )}
        </div>

        <p className="place-card__place">
          <MapPin aria-hidden="true" />
          <span>{location || 'Ghana'}</span>
        </p>

        {variant === 'results' ? (
          <>
            {(typeBadge || place.category || (place.tourCount ?? 0) > 0) && (
              <div className="place-card__facts">
                {typeBadge && (
                  <span className={`xp-card__badge xp-card__badge--${typeBadge.tone}`}>
                    {createElement(typeBadge.icon, {
                      size: 10,
                      strokeWidth: 2.3,
                      'aria-hidden': true,
                    })}
                    <span>{typeBadge.label}</span>
                  </span>
                )}
                {place.category && (
                  <span className="place-card__category">{place.category}</span>
                )}
                {(place.tourCount ?? 0) > 0 && (
                  <span className="place-card__tour-count">
                    {place.tourCount} {place.tourCount === 1 ? 'tour' : 'tours'}
                  </span>
                )}
              </div>
            )}
            {resultBadges.length > 0 && (
              <div className="place-card__result-badges xp-card__badges">
                {resultBadges.map((badge) => (
                  <span
                    key={badge.label}
                    className={`xp-card__badge xp-card__badge--${badge.tone}`}
                  >
                    {createElement(badge.icon, {
                      size: 10,
                      strokeWidth: 2.3,
                      'aria-hidden': true,
                    })}
                    <span>{badge.label}</span>
                  </span>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {typeBadge && (
              <div className="place-card__type-row xp-card__badges">
                <span className={`xp-card__badge xp-card__badge--${typeBadge.tone}`}>
                  {createElement(typeBadge.icon, {
                    size: 10,
                    strokeWidth: 2.3,
                    'aria-hidden': true,
                  })}
                  <span>{typeBadge.label}</span>
                </span>
              </div>
            )}
            {signature && (
              <p className="place-card__signature">
                {createElement(signatureIcon, { 'aria-hidden': true })}
                <span>{signature}</span>
              </p>
            )}
          </>
        )}
      </div>
    </article>
  )
}
