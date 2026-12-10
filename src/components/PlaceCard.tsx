import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  Church,
  Coffee,
  Dices,
  Gem,
  Hotel,
  Landmark,
  MapPin,
  Mountain,
  ShoppingBasket,
  Sparkles,
  Star,
  Ticket,
  TrendingUp,
  Trees,
  Users,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import OptimizedImage from './shared/OptimizedImage'
import { toPlaceWishlistItem, useOptionalWishlist } from '../context/WishlistContext'
import { trackPlaceClick, trackPlaceSaved } from '../lib/analytics'
import type { PlaceSummary, PlaceTag } from '../hooks/usePlaces'
import './TourCard.css'
import './PlaceCard.css'

/** Category → glyph for the "no photo yet" placeholder (no stock-photo lies). */
const PLACEHOLDER_ICONS: { re: RegExp; Icon: LucideIcon }[] = [
  { re: /castle|fort|palace|museum|memorial|heritage|ruin|landmark|monument|theatre|gallery|art/i, Icon: Landmark },
  { re: /market|shopping|mall|gift|shop|boutique/i, Icon: ShoppingBasket },
  { re: /beach|waterfront|coast|island|estuary|lake/i, Icon: Waves },
  { re: /park|reserve|sanctuary|forest|garden|zoo|wildlife|nature|conservation/i, Icon: Trees },
  { re: /church|cathedral|mosque|temple|diocese/i, Icon: Church },
  { re: /casino|games|adventure|entertainment|cinema/i, Icon: Dices },
  { re: /dining|café|cafe|restaurant|food|bar|grill|night/i, Icon: Coffee },
  { re: /hotel|resort|lodge|guest/i, Icon: Hotel },
  { re: /tour|travel|experience|shuttle|taxi/i, Icon: Ticket },
  { re: /mountain|hill|river|waterfall|scenic/i, Icon: Mountain },
  { re: /spa|fitness|wellness|studio/i, Icon: Building2 },
]

function placeholderIcon(category: string | null): LucideIcon {
  const text = String(category || '')
  return PLACEHOLDER_ICONS.find((entry) => entry.re.test(text))?.Icon ?? MapPin
}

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

function displayLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

// Keep the indicator to five dots and slide the window with the active photo —
// the same rhythm as the restaurant card's carousel.
const MAX_PHOTO_DOTS = 5

interface PlaceCardProps {
  place: PlaceSummary
  /** Priority image loading for the first row above the fold. */
  priority?: boolean
  /** Where the card sits, for analytics. */
  section?: string
  position?: number
  /** Results-page variant: the same clean card shell as the All Tours grid. */
  clean?: boolean
}

/**
 * Discovery card for a place. Reuses the TourCard frame (size, radius, shadow,
 * heart, rating rhythm) but maps content to a place: one editorial image tag,
 * place identity (region + name + category), and a "things to do" CTA instead
 * of a tour price.
 */
