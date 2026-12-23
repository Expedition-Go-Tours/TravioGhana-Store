import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BedDouble, ExternalLink, Heart, MapPin, Star } from 'lucide-react'
import { toast } from 'sonner'
import FacilityIcon from './FacilityIcon'
import FormattedPrice from './FormattedPrice'
import OptimizedImage from './shared/OptimizedImage'
import { stayPriceUsd } from '../data/stays'
import type { Stay } from '../data/stays'
import { stayCardLocation } from '../lib/staysScope'
import { allowsBookingCom, lookupStayBookingMatch } from '../lib/stayBookingMatch'
import { hydrateSavedStay, useSavedStays } from '../hooks/useSavedStays'
import './TourCard.css'
import './StayCard.css'

export type StayCardBadge = 'urgent' | 'offer' | 'new'

const MAX_PHOTO_DOTS = 5

const BADGE_LABELS: Record<StayCardBadge, string> = {
  urgent: 'Likely To Sell Out',
  offer: 'Special Offer',
  new: 'New',
}

/**
 * Card-sized feature labels. The full feature is still the tooltip and the
 * detail page keeps the complete wording; the short form lets three pills fit
 * on one line inside the tour-card height.
 */
const FEATURE_LABELS: Record<string, string> = {
  'Airport access': 'Airport',
  'Airport shuttle': 'Shuttle',
  'Apartment suites': 'Suites',
  'Beach access': 'Beach',
  'Boutique rooms': 'Boutique',
  'Breakfast available': 'Breakfast',
  'Business facilities': 'Business',
  'Central location': 'Central',
  'Conference facilities': 'Conference',
  'Entire apartment': 'Entire flat',
  'Event facilities': 'Events',
  'Executive lounge': 'Lounge',
  'Fitness centre': 'Fitness',
  'Free Wi-Fi': 'Wi-Fi',
  'Free parking': 'Parking',
  Kitchenette: 'Kitchen',
  'Mountain views': 'Mountain view',
  'Near Elmina Castle': 'Near castle',
  'Ocean views': 'Ocean view',
  'Private garden': 'Garden',
  'Private terrace': 'Terrace',
  'Suite options': 'Suites',
  'Suite rooms': 'Suites',
  'Water activities': 'Water sports',
  'Wildlife views': 'Wildlife',
}

interface StayCardProps {
  stay: Stay
  badge?: StayCardBadge
  priority?: boolean
}

