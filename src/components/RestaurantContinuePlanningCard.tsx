import { Link, useNavigate } from 'react-router-dom'
import { Heart, MapPin, Star, UtensilsCrossed } from 'lucide-react'
import { toast } from 'sonner'
import i18n from '../i18n/config'
import OptimizedImage from './shared/OptimizedImage'
import { trackRestaurantClick } from '../lib/analytics'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { restaurantTypeBadge } from '../lib/exploreBadges'
import { useWishlist, toRestaurantWishlistItem } from '../context/WishlistContext'
import './ContinuePlanningCard.css'
import './RestaurantContinuePlanningCard.css'
import './RestaurantTypeBadge.css'

function locationLabel(venue: RestaurantVenue): string {
  return [venue.neighbourhood, venue.city, venue.region]
    .filter((part): part is string => Boolean(part))
    .join(', ')
}

function displayLabel(value: string): string {
  const text = String(value || "").replace(/[_-]+/g, " ").trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

interface RestaurantContinuePlanningCardProps {
  venue: RestaurantVenue
  section?: string
  position?: number
}

/**
 * Restaurant counterpart to the tours Continue Planning card. It reuses the
 * tour card's `.cp-card` surface and typography — including the wishlist heart
 * in the same spot — so a saved restaurant reads exactly like a saved tour.
 * Only the tour-specific price column is omitted: restaurants never show a
 * price, and their only rating shown here is the Travio diner rating.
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
  const item = toRestaurantWishlistItem(venue)
  const typeBadge = restaurantTypeBadge(venue)
  const TypeBadgeIcon = typeBadge?.icon
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist()
  const inWishlist = isInWishlist(item.id)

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

  const handleWishlist = (event: React.MouseEvent) => {
    // The whole card is a link — the heart must not bubble into navigation.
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
          <OptimizedImage src={image} alt={venue.name} width={150} sizes="150px" />
        ) : (
          <span className="restaurant-cp-card__no-image">No photo yet</span>
        )}
        {typeBadge && (
          <span
            className={`restaurant-type-badge restaurant-type-badge--continue xp-card__badge--${typeBadge.tone}`}
            title={typeBadge.label}
          >
            {TypeBadgeIcon && (
              <TypeBadgeIcon size={10} strokeWidth={2.4} aria-hidden="true" />
            )}
            <span>{typeBadge.label}</span>
          </span>
        )}
        <button
          type="button"
          className={`cp-card-wishlist${inWishlist ? ' wishlist-active' : ''}`}
          onClick={handleWishlist}
          aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Heart size={14} fill={inWishlist ? 'currentColor' : 'none'} strokeWidth={2} />
        </button>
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
