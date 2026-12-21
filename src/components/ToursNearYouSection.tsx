import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import SectionHeading from './SectionHeading'
import TourCard from './TourCard'
import TourCardSkeleton from './TourCardSkeleton'
import { useNearbyPlace, type NearbyPlaceState } from '../hooks/useNearbyPlace'
import { useNearbyTours, useRecommendedTours } from '../hooks/useExpeditionTours'
import { trackSectionImpression } from '../lib/analytics'
import './ToursNearYouSection.css'

const CARD_WIDTH = 295
const GAP = 16

const NEAR_RADIUS_KM = 50

/**
 * `view all` must preserve the same location context the rail used: exact /
 * approximate coordinates stay in the URL, while a pure city fallback uses the
 * canonical `near` scope. Never attach a default city name to a coordinate
 * query — that would make a generic Accra fallback look like a real fix.
 */
export function nearbyToursViewAllHref(near: NearbyPlaceState): string {
  if (near.source === 'fallback') {
    return `/tours?near=${encodeURIComponent(near.city)}`
  }
  const params = new URLSearchParams()
  const hasNamedCity = near.cityKnown || (near.source === 'approximate' && Boolean(near.approximateCity))
  if (hasNamedCity && near.city) params.set('near', near.city)
  params.set('nearLat', String(near.position.lat))
  params.set('nearLng', String(near.position.lng))
  return `/tours?${params.toString()}`
}

/**
 * "Experiences Near You" — the tours counterpart of "Places Nearby" and
 * "Restaurants Near You". The row measures from the traveller's shared
 * coordinates when there are one, otherwise the approximate GeoIP fix inside
 * Ghana, otherwise an honest Accra fallback. No location picker and no
 * permission prompt.
 */
export default function ToursNearYouSection() {
  const { t } = useTranslation()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const near = useNearbyPlace()
  const hasCoordinateSource = near.source === 'exact' || near.source === 'approximate'
  const { data: tours, isLoading, isError } = useNearbyTours({
    lat: hasCoordinateSource ? near.position.lat : null,
    lng: hasCoordinateSource ? near.position.lng : null,
    exact: near.source === 'exact',
    city: near.city,
  })
  const nearbyReady = !isLoading && !tours?.length
  const { data: fallbackTours, isLoading: fallbackLoading } = useRecommendedTours(12, nearbyReady)
  const displayTours = tours?.length ? tours : (fallbackTours ?? [])
  const usingFallbackRail = nearbyReady && (fallbackTours?.length ?? 0) > 0
  const showSkeleton = (isLoading && !tours) || (nearbyReady && fallbackLoading && !fallbackTours)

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
    const onScroll = () => updateArrows()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [updateArrows])

  useEffect(() => {
    if (showSkeleton || displayTours.length === 0) return
    trackSectionImpression('tours_near_you', displayTours.length, {
      locationSource: usingFallbackRail ? 'recommended' : near.source,
      fallbackUsed: usingFallbackRail,
      nearbyError: Boolean(isError),
      cityKnown: near.cityKnown,
    })
  }, [showSkeleton, displayTours.length, usingFallbackRail, near.source, near.cityKnown, isError])

  if (!displayTours.length && !showSkeleton) return null

  const nearestDistance = displayTours[0]?.distanceKm ?? null
  const beyondNearRadius = !usingFallbackRail && nearestDistance != null && nearestDistance > NEAR_RADIUS_KM
  // An approximate GeoIP fix can carry coordinates without a city name (or a
  // city outside the canonical list). Only claim a named city when we actually
  // resolved one; otherwise say "you" rather than falling back to Accra.
  const hasNamedLocation = near.cityKnown || (near.source === 'approximate' && Boolean(near.approximateCity))
  const locationLabel = hasNamedLocation ? near.city : 'you'
  // A usable position (exact or approximate) keeps the standard "Near You"
  // heading without adding a city name or approximate-location caption. Only
  // the unknown-location Accra fallback gets a location-explicit heading, and
  // an empty nearby feed degrades to a clearly labelled popular rail.
  const heading = usingFallbackRail
    ? t('sections.popularToursInGhana', { defaultValue: 'Popular experiences in Ghana' })
    : near.source === 'fallback'
      ? t('sections.popularToursInCity', {
          defaultValue: 'Popular experiences in {{city}}',
          city: near.city,
        })
      : beyondNearRadius
        ? t('sections.toursClosestTo', {
            defaultValue: 'Closest experiences to {{city}}',
            city: locationLabel,
          })
        : t('sections.toursNearYou', { defaultValue: 'Experiences Near You' })

  return (
    <section className="toursnear-section">
      <div className="toursnear-container">
        <div className="toursnear-viewport">
          <SectionHeading
            title={heading}
            viewAllLink={usingFallbackRail ? '/tours' : nearbyToursViewAllHref(near)}
            onScrollLeft={() => scroll('left')}
            onScrollRight={() => scroll('right')}
            disableLeft={!canScrollLeft}
            disableRight={!canScrollRight}
          />
          <div className="toursnear-clip">
            <div className="toursnear-carousel" ref={scrollRef}>
              {showSkeleton
                ? Array.from({ length: 6 }).map((_, index) => (
                    <div key={`skeleton-${index}`} className="toursnear-card-wrap">
                      <TourCardSkeleton />
                    </div>
                  ))
                : displayTours.map((tour) => (
                    <div key={tour.id} className="toursnear-card-wrap">
                      <TourCard {...tour} imageClean hideFeatures />
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
