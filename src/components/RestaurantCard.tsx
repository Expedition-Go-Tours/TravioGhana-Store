import { RestaurantDetailPage } from '../lib/storefrontPages'
import { createElement, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import i18n from '../i18n/config'
import OptimizedImage from './shared/OptimizedImage'
import { trackRestaurantClick } from '../lib/analytics'
import { deriveRestaurantBadges, restaurantTypeBadge } from '../lib/exploreBadges'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { useWishlist, toRestaurantWishlistItem } from '../context/WishlistContext'
import './RestaurantCard.css'
import './RestaurantTypeBadge.css'
import './ContinueExploringCard.css'

const MAX_PHOTO_DOTS = 5

function displayLabel(value: string): string {
  const text = String(value || '').replace(/[_-]+/g, ' ').trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "Accra · Ghanaian" — the prototype's single meta line. */
function metaLabel(venue: RestaurantVenue): string {
  const place = venue.city || venue.region
  const cuisine = venue.cuisines[0] ? displayLabel(venue.cuisines[0]) : null
  return [place, cuisine].filter(Boolean).join(' · ')
}

interface RestaurantCardProps {
  venue: RestaurantVenue
  section?: string
  position?: number
}

/**
 * Restaurant card, prototype surface: photo with a heart, then the name with
 * the score at the top right, and one meta line (city · cuisine).
 *
 * The photo keeps the swipe carousel — a listing can own a gallery — with
 * arrows, dots and the tour-card swipe contract (40px threshold, wrap,
 * ghost-click suppression).
 */
export default function RestaurantCard({ venue, section, position }: RestaurantCardProps) {
  const navigate = useNavigate()
  const [current, setCurrent] = useState(0)
  const to = `/restaurants/${venue.slug}`
  const item = toRestaurantWishlistItem(venue)
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist()
  const inWishlist = isInWishlist(item.id)

  /**
   * One aggregated score, mirroring the places card: the attributed external
   * rating (Tripadvisor / Google) is the more auditable signal and wins when
   * present; otherwise the Travio mean. The review count always comes from the
   * same source as the rating so the number and its tally agree.
   */
  const score: { rating: number; reviews: number; source: string; external: boolean } | null = (() => {
    const external = venue.external
    if (external?.rating != null && external.rating > 0) {
      const source =
        external.source === 'TRIPADVISOR'
          ? 'Tripadvisor'
          : /google/i.test(external.source)
            ? 'Google'
            : 'the web'
      return { rating: external.rating, reviews: external.reviewCount, source, external: true }
    }
    if (venue.rating != null && venue.rating > 0 && venue.reviewCount > 0) {
      return { rating: venue.rating, reviews: venue.reviewCount, source: 'Travio', external: false }
    }
    return null
  })()

  const photos = [...new Set([venue.coverPhoto, ...venue.photos].filter(Boolean))] as string[]
  const isCarousel = photos.length > 1
  // Render only the current photo and its two neighbours instead of mapping
  // all 15–20 gallery URLs into DOM nodes for every card. The track still
  // translates by slot, so swipe/arrow transitions look the same.
  const slideIndexes = isCarousel
    ? Array.from(
        new Set([
          (current - 1 + photos.length) % photos.length,
          current,
          (current + 1) % photos.length,
        ]),
      )
    : [0]
  const slideWindow = {
    indexes: slideIndexes,
    position: Math.max(0, slideIndexes.indexOf(current)),
  }
  const dotStart = Math.max(
    0,
    Math.min(current - Math.floor(MAX_PHOTO_DOTS / 2), photos.length - MAX_PHOTO_DOTS),
  )
  const visibleDots = photos
    .slice(dotStart, dotStart + MAX_PHOTO_DOTS)
    .map((_, index) => dotStart + index)

  const activeOffer = venue.offers?.[0]
  const meta = metaLabel(venue)
  const metaPlace = venue.city || venue.region
  const metaCuisine = venue.cuisines[0] ? displayLabel(venue.cuisines[0]) : null
  const typeBadge = restaurantTypeBadge(venue)
  const resultBadges = deriveRestaurantBadges(venue, { includeProminence: false }).filter(
    (badge) => !typeBadge || badge.label.toLowerCase() !== typeBadge.label.toLowerCase(),
  )

  useEffect(() => {
    setCurrent(0)
  }, [venue.id])

  const goTo = (direction: -1 | 1) => {
    setCurrent((index) => (index + direction + photos.length) % photos.length)
  }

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

  const prefetchDetail = () => {
    // Warm the lazy detail chunk so the click lands instantly. Fire-and-forget;
    // a failed prefetch is invisible — the route still loads on demand.
    void RestaurantDetailPage.preload().catch(() => {})
  }

  const trackActivation = () => {
    trackRestaurantClick(
      venue.id,
      section || 'restaurant',
      position ?? 0,
      venue.cuisines[0],
      venue.city,
    )
  }

  const handleCardClick = (event?: React.MouseEvent) => {
    if (swipeJustHappened.current) {
      swipeJustHappened.current = false
      return
    }
    trackActivation()
    const wantsNewTab =
      event != null && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1)
    if (wantsNewTab) {
      window.open(to, '_blank', 'noopener')
      return
    }
    navigate(to)
  }

  const handleTitleClick = (event: React.MouseEvent) => {
    event.stopPropagation()
    trackActivation()
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1) return
    event.preventDefault()
    navigate(to)
  }

  const handleWishlist = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (inWishlist) {
      removeFromWishlist(item.id)
      toast.success(i18n.t('common.removedFromWishlist'))
    } else {
      addToWishlist(item)
      toast.success(i18n.t('common.addedToWishlist'))
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleCardClick()
    }
  }

  const badge = activeOffer
    ? { label: 'Special Offer', title: activeOffer.title }
    : venue.highDemand
      ? {
        label: 'Most visited',
        title: 'Based on recent diner interest on TravioGhana.',
      }
      : null

  return (
    <div
      className="rv-card"
      role="link"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={prefetchDetail}
      onFocus={prefetchDetail}
      aria-label={`View ${venue.name}`}
    >
      <div className="rv-card__photo">
        {badge && (
          <span className="rv-card__badge" title={badge.title}>
            {badge.label}
          </span>
        )}

        {typeBadge && (
          <span
            className={`restaurant-type-badge xp-card__badge--${typeBadge.tone}`}
            title={typeBadge.label}
          >
            {createElement(typeBadge.icon, {
              size: 10,
              strokeWidth: 2.3,
              'aria-hidden': true,
            })}
            <span>{typeBadge.label}</span>
          </span>
        )}

        {photos.length > 0 ? (
          <div
            className="rv-card__slides"
            style={{ transform: `translateX(-${slideWindow.position * 100}%)` }}
            onTouchStart={onImageTouchStart}
            onTouchEnd={onImageTouchEnd}
          >
            {slideWindow.indexes.map((index) => (
              <div key={`${photos[index]}-${index}`} className="rv-card__slide">
                <OptimizedImage
                  src={photos[index]}
                  alt={index === current ? venue.name : ''}
                  width={420}
                  height={310}
                  fit="crop"
                  gravity="auto"
                  quality="auto:eco"
                  sizes="(max-width: 730px) 45vw, (max-width: 1180px) 32vw, 23vw"
                  loading={index === current && index === 0 ? 'eager' : 'lazy'}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="rv-card__no-image">
            <span aria-hidden="true">✦</span>
            No photo yet
          </div>
        )}

        <button
          type="button"
          className={`rv-card__heart${inWishlist ? ' is-active' : ''}`}
          onClick={handleWishlist}
          aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill={inWishlist ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>

        {isCarousel && (
          <>
            <button
              type="button"
              className="rv-card__arrow rv-card__arrow--prev"
              aria-label="Previous photo"
              onClick={(event) => {
                event.stopPropagation()
                goTo(-1)
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <button
              type="button"
              className="rv-card__arrow rv-card__arrow--next"
              aria-label="Next photo"
              onClick={(event) => {
                event.stopPropagation()
                goTo(1)
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
            <div className="rv-card__dots">
              {visibleDots.map((index) => (
                <button
                  key={index}
                  type="button"
                  className={`rv-card__dot${index === current ? ' is-active' : ''}`}
                  aria-label={`Go to photo ${index + 1}`}
                  aria-current={index === current}
                  onClick={(event) => {
                    event.stopPropagation()
                    setCurrent(index)
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="rv-card__caption">
        <span className="rv-card__row">
          <b className="rv-card__name">
            <Link to={to} onClick={handleTitleClick}>
              {venue.name}
            </Link>
          </b>
          {score ? (
            <span
              className={`rv-card__rate${score.external ? ' rv-card__rate--external' : ''}`}
              title={`${score.reviews.toLocaleString()} review${score.reviews === 1 ? '' : 's'} on ${score.source}`}
            >
              <i aria-hidden="true">★</i> {score.rating.toFixed(1)}
              <span className="rv-card__rate-count">({score.reviews.toLocaleString()})</span>
            </span>
          ) : (
            <span className="rv-card__rate rv-card__rate--new" title="No reviews yet">
              <i aria-hidden="true">★</i> New
            </span>
          )}
        </span>
        {meta && (
          <span className="rv-card__meta">
            {metaPlace && <span className="rv-card__meta-place">{metaPlace}</span>}
            {metaPlace && metaCuisine && (
              <span className="rv-card__meta-sep"> · </span>
            )}
            {metaCuisine && <span className="rv-card__meta-cuisine">{metaCuisine}</span>}
          </span>
        )}
        {(typeBadge || resultBadges.length > 0) && (
          <div className="rv-card__result-badges xp-card__badges">
            {typeBadge && (
              <span
                className={`restaurant-type-badge-inline xp-card__badge xp-card__badge--${typeBadge.tone}`}
              >
                {createElement(typeBadge.icon, {
                  size: 10,
                  strokeWidth: 2.3,
                  'aria-hidden': true,
                })}
                <span>{typeBadge.label}</span>
              </span>
            )}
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
      </div>
    </div>
  )
}
