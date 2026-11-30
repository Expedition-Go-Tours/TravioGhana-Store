import { Link, useNavigate } from 'react-router-dom'
import { MapPin, Star, UtensilsCrossed } from 'lucide-react'
import OptimizedImage from './shared/OptimizedImage'
import { trackRestaurantClick } from '../lib/analytics'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import './ContinuePlanningCard.css'
import './RestaurantContinuePlanningCard.css'

function locationLabel(venue: RestaurantVenue): string {
  return [venue.neighbourhood, venue.city, venue.region]
    .filter((part): part is string => Boolean(part))
    .join(', ')
}

function displayLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

interface RestaurantContinuePlanningCardProps {
  venue: RestaurantVenue
  section?: string
  position?: number
}

/**
 * Restaurant counterpart to the tours Continue Planning card. It reuses the
 * tour card's `.cp-card` surface and typography, but leaves out the tour-only
 * price column and wishlist heart: restaurants have no real wishlist yet, and
 * their only rating shown here is the Travio diner rating.
 */
export default function RestaurantContinuePlanningCard({
  venue,
  section,
  position,
}: RestaurantContinuePlanningCardProps) {
  const navigate = useNavigate()
  const to = `/restaurants/${venue.slug}`
  const image = venue.coverPhoto || venue.photos[0] || null
  const cuisines = venue.cuisines.slice(0, 3).map(displayLabel)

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
      className="cp-card restaurant-cp-card"
      role="link"
      tabIndex={0}
      onClick={openRestaurant}
      onKeyDown={handleKeyDown}
    >
      <div className="cp-card-media">
        {image ? (
          <OptimizedImage src={image} alt={venue.name} width={400} sizes="150px" />
        ) : (
          <span className="restaurant-cp-card__no-image">No photo yet</span>
        )}
        <span className="cp-card-type-badge cp-card-type-badge-default restaurant-cp-card__badge">
          <UtensilsCrossed size={11} strokeWidth={2.4} aria-hidden="true" />
          Restaurant
        </span>
      </div>

      <div className="cp-card-content">
        <h3 className="cp-card-title">
          <Link to={to} onClick={handleTitleClick}>
            {venue.name}
          </Link>
        </h3>

        <p className="cp-card-duration restaurant-cp-card__location">
          <MapPin size={12} strokeWidth={2} aria-hidden="true" />
          <span>{locationLabel(venue) || 'Ghana'}</span>
        </p>

        {cuisines.length > 0 && (
          <ul className="cp-card-facts">
            {cuisines.map((cuisine) => (
              <li key={cuisine}>
                <UtensilsCrossed size={12} strokeWidth={2.2} aria-hidden="true" />
                <span>{cuisine}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="cp-card-rating">
          <Star
            size={17}
            className="cp-card-star"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={1}
            aria-hidden="true"
          />
          <span className="cp-card-rating-value">
            {venue.rating != null ? venue.rating.toFixed(1) : 'New'}
          </span>
          {venue.reviewCount > 0 && (
            <span className="cp-card-rating-count">({venue.reviewCount})</span>
          )}
        </div>
      </div>
    </div>
  )
}
