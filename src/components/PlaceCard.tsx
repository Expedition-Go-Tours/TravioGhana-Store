import { Link } from 'react-router-dom'
import { Gem, MapPin, Mountain, Sparkles, Star, TrendingUp, Users, type LucideIcon } from 'lucide-react'
import OptimizedImage from './shared/OptimizedImage'
import FormattedPrice from './FormattedPrice'
import { toPlaceWishlistItem, useOptionalWishlist } from '../context/WishlistContext'
import { trackPlaceClick, trackPlaceSaved } from '../lib/analytics'
import type { PlaceSummary, PlaceTag } from '../hooks/usePlaces'
import './TourCard.css'
import './PlaceCard.css'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80'

const PLACE_TAGS: Record<PlaceTag, { label: string; Icon: LucideIcon }> = {
  featured: { label: 'Featured', Icon: Sparkles },
  popular: { label: 'Popular', Icon: TrendingUp },
  'hidden-gem': { label: 'Hidden gem', Icon: Gem },
  'top-rated': { label: 'Top rated', Icon: Star },
  family: { label: 'Family-friendly', Icon: Users },
  scenic: { label: 'Scenic', Icon: Mountain },
}

export function PlaceTagChips({ tags }: { tags?: PlaceTag[] }) {
  if (!tags?.length) return null
  return (
    <>
      {tags.map((tag) => {
        const meta = PLACE_TAGS[tag]
        if (!meta) return null
        return (
          <span key={tag} className={`tour-card-badge place-card__tag place-card__tag--${tag}`}>
            <meta.Icon size={12} strokeWidth={2.2} aria-hidden="true" />
            {meta.label}
          </span>
        )
      })}
    </>
  )
}

function displayLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

interface PlaceCardProps {
  place: PlaceSummary
  /** Priority image loading for the first row above the fold. */
  priority?: boolean
  /** Where the card sits, for analytics. */
  section?: string
  position?: number
  /** Results-page variant: the same clean card shell as the All Tours grid. */
  clean?: boolean
}

/**
 * A place card that mirrors TourCard 1:1 — same image treatment, type badge,
 * wishlist heart, meta/features rows and rating/price footer. The only
 * difference is the data source (a PlaceSummary instead of a Tour).
 */
export default function PlaceCard({ place, priority = false, section = 'places', position = 0, clean = false }: PlaceCardProps) {
  const wishlist = useOptionalWishlist()
  const itemId = place.id || place.slug || place.name
  const saved = wishlist?.isInWishlist(itemId) ?? false

  const town = place.city || place.region
  const location = [town, place.region && town !== place.region ? place.region : null]
    .filter(Boolean)
    .join(', ')
  const href = place.slug ? `/places/${place.slug}` : `/places?q=${encodeURIComponent(place.name)}`
  const description = place.about
    ? place.about.length > 120 ? `${place.about.slice(0, 117)}…` : place.about
    : ''
  const categoryLabel = place.category ? displayLabel(place.category) : null
  const hasRating = place.avgRating != null && place.avgRating > 0
  const price = place.startingPrice != null ? place.startingPrice : null

  const toggleSaved = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!wishlist) return
    trackPlaceSaved(itemId, saved ? 'remove' : 'add')
    if (saved) wishlist.removeFromWishlist(itemId)
    else wishlist.addToWishlist(toPlaceWishlistItem(place))
  }

  return (
    <div className="place-card-shell">
      <Link
        to={href}
        className={`tour-card place-card${clean ? ' tour-card-clean' : ''}`}
        onClick={() => trackPlaceClick(itemId, section, position, place.category, place.region)}
      >
        <div className="tour-card-image">
          <div className="tour-card-slides" style={{ transform: 'translateX(0%)' }}>
            <div className="tour-card-slide tour-card-slide-active">
              <OptimizedImage
                src={place.image || FALLBACK_IMAGE}
                alt={place.name}
                width={600}
                height={400}
                fit="crop"
                gravity="auto"
                sizes="(max-width: 640px) 90vw, (max-width: 1100px) 45vw, 295px"
                loading={priority ? 'eager' : 'lazy'}
                priority={priority}
              />
            </div>
          </div>
          {!clean && <div className="tour-card-image-fade" />}
          {categoryLabel && (
            <span className="tour-card-image-type-badge tour-card-badge-type-activity">
              <MapPin size={12} strokeWidth={2.4} aria-hidden="true" />
              {categoryLabel}
            </span>
          )}
        </div>

        <div className="tour-card-body">
          <div className="tour-card-location-row">
            {location && (
              <span className="tour-card-location">
                <MapPin size={12} strokeWidth={2} aria-hidden="true" />
                {location}
              </span>
            )}
          </div>

          <h3 className="tour-card-title" title={place.name}>{place.name}</h3>

          <div className="tour-card-meta">
            <PlaceTagChips tags={place.tags} />
          </div>

          {description && <div className="tour-card-features">{description}</div>}

          <div className="tour-card-bottom">
            <div className="tour-card-rating">
              <Star
                size={14}
                fill={hasRating ? '#39AD6C' : 'none'}
                stroke={hasRating ? '#39AD6C' : '#d1d5db'}
                strokeWidth={1}
                aria-hidden="true"
              />
              <span className="tour-card-rating-value">{hasRating ? place.avgRating!.toFixed(1) : 'New'}</span>
            </div>
            {price != null && (
              <div className="tour-card-price">
                <span className="tour-card-from">From </span>
                <span className="tour-card-price-value">
                  <FormattedPrice usdPrice={price} />
                </span>
              </div>
            )}
          </div>
        </div>
      </Link>

      <button
        type="button"
        className={`tour-card-wishlist${saved ? ' wishlist-active' : ''}`}
        onClick={toggleSaved}
        aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </button>
    </div>
  )
}
