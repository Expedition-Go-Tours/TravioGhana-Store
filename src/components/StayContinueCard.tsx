import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BedDouble, Heart, MapPin, Star } from 'lucide-react'
import { toast } from 'sonner'
import FacilityIcon from './FacilityIcon'
import FormattedPrice from './FormattedPrice'
import OptimizedImage from './shared/OptimizedImage'
import { stayPriceUsd, type Stay } from '../data/stays'
import { stayCardLocation } from '../lib/staysScope'
import { bookingThumbnailForStay } from '../lib/stayBookingMatch'
import { hydrateSavedStay, useSavedStays } from '../hooks/useSavedStays'
import './ContinuePlanningCard.css'
import './StayContinueCard.css'

/**
 * Horizontal stay card for the "Continue where you left off" rail and the
 * mobile Wishlist tab. Reuses the tours Continue Planning card surface
 * (`.cp-card`) so every saved vertical reads as the same component; only the
 * stay-specific facts and the per-night price differ.
 */
export default function StayContinueCard({ stay }: { stay: Stay }) {
  const navigate = useNavigate()
  const { isSaved, toggle } = useSavedStays()
  const saved = isSaved(stay.id)
  useEffect(() => {
    if (saved) hydrateSavedStay(stay)
  }, [saved, stay])
  const to = `/stays/${stay.slug}`
  const features = stay.features.slice(0, 3)
  const coverPhoto = stay.coverPhoto ?? bookingThumbnailForStay(stay) ?? stay.photos[0]

  // SPA navigation by default so Back returns to the rail; modifier clicks
  // still open a new tab.
  const openStay = (event?: React.MouseEvent) => {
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
      className="cp-card stay-cp-card"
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
      <div className="cp-card-media">
        <OptimizedImage
          src={coverPhoto}
          alt={stay.name}
          width={400}
          height={300}
          fit="crop"
          sizes="150px"
        />

        <span className="cp-card-type-badge cp-card-type-badge-activity stay-cp-card__badge">
          <BedDouble size={11} strokeWidth={2.4} aria-hidden="true" />
          {stay.type}
        </span>

        <button
          type="button"
          className={`cp-card-wishlist${saved ? ' wishlist-active' : ''}`}
          onClick={handleWishlist}
          aria-label={saved ? `Remove ${stay.name} from saved stays` : `Save ${stay.name}`}
          aria-pressed={saved}
        >
          <Heart size={14} fill={saved ? 'currentColor' : 'none'} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <div className="cp-card-content">
        <h3 className="cp-card-title">
          <Link to={to} onClick={handleTitleClick}>
            {stay.name}
          </Link>
        </h3>

        <p className="cp-card-duration stay-cp-card__location">
          <MapPin size={12} strokeWidth={2} aria-hidden="true" />
          <span>{stayCardLocation(stay)}</span>
        </p>

        <ul className="cp-card-facts">
          {features.map((feature) => (
            <li key={feature}>
              <FacilityIcon label={feature} size={13} />
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <div className="cp-card-rating">
          <Star
            size={17}
            className="cp-card-star"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={1}
            aria-hidden="true"
          />
          <span className="cp-card-rating-value">{stay.rating.toFixed(1)}</span>
          <span className="cp-card-rating-count">({stay.reviewCount})</span>
        </div>
      </div>

      <div className="cp-card-price-col stay-cp-card__price">
        <span className="cp-card-from">From</span>
        <span className="cp-card-price">
          <FormattedPrice usdPrice={stayPriceUsd(stay)} />
        </span>
        <span className="stay-cp-card__unit">/ night</span>
      </div>
    </div>
  )
}
