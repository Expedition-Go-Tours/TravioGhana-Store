import { MapPin, Star, Clock, Heart, ArrowUpRight } from 'lucide-react'
import { toast } from 'sonner'
import OptimizedImage from '../../components/shared/OptimizedImage'
import FormattedPrice from '../../components/FormattedPrice'
import { toWishlistItem, useWishlist, type WishlistSource } from '../../context/WishlistContext'
import { useCombinedTourStats } from '../../hooks/useExternalReviews'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { dealPriceSummary, getHeroComboPricing, getHeroStandardAdultPrice, heroTourPulseDelay, isHeroTourId, isHolidayDecorLive, type HeroComboPricing } from '../../lib/decemberDeals'
import { tourPath } from '../../lib/tourPath'
import i18n from '../../i18n/config'
import './DecemberHeroCard.css'

interface DecemberHeroCardProps {
  tour: TourCardData
  /** Short editorial label (e.g. "Cape Coast & Kakum"). */
  label: string
  /** 0-based position in the four-card grid (rendered as 01–04). */
  index: number
  /** Eager + high fetchpriority for the first image (LCP). */
  priority?: boolean
  /** Explicit combo display pricing from the December Deals config. */
  comboPricing?: HeroComboPricing | null
}

/**
 * Premium full-bleed hero card for the four Massive December Deals products.
 * The photograph carries the card, with the tour title, facts and gold sale
 * price sitting on a forest-green gradient scrim. Keeps the same crawlable
 * title link, new-tab navigation, wishlist, combined review stats and live
 * offer pricing as the catalogue TourCard.
 */
export default function DecemberHeroCard({ tour, label, index, priority = false, comboPricing }: DecemberHeroCardProps) {
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist()
  const heroStandard = getHeroStandardAdultPrice(tour.id)
  // Saving from the December Deals page still snapshots the standard single
  // tour price and no combo-only offers, matching the single-tour surfaces.
  const item = toWishlistItem({
    ...tour,
    ...(heroStandard != null
      ? { price: `$${heroStandard}`, priceValue: heroStandard, discount: undefined, specialOffers: undefined }
      : {}),
  } as WishlistSource)
  const inWishlist = isInWishlist(item.id)

  const { rating: combinedRating, reviewCount: combinedReviews } = useCombinedTourStats({
    title: tour.title,
    location: tour.location,
    supplierName: tour.supplierName,
    rating: tour.rating,
    reviewCount: tour.reviews,
  })
  const displayRating = combinedReviews > 0 ? combinedRating.toFixed(1) : (tour.rating || '0')
  const displayReviewCount = combinedReviews > 0 ? combinedReviews : tour.reviews

  const resolvedComboPricing = comboPricing ?? (isHeroTourId(tour.id) ? getHeroComboPricing(tour.id) : null)
  const summary = dealPriceSummary(tour, resolvedComboPricing)
  const promoPrice =
    summary.hasOffer && summary.afterOffer > 0 && summary.afterOffer < summary.original
      ? summary.afterOffer
      : null
  const discountPct =
    summary.hasOffer && summary.original > 0
      ? Math.round((summary.saleDiscount / summary.original) * 100)
      : 0

  const slug = tour.slug
  const url = tourPath(tour.id, slug)
  const heroPulseDelay = isHeroTourId(tour.id) && isHolidayDecorLive()
    ? heroTourPulseDelay(tour.id)
    : null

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

  const handleCardClick = (event?: React.MouseEvent) => {
    // Clicks on the real title link / wishlist button handle themselves.
    if (event && (event.target as HTMLElement).closest?.('a, button')) return
    window.open(url, '_blank', 'noopener')
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      window.open(url, '_blank', 'noopener')
    }
  }

  return (
    <article
      className={`dh-card${heroPulseDelay ? ' hero-tour-pulse-card' : ''}`}
      style={heroPulseDelay ? ({ '--hero-pulse-delay': heroPulseDelay } as React.CSSProperties) : undefined}
      role="link"
      tabIndex={0}
      aria-label={`${tour.title} — ${label}`}
      data-tour-id={tour.id}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      onAuxClick={(event) => {
        if ((event.target as HTMLElement).closest?.('a, button')) return
        if (event.button === 1) window.open(url, '_blank', 'noopener')
      }}
    >
      <div className="dh-media" aria-hidden={!tour.image ? 'true' : undefined}>
        {tour.image ? (
          <OptimizedImage
            src={tour.image}
            alt={tour.title}
            width={320}
            height={430}
            widths={[320, 480, 640, 960, 1080]}
            fit="crop"
            gravity="auto"
            sizes="(max-width: 760px) 92vw, (max-width: 1080px) 47vw, 300px"
            loading={priority ? 'eager' : 'lazy'}
            priority={priority}
            className="dh-img"
          />
        ) : (
          <span className="dh-img-placeholder" />
        )}
        <span className="dh-scrim" aria-hidden="true" />
      </div>

      <div className="dh-top">
        <span className="dh-kicker">
          <span className="dh-index">{String(index + 1).padStart(2, '0')}</span>
          <span className="dh-kicker-label">{label}</span>
        </span>
        <div className="dh-top-right">
          {discountPct > 0 && (
            <span className="dh-sale-badge" title={`December Sale — ${discountPct}% off`}>
              −{discountPct}%
            </span>
          )}
          <button
            type="button"
            className={`dh-wishlist${inWishlist ? ' is-active' : ''}`}
            onClick={handleWishlist}
            aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={inWishlist}
          >
            <Heart size={16} strokeWidth={2.2} fill={inWishlist ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="dh-content">
        {tour.location && (
          <p className="dh-location">
            <MapPin size={12} aria-hidden="true" />
            <span>{tour.location}</span>
          </p>
        )}
        <h3 className="dh-title">
          <a
            href={url}
            target="_blank"
            rel="noopener"
            onClick={(event) => event.stopPropagation()}
          >
            {tour.title}
          </a>
        </h3>
        <div className="dh-facts">
          {tour.duration && (
            <span className="dh-fact">
              <Clock size={12} aria-hidden="true" />
              {tour.duration}
            </span>
          )}
          {displayRating && displayRating !== '0' && (
            <span className="dh-fact dh-rating">
              <Star size={12} fill="currentColor" aria-hidden="true" />
              <strong>{displayRating}</strong>
              {displayReviewCount > 0 && <em>({displayReviewCount})</em>}
            </span>
          )}
        </div>
        {summary.original > 0 && (
          <div className="dh-price-row">
            <div className="dh-price">
              <span className="dh-price-from">From</span>
              {promoPrice != null ? (
                <>
                  <s className="dh-price-strike">
                    <FormattedPrice usdPrice={summary.original} />
                  </s>
                  <strong className="dh-price-now">
                    <FormattedPrice usdPrice={promoPrice} />
                  </strong>
                </>
              ) : (
                <strong className="dh-price-now">
                  <FormattedPrice usdPrice={summary.original} />
                </strong>
              )}
            </div>
            <span className="dh-go" aria-hidden="true">
              <ArrowUpRight size={17} strokeWidth={2.4} />
            </span>
          </div>
        )}
      </div>
    </article>
  )
}
