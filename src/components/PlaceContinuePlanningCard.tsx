import { Link, useNavigate } from 'react-router-dom'
import { Building2, Heart, Landmark, MapPin, Star, Tag } from 'lucide-react'
import { toast } from 'sonner'
import i18n from '../i18n/config'
import OptimizedImage from './shared/OptimizedImage'
import { trackPlaceClick } from '../lib/analytics'
import type { PlaceSummary } from '../hooks/usePlaces'
import { useWishlist, toPlaceWishlistItem } from '../context/WishlistContext'
import './ContinuePlanningCard.css'
import './PlaceContinuePlanningCard.css'

interface PlaceContinuePlanningCardProps {
  place: PlaceSummary
  section?: string
  position?: number
}

/**
 * Place counterpart to the tours / restaurants Continue Planning card. It
 * reuses the same `.cp-card` surface, typography and heart position, so a
 * saved place stacks identically to a saved tour or restaurant on phones.
 */
export default function PlaceContinuePlanningCard({
  place,
  section,
  position,
}: PlaceContinuePlanningCardProps) {
  const navigate = useNavigate()
  const to = place.slug ? `/places/${place.slug}` : `/places?q=${encodeURIComponent(place.name)}`
  const photos = [...new Set([place.image, ...(place.photos ?? [])].filter(Boolean) as string[])]
  const image = photos[0] ?? null
  const town = place.city || place.region
  const location = [town, place.region && town !== place.region ? place.region : null]
    .filter(Boolean)
    .join(', ')
  const facts = (() => {
    const out: string[] = []
    const push = (value?: string | null) => {
      const text = String(value || '').trim()
      if (!text || out.some((item) => item.toLowerCase() === text.toLowerCase())) return
      out.push(text)
    }
    for (const chip of place.chips ?? []) push(chip)
    push(place.placeType)
    push(place.primaryCategory)
    push(place.category)
    return out.slice(0, 3)
  })()
  const item = toPlaceWishlistItem(place)
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist()
  const inWishlist = isInWishlist(item.id)
  const tourCount = typeof place.tourCount === 'number' ? place.tourCount : 0

  const trackActivation = () => {
    trackPlaceClick(item.id, section || 'place', position ?? 0, place.category, place.region)
  }

  const openPlace = (event?: React.MouseEvent) => {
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
      openPlace()
    }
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

  return (
    <div
      className="cp-card place-cp-card"
      role="link"
      tabIndex={0}
      onClick={openPlace}
      onKeyDown={handleKeyDown}
      aria-label={`View ${place.name}`}
    >
      <div className="cp-card-media">
        {image ? (
          <OptimizedImage src={image} alt={place.name} width={400} sizes="150px" />
        ) : (
          <span className="place-cp-card__no-image">No photo yet</span>
        )}
        <span className="cp-card-type-badge cp-card-type-badge-default place-cp-card__badge">
          {place.type === 'city' ? (
            <Building2 size={11} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Landmark size={11} strokeWidth={2.4} aria-hidden="true" />
          )}
          {place.type === 'city' ? 'City' : 'Place'}
        </span>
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
            {place.name}
          </Link>
        </h3>

        <p className="cp-card-duration place-cp-card__location">
          <MapPin size={12} strokeWidth={2} aria-hidden="true" />
          <span>{location || 'Ghana'}</span>
        </p>

        {facts.length > 0 && (
          <ul className="cp-card-facts">
            {facts.map((fact) => (
              <li key={fact}>
                <Tag size={12} strokeWidth={2.2} aria-hidden="true" />
                <span>{fact}</span>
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
            {place.avgRating != null && place.avgRating > 0 ? place.avgRating.toFixed(1) : 'New'}
          </span>
          {tourCount > 0 && (
            <span className="cp-card-rating-count">
              {tourCount} {tourCount === 1 ? 'thing to do' : 'things to do'}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
