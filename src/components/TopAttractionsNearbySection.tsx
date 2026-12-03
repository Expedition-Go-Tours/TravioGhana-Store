import { useRef, useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import SectionHeading from './SectionHeading'
import TourCardSkeleton from './TourCardSkeleton'
import { type Attraction } from './attractionsData'
import { useAttractions, type HomepageAttraction } from '../hooks/useHomepageSections'
import { transformImage } from '../lib/image'
import './TopAttractionsNearbySection.css'

const CARD_WIDTH = 295
const GAP = 16

export function AttractionCard({
  attraction,
  onClick,
  href,
  showPrice = true,
  badgeLabel,
}: {
  attraction: Attraction
  onClick?: () => void
  /** Real link target — crawlers follow it. Without one the card is a button. */
  href?: string
  /** Places have no product price — the Nearby rail hides it. */
  showPrice?: boolean
  /** Override the top-left badge (places show their category). */
  badgeLabel?: string
}) {
  const { t } = useTranslation()
  const priceStr = attraction.startingPrice != null ? `$${attraction.startingPrice}` : ''
  const distanceStr = attraction._distance != null
    ? attraction._distance < 1
      ? `${Math.round(attraction._distance * 1000)}m`
      : `${attraction._distance.toFixed(1)} km`
    : null

  const content = (
    <>
      {attraction.heroImage && (
        <img
          src={transformImage(attraction.heroImage, { width: 590, height: 672, quality: 'auto:best', format: 'auto', fit: 'fill' }) ?? attraction.heroImage}
          alt={attraction.name}
          className="attraction-card-img"
          loading="lazy"
          decoding="async"
          width={295}
          height={336}
          onError={(e) => {
            const target = e.currentTarget
            target.onerror = null
            target.src = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=590&h=672&fit=crop'
          }}
        />
      )}
      <div className="attraction-card-overlay" />
      <div className="attraction-card-badges">
        <span className="attraction-card-badge">
          {badgeLabel || t('sections.attractionsBadge', { defaultValue: 'Attraction' })}
        </span>
        {distanceStr && (
          <span className="attraction-card-distance">
            {distanceStr}
          </span>
        )}
      </div>
      <div className="attraction-card-footer">
        <div className="attraction-card-location">
          <MapPin className="attraction-card-pin" size={13} />
          <span>{attraction.tourCount} {t('sections.tours', { defaultValue: 'tours' })}</span>
        </div>
        <div className="attraction-card-title-row">
          <h3 className="attraction-card-title" title={attraction.name}>{attraction.name}</h3>
          {showPrice && priceStr && (
            <div className="attraction-card-price">
              <p className="attraction-card-from">{t('common.from')}</p>
              <p className="attraction-card-amount">{priceStr}</p>
            </div>
          )}
        </div>
      </div>
    </>
  )

  return href ? (
    <Link className="attraction-card" to={href} onClick={onClick}>
      {content}
    </Link>
  ) : (
    <button type="button" className="attraction-card" onClick={onClick}>
      {content}
    </button>
  )
}

interface Props {
  preloaded?: HomepageAttraction[]
  title?: string
  location?: string
}

export default function TopAttractionsNearbySection({ preloaded, title, location }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const { data: attractionsData, isLoading } = useAttractions(12, !preloaded)

  const attractions = (preloaded ?? attractionsData) ?? []

  // No geolocation is requested here: the browser prompt may only appear from
  // an explicit user action elsewhere (e.g. the booking "Use my current
  // location" button). When the traveller has opted in, the stored location
  // feeds the fallback attractions/recommended hooks automatically.

  const updateArrows = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft < maxScroll - 2)
  }, [])

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    const cardStep = CARD_WIDTH + GAP
    const currentIndex = Math.round(el.scrollLeft / cardStep)
    const maxIndex = Math.ceil(el.scrollWidth / cardStep) - 1
    const targetIndex = direction === 'left'
      ? Math.max(0, currentIndex - 3)
      : Math.min(currentIndex + 3, maxIndex)
    el.scrollTo({ left: targetIndex * cardStep, behavior: 'smooth' })
  }

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateArrows()
    el.addEventListener('scroll', updateArrows, { passive: true })
    return () => el.removeEventListener('scroll', updateArrows)
  }, [updateArrows])

  return (
    <section className="attractions-section">
      <div className="attractions-container">
        <div className="attractions-viewport">
          <SectionHeading
            title={title || t('sections.topAttractionsNearby')}
            viewAllLink={location ? `/tours?near=${encodeURIComponent(location)}&section=Top Attractions Nearby` : "/tours?section=Top Attractions Nearby"}
            onScrollLeft={() => scroll('left')}
            onScrollRight={() => scroll('right')}
            disableLeft={!canScrollLeft}
            disableRight={!canScrollRight}
          />
          {isLoading ? (
            <div className="attractions-clip">
              <div className="attractions-carousel" ref={scrollRef}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={`skeleton-${i}`} className="attractions-card-wrap">
                    <TourCardSkeleton />
                  </div>
                ))}
              </div>
            </div>
          ) : attractions.length === 0 ? (
            <div className="attractions-empty">{t('sections.noAttractions', { defaultValue: 'No attractions found.' })}</div>
          ) : (
            <div className="attractions-clip">
              <div className="attractions-carousel" ref={scrollRef}>
                {attractions.map((attraction, i) => (
                  <div key={`${attraction.name}-${i}`} className="attractions-card-wrap">
                    <AttractionCard
                      attraction={attraction}
                      onClick={() => navigate(
                        attraction.slug
                          ? `/places/${attraction.slug}`
                          : `/places?q=${encodeURIComponent(attraction.name)}`,
                      )}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
