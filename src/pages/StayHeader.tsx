import { BedDouble, Heart, MapPin, Share, Star } from 'lucide-react'
import type { Stay } from '../data/stays'
import { stayCardLocation } from '../lib/staysScope'
import './tour-detail/TourHeader.css'
import './StayHeader.css'

export interface StayHeaderRating {
  value: number
  scale: 5 | 10
  count: number
  source: 'Booking.com' | 'Travio Ghana'
}

interface StayHeaderProps {
  stay: Stay
  isSaved: boolean
  onToggleSave: () => void
  onShare: () => void
  /** Opens the Reviews tab, mirroring the tour header's review cell. */
  onReviewsClick?: () => void
  /** Live Booking.com score, or the curated Travio fallback. */
  rating?: StayHeaderRating
  /** Live street address when available. */
  address?: string
  /** Opens the location block in Key Info. */
  onShowMap?: () => void
}

/**
 * Property header matching the tour detail header: centred title, a three-cell
 * facts card (reviews / destination / property type) and the round save/share
 * actions. The actions are siblings so the shared tour header-row grid can put
 * them in the right column on desktop.
 */
export default function StayHeader({
  stay,
  isSaved,
  onToggleSave,
  onShare,
  onReviewsClick,
  rating,
  address,
  onShowMap,
}: StayHeaderProps) {
  const displayRating = rating ?? {
    value: stay.rating,
    scale: 5 as const,
    count: stay.reviewCount,
    source: 'Travio Ghana' as const,
  }

  return (
    <>
      <header className="tour-header-new">
        <h1 className="tour-header-title">{stay.name}</h1>
        <p className="stay-header-address">
          <MapPin size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>{address ?? stayCardLocation(stay)}</span>
          {onShowMap && (
            <button type="button" className="stay-header-map-link" onClick={onShowMap}>
              Show map
            </button>
          )}
        </p>

        <div className="tour-header-info-row tour-header-info-row-3">
          <div className="tour-header-info-item">
            <Star size={16} className="tour-header-info-icon tour-header-info-icon-star" aria-hidden="true" />
            <span className="tour-header-info-label">Reviews</span>
            {displayRating.count > 0 ? (
              onReviewsClick ? (
                <button
                  type="button"
                  className="tour-header-info-value stay-header-reviews-btn"
                  onClick={onReviewsClick}
                >
                  {displayRating.value.toFixed(1)}{displayRating.scale === 10 ? '/10' : ''}
                  <span className="tour-header-info-count"> ({displayRating.count.toLocaleString()})</span>
                </button>
              ) : (
                <span className="tour-header-info-value">
                  {displayRating.value.toFixed(1)}{displayRating.scale === 10 ? '/10' : ''}
                  <span className="tour-header-info-count"> ({displayRating.count.toLocaleString()})</span>
                </span>
              )
            ) : (
              <span className="tour-header-info-value">New</span>
            )}
            {displayRating.count > 0 && (
              <span className="stay-header-rating-source">{displayRating.source}</span>
            )}
          </div>

          <div className="tour-header-info-item">
            <MapPin size={16} className="tour-header-info-icon tour-header-info-icon-pin" aria-hidden="true" />
            <span className="tour-header-info-label">Destination</span>
            <span className="tour-header-info-value">{stayCardLocation(stay)}</span>
          </div>

          <div className="tour-header-info-item">
            <BedDouble size={16} className="tour-header-info-icon stay-header-info-icon-type" aria-hidden="true" />
            <span className="tour-header-info-label">Property type</span>
            <span className="tour-header-info-value">{stay.type}</span>
          </div>
        </div>
      </header>

      <div className="stay-header-actions">
        <button
          type="button"
          className={`stay-header-action stay-header-wishlist${isSaved ? ' is-saved' : ''}`}
          onClick={onToggleSave}
          aria-label={isSaved ? `Remove ${stay.name} from saved stays` : `Save ${stay.name}`}
          aria-pressed={isSaved}
        >
          <Heart size={20} fill={isSaved ? 'currentColor' : 'none'} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="stay-header-action"
          onClick={onShare}
          aria-label="Share"
        >
          <Share size={19} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </>
  )
}
