import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MapPin, Star, UtensilsCrossed } from 'lucide-react'
import { toast } from 'sonner'
import i18n from '../i18n/config'
import OptimizedImage from './shared/OptimizedImage'
import { trackRestaurantClick } from '../lib/analytics'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { useWishlist, toRestaurantWishlistItem } from '../context/WishlistContext'
import './TourCard.css'
import './StayCard.css'
import './RestaurantCard.css'

const MAX_PHOTO_DOTS = 5

const PRICE_LABELS: Record<number, string> = {
  1: 'Budget',
  2: 'Mid-range',
  3: 'Upscale',
  4: 'Fine dining',
}

function locationLabel(venue: RestaurantVenue): string {
  return [venue.neighbourhood, venue.city, venue.region]
    .filter((part): part is string => Boolean(part))
    .join(', ')
}

function displayLabel(value: string): string {
  const text = String(value || "").replace(/[_-]+/g, " ").trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

interface RestaurantCardProps {
  venue: RestaurantVenue
  section?: string
  position?: number
}

/**
 * Restaurant card in the stays-card surface: same border, 205px photo, feature
 * pills and rating/price footer. Restaurants keep the photo carousel because a
 * listing can own a gallery; stays show a single cover.
 */
export default function RestaurantCard({ venue, section, position }: RestaurantCardProps) {
  const navigate = useNavigate()
  const [current, setCurrent] = useState(0)
  const to = `/restaurants/${venue.slug}`
  const item = toRestaurantWishlistItem(venue)
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist()
  const inWishlist = isInWishlist(item.id)

  const photos = [...new Set([venue.coverPhoto, ...venue.photos].filter(Boolean))] as string[]
  const isCarousel = photos.length > 1
  // Keep the indicator to five dots and slide the window with the active photo.
  const dotStart = Math.max(
    0,
    Math.min(
      current - Math.floor(MAX_PHOTO_DOTS / 2),
      photos.length - MAX_PHOTO_DOTS,
    ),
  )
  const visibleDots = photos
    .slice(dotStart, dotStart + MAX_PHOTO_DOTS)
    .map((_, index) => dotStart + index)

  const activeOffer = venue.offers?.[0]
  const cuisines = venue.cuisines.map(displayLabel)
  const highlights = [
    ...venue.dietary.map(displayLabel),
    ...venue.amenities.map(displayLabel),
  ].slice(0, 3)

  useEffect(() => {
    // A venue can be replaced by another in the same rail slot; never leave the
    // carousel pointing at a photo index the new gallery does not have.
    setCurrent(0)
  }, [venue.id])

  const goTo = (direction: -1 | 1) => {
    setCurrent((index) => (index + direction + photos.length) % photos.length)
  }

  // Swipe the photo strip to move between images — the tour card's contract:
  // read start/end positions only (touch-action: pan-y keeps the page
  // scrolling) and swallow the post-swipe click so it cannot open the venue.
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
    // The whole card is a link (role="link" + onClick), so the heart must not
    // bubble — same contract as the tour card's heart.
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

  return (
    <div
      className="tour-card stay-card restaurant-card"
      role="link"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      aria-label={`View ${venue.name}`}
    >
      <div className="tour-card-image">
        {activeOffer ? (
          <span className="stay-card__badge stay-card__badge--offer" title={activeOffer.title}>
            Special Offer
          </span>
        ) : venue.highDemand ? (
          <span
            className="stay-card__badge stay-card__badge--urgent"
            title="Based on recent Travio diner interest, not live table availability."
          >
            Likely to book out
          </span>
        ) : venue.featured ? (
          <span className="stay-card__badge stay-card__badge--new">Featured</span>
        ) : null}

        {photos.length > 0 ? (
          <div
            className="tour-card-slides"
            style={{ transform: `translateX(-${current * 100}%)` }}
            onTouchStart={onImageTouchStart}
            onTouchEnd={onImageTouchEnd}
          >
            {photos.map((src, index) => (
              <div
                key={`${src}-${index}`}
                className={`tour-card-slide${index === current ? ' tour-card-slide-active' : ''}`}
              >
                {/* Mount only the visible slide and its neighbours — a
                    five-photo card used to fetch every photo up front. */}
                {Math.abs(index - current) <= 1 && (
                  <OptimizedImage
                    src={src}
                    alt={venue.name}
                    width={300}
                    height={200}
                    fit="crop"
                    sizes="(max-width: 640px) 78vw, (max-width: 900px) 48vw, (max-width: 1180px) 32vw, 23vw"
                    loading={index === current && index === 0 ? 'eager' : 'lazy'}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="restaurant-card__no-image">No photo yet</div>
        )}

        <div className="tour-card-image-fade" />

        {cuisines[0] && (
          <span className="tour-card-image-type-badge stay-card__type restaurant-card__type-badge">
            <UtensilsCrossed size={12} strokeWidth={2.4} aria-hidden="true" />
            {cuisines[0]}
          </span>
        )}

        {isCarousel && (
          <>
            <button
              type="button"
              className="tour-card-arrow tour-card-arrow-prev"
              aria-label="Previous photo"
              onClick={(event) => {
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
          className={`tour-card-wishlist${inWishlist ? ' wishlist-active' : ''}`}
          onClick={handleWishlist}
          aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill={inWishlist ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
      </div>

      <div className="tour-card-body stay-card__body">
        <div className="tour-card-location-row">
          <span className="tour-card-location">
            <MapPin size={13} strokeWidth={2} aria-hidden="true" />
            {locationLabel(venue) || 'Ghana'}
          </span>
          {venue.rank && (
            <span className="tour-card-discount restaurant-card__rank">
              #{venue.rank.position}
            </span>
          )}
        </div>

        <h3 className="tour-card-title" title={venue.name}>
          <Link to={to} onClick={handleTitleClick}>
            {venue.name}
          </Link>
        </h3>

        {highlights.length > 0 && (
          <ul className="stay-card__features" aria-label="Restaurant highlights">
            {highlights.map((label) => (
              <li key={label} className="stay-card__feature" title={label}>
                {label}
              </li>
            ))}
          </ul>
        )}

        <div className="stay-card__footer">
          <div className="tour-card-rating">
            <Star
              size={15}
              className="stay-card__star"
              fill={venue.rating != null ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth={1}
              aria-hidden="true"
            />
            <span className="tour-card-rating-value">
              {venue.rating != null ? venue.rating.toFixed(1) : 'New'}
            </span>
            {venue.reviewCount > 0 && (
              <span className="tour-card-rating-reviews">({venue.reviewCount})</span>
            )}
          </div>
          {venue.priceBand ? (
            <div
              className="stay-card__price"
              title={PRICE_LABELS[venue.priceBand] ?? undefined}
            >
              <span className="stay-card__price-prefix">Price</span>
              <span className="stay-card__price-value restaurant-card__price-value">
                {'$'.repeat(Math.min(venue.priceBand, 4))}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
