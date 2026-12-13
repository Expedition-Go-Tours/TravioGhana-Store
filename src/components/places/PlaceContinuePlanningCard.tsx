import { Link, useNavigate } from 'react-router-dom'
import { Building2, Heart, Landmark, MapPin, Star } from 'lucide-react'
import OptimizedImage from '../shared/OptimizedImage'
import { toPlaceWishlistItem, useOptionalWishlist } from '../../context/WishlistContext'
import { trackPlaceClick } from '../../lib/analytics'
import { placeIcon } from '../../lib/placeIcons'
import type { PlaceSummary } from '../../hooks/usePlaces'
import '../ContinuePlanningCard.css'
import './PlaceContinuePlanningCard.css'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80'

/**
 * Place counterpart to the tours/restaurants Continue Planning card. Same
 * `.cp-card` structure, media width, heart placement and rating line, so the
 * "Recently Explored" rail reads exactly like the other verticals.
 */
export default function PlaceContinuePlanningCard({ place }: { place: PlaceSummary }) {
  const navigate = useNavigate()
  const wishlist = useOptionalWishlist()
  const itemId = place.id || place.slug || place.name
  const to = place.slug ? `/places/${place.slug}` : `/places?q=${encodeURIComponent(place.name)}`
  const saved = wishlist?.isInWishlist(itemId) ?? false
  const canSave = !!place.id && !!wishlist

  const town = place.city || place.region
  const location = [town, place.region && town !== place.region ? place.region : null]
    .filter(Boolean)
    .join(', ')
  const facts = [place.category]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.charAt(0).toUpperCase() + value.slice(1))
  // One icon per idea: the badge says what kind of thing this is, the location
  // line says where it is, the category row says what you do there. The pin
  // belongs to the location alone — three of them on one card reads as three
  // places.
  const TypeIcon = place.type === 'city' ? Building2 : Landmark
  const CategoryIcon = placeIcon(place.category)

  const openPlace = (event?: React.MouseEvent) => {
    const wantsNewTab =
      event != null &&
      (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1)
    if (wantsNewTab) {
      window.open(to, '_blank', 'noopener')
      return
    }
    navigate(to)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPlace()
    }
  }

  const handleWishlist = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!wishlist || !place.id) return
    if (saved) wishlist.removeFromWishlist(itemId)
    else wishlist.addToWishlist(toPlaceWishlistItem(place))
  }

  return (
    <div
      className="cp-card place-cp-card"
      role="link"
      tabIndex={0}
      onClick={(event) => {
        trackPlaceClick(itemId, 'recently-explored', 0, place.category, place.region)
        openPlace(event)
      }}
      onKeyDown={handleKeyDown}
      aria-label={`View ${place.name}`}
    >
      <div className="cp-card-media">
        <OptimizedImage
          src={place.image || FALLBACK_IMAGE}
          alt={place.name}
          width={150}
          sizes="150px"
          fit="crop"
        />
        <span className="cp-card-type-badge cp-card-type-badge-default place-cp-card__badge">
          <TypeIcon size={11} strokeWidth={2.4} aria-hidden="true" />
          {place.type === 'city' ? 'City' : 'Place'}
        </span>
        {canSave && (
          <button
            type="button"
            className={`cp-card-wishlist${saved ? ' wishlist-active' : ''}`}
            onClick={handleWishlist}
            aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart size={14} fill={saved ? 'currentColor' : 'none'} strokeWidth={2} />
          </button>
        )}
      </div>

      <div className="cp-card-content">
        <h3 className="cp-card-title">
          <Link
            to={to}
            onClick={(event) => {
              event.stopPropagation()
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              trackPlaceClick(itemId, 'recently-explored', 0, place.category, place.region)
              navigate(to)
            }}
          >
            {place.name}
          </Link>
        </h3>

        {location && (
          <p className="cp-card-duration place-cp-card__location">
            <MapPin size={12} strokeWidth={2} aria-hidden="true" />
            <span>{location}</span>
          </p>
        )}

        {facts.length > 0 && (
          <ul className="cp-card-facts">
            {facts.map((fact) => (
              <li key={fact}>
                <CategoryIcon size={12} strokeWidth={2.2} aria-hidden="true" />
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="cp-card-rating">
          <Star
            size={17}
            className="cp-card-star"
            fill={place.avgRating != null && place.avgRating > 0 ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={1}
            aria-hidden="true"
          />
          <span className="cp-card-rating-value">
            {place.avgRating != null && place.avgRating > 0 ? place.avgRating.toFixed(1) : 'New'}
          </span>
        </div>
      </div>
    </div>
  )
}