export default function StayCard({ stay, badge, priority = false }: StayCardProps) {
  const navigate = useNavigate()
  const { isSaved, toggle } = useSavedStays()
  const saved = isSaved(stay.id)
  useEffect(() => {
    if (saved) hydrateSavedStay(stay)
  }, [saved, stay])
  const to = `/stays/${stay.slug}`
  const features = stay.features.slice(0, 3)
  // Live TravioGhana inventory is supplier-owned. Only the curated reference
  // cards are allowed to link out to Booking.com.
  const bookingMatch = allowsBookingCom(stay) ? lookupStayBookingMatch(stay) : null
  const bookingUrl = bookingMatch?.status === 'matched' ? bookingMatch.bookingUrl : null

  // Property photo carousel — mirrors the Tour & Attractions cards: cover photo
  // first, then the property gallery, with no duplicate URLs.
  const slides = useMemo(() => {
    const leadImage = stay.coverPhoto ?? bookingMatch?.thumbnail ?? stay.photos?.[0]
    const list = [leadImage, ...(Array.isArray(stay.photos) ? stay.photos : [])]
    const seen = new Set<string>()
    return list.filter((src): src is string => {
      if (typeof src !== 'string' || src.length === 0) return false
      if (seen.has(src)) return false
      seen.add(src)
      return true
    })
  }, [stay.coverPhoto, stay.photos, bookingMatch?.thumbnail])
  const isCarousel = slides.length > 1
  const [current, setCurrent] = useState(0)

  // Reset to the first photo whenever the card's image set changes.
  const slidesKey = slides.join('|')
  const [prevSlidesKey, setPrevSlidesKey] = useState(slidesKey)
  if (prevSlidesKey !== slidesKey) {
    setPrevSlidesKey(slidesKey)
    setCurrent(0)
  }

  // Keep the indicator to five dots; the window slides with the active photo.
  const dotStart = Math.max(
    0,
    Math.min(
      current - Math.floor(MAX_PHOTO_DOTS / 2),
      slides.length - MAX_PHOTO_DOTS,
    ),
  )
  const visibleDots = slides
    .slice(dotStart, dotStart + MAX_PHOTO_DOTS)
    .map((_, index) => dotStart + index)

  const goPrev = useCallback(() => {
    setCurrent((index) => (index - 1 + slides.length) % slides.length)
  }, [slides.length])
  const goNext = useCallback(() => {
    setCurrent((index) => (index + 1) % slides.length)
  }, [slides.length])

  // Mobile swipe on the image area. Vertical page scrolling stays native.
  const touchStartX = useRef<number | null>(null)
  const swipeJustHappened = useRef(false)
  const onImageTouchStart = (event: React.TouchEvent): void => {
    if (!isCarousel) return
    touchStartX.current = event.touches[0]?.clientX ?? null
  }
  const onImageTouchEnd = (event: React.TouchEvent): void => {
    if (!isCarousel) return
    const start = touchStartX.current
    touchStartX.current = null
    if (start == null) return
    const end = event.changedTouches[0]?.clientX ?? start
    const dx = end - start
    if (Math.abs(dx) > 40) {
      swipeJustHappened.current = true
      if (dx > 0) goPrev()
      else goNext()
    }
  }

  // SPA navigation by default so Back on the stay detail returns here;
  // modifier clicks keep the browser's "open in new tab" gesture. The title
  // keeps a real <Link href> so crawlers still see the URL.
  const openStay = (event?: React.MouseEvent) => {
    // A horizontal swipe on the carousel ends with a click — don't navigate.
    if (swipeJustHappened.current) {
      swipeJustHappened.current = false
      return
    }
    const wantsNewTab =
      event != null &&
      (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1)
    if (wantsNewTab) {
      window.open(to, '_blank', 'noopener')
      return
    }
    navigate(to)
  }

  const handleTitleClick = (event: React.MouseEvent) => {
    event.stopPropagation()
    if (swipeJustHappened.current) {
      swipeJustHappened.current = false
      event.preventDefault()
    }
  }

  const handleWishlist = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const nowSaved = toggle(stay)
    toast.success(nowSaved ? 'Saved to your stays' : 'Removed from saved stays')
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openStay()
    }
  }

  return (
    <div
      className="tour-card stay-card"
      role="link"
      tabIndex={0}
      onClick={(event) => openStay(event)}
      onAuxClick={(event) => {
        if ((event.target as HTMLElement).closest?.('a')) return
        if (event.button === 1) openStay(event)
      }}
      onKeyDown={handleKeyDown}
      aria-label={`View ${stay.name}`}
    >
      <div className={`tour-card-image${isCarousel ? ' tour-card-has-carousel' : ''}`}>
        {badge && (
          <span className={`stay-card__badge stay-card__badge--${badge}`}>
            {BADGE_LABELS[badge]}
          </span>
        )}

        <div
          className="tour-card-slides"
          style={{ transform: `translateX(-${current * 100}%)` }}
          onTouchStart={onImageTouchStart}
          onTouchEnd={onImageTouchEnd}
        >
          {slides.map((src, index) => {
            const isActive = index === current
            const isAdjacent = Math.abs(index - current) === 1
            return (
              <div
                key={`${src}-${index}`}
                className={`tour-card-slide${isActive ? ' tour-card-slide-active' : ''}`}
              >
                {isActive || isAdjacent ? (
                  <OptimizedImage
                    src={src}
                    alt={isActive ? stay.name : ''}
                    width={600}
                    height={400}
                    fit="crop"
                    quality="auto:eco"
                    intrinsicWidth={1200}
                    sizes="(max-width: 600px) 280px, (max-width: 900px) 72vw, (max-width: 1250px) 25vw, 20vw"
                    loading={priority && index === 0 ? 'eager' : 'lazy'}
                    priority={priority && index === 0}
                  />
                ) : null}
              </div>
            )
          })}
        </div>

        <div className="tour-card-image-fade" />

        <span className="tour-card-image-type-badge stay-card__type">
          <BedDouble size={12} strokeWidth={2.4} aria-hidden="true" />
          {stay.type}
        </span>

        {isCarousel && (
          <>
            <button
              type="button"
              className="tour-card-arrow tour-card-arrow-prev"
              aria-label="Previous photo"
              onClick={(event) => {
                event.stopPropagation()
                goPrev()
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
                goNext()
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
          className={`tour-card-wishlist${saved ? ' wishlist-active' : ''}`}
          onClick={handleWishlist}
          aria-label={saved ? `Remove ${stay.name} from saved stays` : `Save ${stay.name}`}
          aria-pressed={saved}
        >
          <Heart
            size={15}
            fill={saved ? 'currentColor' : 'none'}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="tour-card-body stay-card__body">
        <div className="tour-card-location-row">
          <span className="tour-card-location">
            <MapPin size={13} strokeWidth={2} aria-hidden="true" />
            {stayCardLocation(stay)}
          </span>
          {bookingUrl && (
            <a
              className="stay-card__booking-link"
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`View ${stay.name} on Booking.com`}
              onClick={(event) => event.stopPropagation()}
            >
              Booking.com
              <ExternalLink size={10} strokeWidth={2.2} aria-hidden="true" />
            </a>
          )}
        </div>

        <h3 className="tour-card-title">
          <Link to={to} onClick={handleTitleClick}>
            {stay.name}
          </Link>
        </h3>

        <ul className="stay-card__features" aria-label="Stay highlights">
          {features.map((feature) => (
            <li key={feature} className="stay-card__feature" title={feature}>
              <FacilityIcon label={feature} size={12} className="stay-card__feature-icon" />
              <span>{FEATURE_LABELS[feature] ?? feature}</span>
            </li>
          ))}
        </ul>

        <div className="stay-card__footer">
          <div className="tour-card-rating">
            {stay.reviewCount > 0 ? (
              <>
                <Star
                  size={15}
                  className="stay-card__star"
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth={1}
                  aria-hidden="true"
                />
                <span className="tour-card-rating-value">{stay.rating.toFixed(1)}</span>
                <span className="tour-card-rating-reviews">({stay.reviewCount})</span>
              </>
            ) : (
              <span className="tour-card-rating-value">New listing</span>
            )}
          </div>
          <div className="stay-card__price">
            <span className="stay-card__price-prefix">From</span>
            <span className="stay-card__price-value">
              <FormattedPrice usdPrice={stayPriceUsd(stay)} />
            </span>
            <span className="stay-card__price-unit">/ night</span>
          </div>
        </div>
      </div>
    </div>
  )
}
