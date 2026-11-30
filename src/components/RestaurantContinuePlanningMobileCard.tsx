import { Link, useNavigate } from 'react-router-dom'
import { MapPin, UtensilsCrossed } from 'lucide-react'
import OptimizedImage from './shared/OptimizedImage'
import { trackRestaurantClick } from '../lib/analytics'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import './TourCard.css'
import './RestaurantCard.css'

function locationLabel(venue: RestaurantVenue): string {
  return [venue.neighbourhood, venue.city, venue.region]
    .filter((part): part is string => Boolean(part))
    .join(', ')
}

function displayLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

interface Props {
  venue: RestaurantVenue
  section?: string
  position?: number
}

/**
 * Mobile Continue Planning card for restaurants. Mirrors the tours mobile
 * Continue Planning look: a vertical TourCard with a clean image, no wishlist
 * heart, no price, and no tour-only badges/features.
 */
export default function RestaurantContinuePlanningMobileCard({
  venue,
  section,
  position,
}: Props) {
  const navigate = useNavigate()
  const to = `/restaurants/${venue.slug}`
  const image = venue.coverPhoto || venue.photos[0] || null
  const cuisines = venue.cuisines.slice(0, 2).map(displayLabel)

  const trackActivation = () => {
    trackRestaurantClick(
      venue.id,
      section || 'restaurant',
      position ?? 0,
      venue.cuisines[0],
      venue.city,
    )
  }

  const openRestaurant = (event?: React.MouseEvent) => {
    trackActivation()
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
    trackActivation()
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1) return
    event.preventDefault()
    navigate(to)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openRestaurant()
    }
  }

  return (
    <div
      className="tour-card tour-card-clean"
      role="link"
      tabIndex={0}
      onClick={openRestaurant}
      onKeyDown={handleKeyDown}
    >
      <div className="tour-card-image">
        {image ? (
          <div className="tour-card-slides" style={{ transform: 'translateX(0%)' }}>
            <div className="tour-card-slide tour-card-slide-active">
              <OptimizedImage
                src={image}
                alt={venue.name}
                width={600}
                height={400}
                fit="crop"
                sizes="280px"
              />
            </div>
          </div>
        ) : (
          <div className="restaurant-card__no-image">No photo yet</div>
        )}

        <span className="tour-card-image-type-badge restaurant-card__type-badge">
          <UtensilsCrossed size={12} strokeWidth={2.4} />
          Restaurant
        </span>
      </div>

      <div className="tour-card-body">
        <div className="tour-card-location-row">
          <span className="tour-card-location">
            <MapPin size={12} strokeWidth={2} aria-hidden="true" />
            {locationLabel(venue) || 'Ghana'}
          </span>
        </div>

        <h3 className="tour-card-title" title={venue.name}>
          <Link to={to} onClick={handleTitleClick}>
            {venue.name}
          </Link>
        </h3>

        {cuisines.length > 0 && (
          <div className="tour-card-meta">
            {cuisines.map((cuisine) => (
              <span key={cuisine} className="tour-card-badge">
                {cuisine}
              </span>
            ))}
          </div>
        )}

        <div className="tour-card-bottom">
          <div className="tour-card-rating">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill={venue.rating != null ? '#39AD6C' : 'none'}
              stroke={venue.rating != null ? '#39AD6C' : '#d1d5db'}
              strokeWidth="1"
              aria-hidden="true"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            <span className="tour-card-rating-value">
              {venue.rating != null ? venue.rating.toFixed(1) : 'New'}
            </span>
            {venue.reviewCount > 0 && (
              <span className="tour-card-rating-reviews">({venue.reviewCount})</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