export default function PlaceCard({ place, priority = false, section = 'places', position = 0, clean = false }: PlaceCardProps) {
  const wishlist = useOptionalWishlist()
  const itemId = place.id || place.slug || place.name
  const saved = wishlist?.isInWishlist(itemId) ?? false

  const [current, setCurrent] = useState(0)
  const photos = [...new Set([place.image, ...(place.photos ?? [])].filter(Boolean) as string[])]
  const slides = photos
  const isCarousel = photos.length > 1
  const PlaceholderIcon = placeholderIcon(place.category)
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

  // Swipe the photo strip to move between images. Same contract as the tour
  // card: read start/end positions only (touch-action: pan-y keeps the page
  // scrolling), and swallow the click the browser fires after a swipe so it
  // cannot open the place while the user is browsing photos.
  const touchStartX = useRef<number | null>(null)
  const swipeJustHappened = useRef(false)
  const onImageTouchStart = (e: React.TouchEvent) => {
    if (!isCarousel) return
    touchStartX.current = e.touches[0]?.clientX ?? null
  }
  const onImageTouchEnd = (e: React.TouchEvent) => {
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
  const categoryLabel = place.category ? displayLabel(place.category) : null
  const hasRating = place.avgRating != null && place.avgRating > 0
  const chips = (place.chips ?? []).slice(0, 3)
  const tourCount = typeof place.tourCount === 'number' ? place.tourCount : 0
  const ctaLabel = tourCount > 0 ? `${tourCount} ${tourCount === 1 ? 'thing to do' : 'things to do'}` : 'Explore place'

  const toggleSaved = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!wishlist) return
    trackPlaceSaved(itemId, saved ? 'remove' : 'add')
    if (saved) wishlist.removeFromWishlist(itemId)
    else wishlist.addToWishlist(toPlaceWishlistItem(place))
  }

  return (
    <div className="place-card-shell">
      <Link
        to={href}
        className={`tour-card place-card${clean ? ' tour-card-clean' : ''}`}
        onClick={(event) => {
          if (swipeJustHappened.current) {
            swipeJustHappened.current = false
            event.preventDefault()
            return
          }
          trackPlaceClick(itemId, section, position, place.category, place.region)
        }}
      >
        <div className="tour-card-image place-card__image">
          {slides.length > 0 ? (
            <>
              <div
                className="tour-card-slides"
                style={{ transform: `translateX(-${current * 100}%)` }}
                onTouchStart={onImageTouchStart}
                onTouchEnd={onImageTouchEnd}
              >
                {slides.map((src, index) => (
                  <div
                    key={`${src}-${index}`}
                    className={`tour-card-slide${index === current ? ' tour-card-slide-active' : ''}`}
                  >
                    {/* Mount only the visible slide and its neighbours — a
                        five-photo card used to fetch every photo up front. */}
                    {Math.abs(index - current) <= 1 && (
                      <OptimizedImage
                        src={src}
                        alt={place.name}
                        width={300}
                        height={200}
                        fit="crop"
                        gravity="auto"
                        sizes="(max-width: 640px) 90vw, (max-width: 1100px) 45vw, 295px"
                        loading={priority && index === 0 ? 'eager' : 'lazy'}
                        priority={priority && index === 0}
                        lqip={priority && index === 0}
                      />
                    )}
                  </div>
                ))}
              </div>
              {!clean && <div className="tour-card-image-fade" />}
            </>
          ) : (
            <div className="place-card__media-empty">
              <span className="place-card__media-icon">
                <PlaceholderIcon size={24} aria-hidden="true" />
              </span>
              <span className="place-card__media-note">Photo coming soon</span>
            </div>
          )}
          {isCarousel && (
            <>
              <button
                type="button"
                className="tour-card-arrow tour-card-arrow-prev"
                aria-label="Previous photo"
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  goTo(-1)
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <button
                type="button"
                className="tour-card-arrow tour-card-arrow-next"
                aria-label="Next photo"
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  goTo(1)
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
              <div className="tour-card-dots">
                {visibleDots.map((index) => (
                  <button
                    key={index}
                    type="button"
                    className={`tour-card-dot${index === current ? ' tour-card-dot-active' : ''}`}
                    aria-label={`Go to photo ${index + 1}`}
                    aria-current={index === current}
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
        </div>

        <div className="tour-card-body place-card__body">
          <p className="place-card__eyebrow">{location || 'Ghana'}</p>

          <h3 className="tour-card-title place-card__title" title={place.name}>{place.name}</h3>

          <p className="place-card__support">{categoryLabel || 'Place to visit'}</p>

          {chips.length > 0 && (
            <div className="place-card__chips">
              {chips.map((chip) => (
                <span key={chip}>{chip}</span>
              ))}
            </div>
          )}

          <div className="tour-card-bottom place-card__bottom">
            <div className="tour-card-rating">
              <Star
                size={14}
                fill={hasRating ? '#39AD6C' : 'none'}
                stroke={hasRating ? '#39AD6C' : '#d1d5db'}
                strokeWidth={1}
                aria-hidden="true"
              />
              <span className="tour-card-rating-value">{hasRating ? place.avgRating!.toFixed(1) : 'New'}</span>
            </div>
            <span className="place-card__cta">
              {ctaLabel}
              <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>

      <button
        type="button"
        className={`tour-card-wishlist${saved ? ' wishlist-active' : ''}`}
        onClick={toggleSaved}
        aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </button>
    </div>
  )
}
