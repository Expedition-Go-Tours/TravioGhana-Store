import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, Leaf, MapPin, TrendingUp } from 'lucide-react'
import OptimizedImage from './shared/OptimizedImage'
import { trackRestaurantClick } from '../lib/analytics'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { restaurantTypeBadge } from '../lib/exploreBadges'
import './TourCard.css'
import './RestaurantCard.css'
import './RestaurantTypeBadge.css'

const EXTERNAL_LABELS: Record<string, string> = {
  GOOGLE: 'Google',
  TRIPADVISOR: 'Tripadvisor',
  TRIP_ADVISOR: 'Tripadvisor',
  GETYOURGUIDE: 'GetYourGuide',
  GET_YOUR_GUIDE: 'GetYourGuide',
}

function externalLabel(source: string): string {
  return EXTERNAL_LABELS[source] ?? source.replace(/_/g, ' ').toLowerCase()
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

interface Props {
  venue: RestaurantVenue
  section?: string
  position?: number
}

/**
 * Mobile Continue Planning card for restaurants. Mirrors the tours mobile
 * Continue Planning look: a vertical TourCard with a clean image, no wishlist
 * heart and no price. It keeps the same real tags the standard restaurant card
 * shows — offer/high-demand/featured pill, rank, dietary and amenity badges,
 * verified review count, offer and external rating — so the mobile card does
 * not lose information the desktop card carries.
 */
export default function RestaurantContinuePlanningMobileCard({
  venue,
  section,
  position,
}: Props) {
  const navigate = useNavigate()
  const to = `/restaurants/${venue.slug}`
  const image = venue.coverPhoto || venue.photos[0] || null
  const activeOffer = (venue.offers ?? [])[0]
  const cuisines = venue.cuisines.slice(0, 3).map(displayLabel)
  const typeBadge = restaurantTypeBadge(venue)
  const TypeBadgeIcon = typeBadge?.icon
  const dietary = venue.dietary.slice(0, 2).map(displayLabel)
  const amenities = venue.amenities.slice(0, 2).map(displayLabel)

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
      className={`tour-card tour-card-clean${typeBadge ? ' tour-card-clean--restaurant-badge' : ''}`}
      role="link"
      tabIndex={0}
      onClick={openRestaurant}
      onKeyDown={handleKeyDown}
    >
      <div className="tour-card-image">
        {activeOffer ? (
          <span className="tour-card-special-offer" title={activeOffer.title}>
            Special Offer
          </span>
        ) : venue.highDemand ? (
          <span
            className="tour-card-sellout-tag"
            title="Based on recent diner interest on TravioGhana."
          >
            <TrendingUp size={12} strokeWidth={2.4} />
            Most visited
          </span>
        ) : venue.featured ? (
          <span className="tour-card-new-pill">Featured</span>
        ) : null}

        {image ? (
          <div className="tour-card-slides" style={{ transform: 'translateX(0%)' }}>
            <div className="tour-card-slide tour-card-slide-active">
              <OptimizedImage
                src={image}
                alt={venue.name}
                width={300}
                height={200}
                fit="crop"
                sizes="280px"
              />
            </div>
          </div>
        ) : (
          <div className="restaurant-card__no-image">No photo yet</div>
        )}

        {typeBadge && (
          <span
            className={`restaurant-type-badge restaurant-type-badge--mobile xp-card__badge--${typeBadge.tone}`}
            title={typeBadge.label}
          >
            {TypeBadgeIcon && (
              <TypeBadgeIcon size={11} strokeWidth={2.4} aria-hidden="true" />
            )}
            <span>{typeBadge.label}</span>
          </span>
        )}
      </div>

      <div className="tour-card-body">
        <div className="tour-card-location-row">
          <span className="tour-card-location">
            <MapPin size={12} strokeWidth={2} aria-hidden="true" />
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

        <div className="tour-card-meta">
          {cuisines.map((cuisine) => (
            <span key={`cuisine-${cuisine}`} className="tour-card-badge">
              {cuisine}
            </span>
          ))}
          {dietary.map((item) => (
            <span
              key={`dietary-${item}`}
              className="tour-card-badge restaurant-card__diet-badge"
            >
              <Leaf size={12} strokeWidth={2.2} />
              {item}
            </span>
          ))}
          {amenities.map((item) => (
            <span key={`amenity-${item}`} className="tour-card-badge">
              {item}
            </span>
          ))}
          {venue.verifiedReviewCount > 0 && (
            <span className="tour-card-badge restaurant-card__verified-badge">
              <BadgeCheck size={12} strokeWidth={2.2} />
              {venue.verifiedReviewCount} verified
            </span>
          )}
        </div>

        {activeOffer && (
          <p className="restaurant-card__offer" title={activeOffer.terms ?? undefined}>
            {activeOffer.title}
          </p>
        )}

        {venue.external?.rating != null && (
          <p className="restaurant-card__external">
            {externalLabel(venue.external.source)} {venue.external.rating.toFixed(1)} ·{' '}
            {venue.external.reviewCount} external reviews
          </p>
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
