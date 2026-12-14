import { createElement, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Clock, Heart, MapPin, Star, UtensilsCrossed } from 'lucide-react'
import { toast } from 'sonner'
import i18n from '../i18n/config'
import OptimizedImage from './shared/OptimizedImage'
import { trackRestaurantClick } from '../lib/analytics'
import { formatRecentViewedTime } from '../lib/placeHistory'
import { deriveRestaurantBadges } from '../lib/exploreBadges'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { useWishlist, toRestaurantWishlistItem } from '../context/WishlistContext'
import './ContinuePlanningCard.css'
import './ContinueExploringCard.css'

function locationLabel(venue: RestaurantVenue): string {
  const city = venue.city || venue.region
  return [venue.neighbourhood, city && city !== venue.neighbourhood ? city : null]
    .filter(Boolean)
    .join(', ')
}

function viewedTime(viewedAt?: string): string | null {
  if (!viewedAt) return null
  const timestamp = Date.parse(viewedAt)
  if (Number.isNaN(timestamp)) return null
  return formatRecentViewedTime(timestamp)
}

/**
 * Restaurant counterpart to the Places Continue Exploring card. Identical
 * horizontal layout, recency pill and TourCard-style badges so the recently
 * viewed rail reads the same across verticals.
 */
export default function RestaurantExploreCard({
  venue,
  viewedAt,
  position = 0,
}: {
  venue: RestaurantVenue
  viewedAt?: string
  position?: number
}) {
  const navigate = useNavigate()
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  const to = `/restaurants/${venue.slug}`
  const image = venue.coverPhoto || venue.photos[0] || null
  const showImage = !!image && failedSrc !== image
  const location = locationLabel(venue) || 'Ghana'
  const item = toRestaurantWishlistItem(venue)
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist()
  const inWishlist = isInWishlist(item.id)
  const viewedText = viewedTime(viewedAt)

  const score: { rating: number; reviews: number; source: string } | null = (() => {
    const external = venue.external
    if (external?.rating != null && external.rating > 0) {
      const source =
        external.source === 'TRIPADVISOR'
          ? 'Tripadvisor'
          : /google/i.test(external.source)
            ? 'Google'
            : 'the web'
      return { rating: external.rating, reviews: external.reviewCount, source }
    }
    if (venue.rating != null && venue.rating > 0 && venue.reviewCount > 0) {
      return { rating: venue.rating, reviews: venue.reviewCount, source: 'Travio' }
    }
    return null
  })()

  const badges = deriveRestaurantBadges(venue)

  const trackActivation = () => {
    trackRestaurantClick(
      venue.id,
      'recently-explored',
      position,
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
      className="cp-card xp-card restaurant-xp-card"
      role="link"
      tabIndex={0}
      onClick={openRestaurant}
      onKeyDown={handleKeyDown}
      aria-label={`Resume ${venue.name}`}
    >
      <div className="cp-card-media xp-card__media">
        {showImage ? (
          <OptimizedImage
            src={image}
            alt={venue.name}
            width={180}
            sizes="(max-width: 768px) 96px, 180px"
            fit="crop"
            onError={() => setFailedSrc(image)}
          />
        ) : (
          <span className="xp-card__no-image" aria-hidden="true">
            <span className="xp-card__no-image-icon">
              <UtensilsCrossed size={18} strokeWidth={1.8} />
            </span>
            <span>Photo coming soon</span>
          </span>
        )}

        <span className="xp-card__recent">
          <Clock size={10} strokeWidth={2.4} aria-hidden="true" />
          <span className="xp-card__recent-full">Recently viewed</span>
          <span className="xp-card__recent-short">Recent</span>
        </span>

        <button
          type="button"
          className={`cp-card-wishlist xp-card__heart${inWishlist ? ' wishlist-active' : ''}`}
          onClick={handleWishlist}
          aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Heart size={14} fill={inWishlist ? 'currentColor' : 'none'} strokeWidth={2} />
        </button>
      </div>

      <div className="cp-card-content xp-card__content">
        {viewedText && (
          <p className="xp-card__eyebrow">
            <Clock size={10} strokeWidth={2.2} aria-hidden="true" />
            Viewed {viewedText}
          </p>
        )}

        <h3 className="cp-card-title xp-card__title">
          <Link to={to} onClick={handleTitleClick}>
            {venue.name}
          </Link>
        </h3>

        <p className="cp-card-duration xp-card__location">
          <MapPin size={11} strokeWidth={2} aria-hidden="true" />
          <span>{location}</span>
        </p>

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
              {score.reviews > 0 && (
                <span className="xp-card__score-count">
                  ({score.reviews.toLocaleString()})
                </span>
              )}
            </span>
          )}
          <span className="xp-card__cta">
            <span className="restaurant-xp-card__cta-full">View restaurant</span>
            <span className="restaurant-xp-card__cta-short">View</span>
            <ArrowRight size={13} strokeWidth={2.3} aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  )
}
