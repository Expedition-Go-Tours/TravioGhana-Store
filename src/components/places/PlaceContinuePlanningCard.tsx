import { createElement, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Clock, Heart, MapPin, Star } from 'lucide-react'
import OptimizedImage from '../shared/OptimizedImage'
import { toPlaceWishlistItem, useOptionalWishlist } from '../../context/WishlistContext'
import { trackPlaceClick } from '../../lib/analytics'
import { placeIcon } from '../../lib/placeIcons'
import { formatRecentViewedTime } from '../../lib/placeHistory'
import { derivePlaceBadges, placeKindOf, placeTypeBadge } from '../../lib/exploreBadges'
import type { PlaceSummary } from '../../hooks/usePlaces'
import '../ContinuePlanningCard.css'
import '../ContinueExploringCard.css'

/**
 * Horizontal "Continue Exploring" card for a recently viewed place.
 *
 * Keeps the GetYourGuide-style media-left / details-right layout, but uses the
 * Places visual language: a large photo plate with one type pill, recency in
 * the eyebrow, grounded support pills and a clear next action instead of a
 * generic "Place" badge.
 */
export default function PlaceContinuePlanningCard({
  place,
  viewedAt,
  position = 0,
}: {
  place: PlaceSummary
  viewedAt?: number
  position?: number
}) {
  const navigate = useNavigate()
  const wishlist = useOptionalWishlist()
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  const itemId = place.id || place.slug || place.name
  const to = place.slug ? `/places/${place.slug}` : `/places?q=${encodeURIComponent(place.name)}`
  const saved = wishlist?.isInWishlist(itemId) ?? false
  const canSave = !!place.id && !!wishlist
  const showImage = !!place.image && failedSrc !== place.image

  const town = place.city || place.region
  const location = [town, place.region && town !== place.region ? place.region : null]
    .filter(Boolean)
    .join(', ')

  const CategoryIcon = placeIcon(place.category)
  const viewedText = viewedAt ? formatRecentViewedTime(viewedAt) : null

  const score = (() => {
    if (place.tripadvisorRating != null && place.tripadvisorRating > 0) {
      return {
        rating: place.tripadvisorRating,
        reviews: place.tripadvisorReviewCount ?? null,
        source: 'Tripadvisor',
      }
    }
    if (
      place.reviewAvgRating != null &&
      place.reviewAvgRating > 0 &&
      (place.reviewCount ?? 0) > 0
    ) {
      return {
        rating: place.reviewAvgRating,
        reviews: place.reviewCount ?? null,
        source: 'Travio',
      }
    }
    if (place.avgRating != null && place.avgRating > 0) {
      return { rating: place.avgRating, reviews: place.reviewCount ?? null, source: 'Travio' }
    }
    return null
  })()

  const kind = placeKindOf(place)
  const typeBadge = placeTypeBadge(place)
  const badges = derivePlaceBadges({
    name: place.name,
    category: place.category,
    placeType: place.type,
    placeKind: kind,
    listingGroup: place.listingGroup,
    primaryCategory: place.primaryCategory,
    cataloguePlaceType: place.placeType,
    tags: place.tags,
    tourCount: place.tourCount,
    region: place.region,
    score: score?.rating ?? null,
  })
    .filter((badge) => !typeBadge || badge.label !== typeBadge.label)
    // The footer CTA already states the tour count; a second pill repeating it
    // wastes a line in the already compact mobile card.
    .filter((badge) => !/^\d+\s+tours?$/i.test(badge.label))
    // The location line already names the region.
    .filter(
      (badge) =>
        !place.region || badge.label.toLowerCase() !== place.region.trim().toLowerCase(),
    )
    // Keep the mobile card scannable: at most two supporting pills.
    .slice(0, 2)

  const tourLabel =
    (place.tourCount ?? 0) > 0
      ? `${place.tourCount} ${place.tourCount === 1 ? 'tour' : 'tours'}`
      : null
  const ctaLabel = tourLabel ?? 'View place'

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
      className="cp-card xp-card place-cp-card"
      role="link"
      tabIndex={0}
      onClick={(event) => {
        trackPlaceClick(itemId, 'recently-explored', position, place.category, place.region)
        openPlace(event)
      }}
      onKeyDown={handleKeyDown}
      aria-label={`Resume ${place.name}`}
    >
      <div className="cp-card-media xp-card__media">
        {showImage ? (
          <OptimizedImage
            src={place.image}
            alt={place.name}
            width={180}
            sizes="(max-width: 768px) 112px, 180px"
            fit="crop"
            onError={() => setFailedSrc(place.image)}
          />
        ) : (
          <span className="xp-card__no-image" aria-hidden="true">
            <span className="xp-card__no-image-icon">
              {createElement(CategoryIcon, { size: 18, strokeWidth: 1.8 })}
            </span>
            <span>Photo coming soon</span>
          </span>
        )}

        {typeBadge && (
          <span
            className={`cp-card__type-badge xp-card__badge xp-card__badge--${typeBadge.tone}`}
          >
            {createElement(typeBadge.icon, { size: 10, strokeWidth: 2.3, 'aria-hidden': true })}
            <span>{typeBadge.label}</span>
          </span>
        )}

        {canSave && (
          <button
            type="button"
            className={`cp-card-wishlist xp-card__heart${saved ? ' wishlist-active' : ''}`}
            onClick={handleWishlist}
            aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart size={14} fill={saved ? 'currentColor' : 'none'} strokeWidth={2} />
          </button>
        )}
      </div>

      <div className="cp-card-content xp-card__content">
        {viewedText && (
          <p className="xp-card__eyebrow">
            <Clock size={10} strokeWidth={2.2} aria-hidden="true" />
            Viewed {viewedText}
          </p>
        )}

        <h3 className="cp-card-title xp-card__title">
          <Link
            to={to}
            onClick={(event) => {
              event.stopPropagation()
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              trackPlaceClick(itemId, 'recently-explored', position, place.category, place.region)
              navigate(to)
            }}
          >
            {place.name}
          </Link>
        </h3>

        {location && (
          <p className="cp-card-duration xp-card__location">
            <MapPin size={11} strokeWidth={2} aria-hidden="true" />
            <span>{location}</span>
          </p>
        )}

        {badges.length > 0 && (
          <div className="xp-card__badges">
            {badges.map((badge) => (
              <span
                key={badge.label}
                className={`xp-card__badge xp-card__badge--${badge.tone}`}
              >
                {createElement(badge.icon, { size: 10, strokeWidth: 2.3, 'aria-hidden': true })}
                <span>{badge.label}</span>
              </span>
            ))}
          </div>
        )}

        <div className="xp-card__footer">
          {score && (
            <span
              className="xp-card__score"
              aria-label={`${score.rating.toFixed(1)} out of 5 on ${score.source}`}
            >
              <Star size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              <strong>{score.rating.toFixed(1)}</strong>
              {score.reviews != null && (
                <span className="xp-card__score-count">
                  ({score.reviews.toLocaleString()})
                </span>
              )}
            </span>
          )}
          <span className="xp-card__cta">
            {ctaLabel}
            <ArrowRight size={13} strokeWidth={2.3} aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  )
}
