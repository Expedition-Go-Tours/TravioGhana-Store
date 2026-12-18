import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import CardRail from './CardRail'
import PlaceContinuePlanningCard from './PlaceContinuePlanningCard'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useRecentPlaces, type RecentPlace } from '../../lib/placeHistory'
import type { PlaceSummary } from '../../hooks/usePlaces'
import { placeKindOf } from '../../lib/exploreBadges'
import './PlaceHistorySection.css'

function toPlaceSummary(item: RecentPlace): PlaceSummary {
  const placeKind = item.placeKind
    ? (item.placeKind as PlaceSummary['placeKind'])
    : placeKindOf({
        name: item.name,
        category: item.category,
        listingGroup: item.listingGroup,
        primaryCategory: item.primaryCategory,
        placeType: item.placeType,
      })
  return {
    id: item.id,
    name: item.name,
    type: placeKind === 'city' || placeKind === 'town' ? placeKind : 'attraction',
    placeKind,
    placeType: item.placeType ?? null,
    listingGroup: item.listingGroup ?? null,
    primaryCategory: item.primaryCategory ?? null,
    city: item.town,
    region: item.region,
    lat: null,
    lng: null,
    slug: item.slug,
    image: item.image,
    about: item.about ?? null,
    category: item.category,
    tourCount: item.tourCount ?? 0,
    avgRating: item.avgRating ?? null,
    reviewAvgRating: item.reviewAvgRating ?? null,
    reviewCount: item.reviewCount ?? 0,
    tripadvisorRating: item.tripadvisorRating ?? null,
    tripadvisorReviewCount: item.tripadvisorReviewCount ?? null,
    startingPrice: item.startingPrice ?? null,
    tags: item.tags,
  }
}

/**
 * "Continue Exploring" — a personal rail of places the traveller has opened.
 * Uses the GetYourGuide-style horizontal card at every breakpoint so the
 * section stays visually rich on desktop and mobile. Hidden until there is
 * history; no "see all" because the list belongs to the traveller.
 */
export default function PlaceHistorySection() {
  const recent = useRecentPlaces()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const isTablet = useMediaQuery('(min-width: 769px) and (max-width: 1024px)')
  const reduceMotion = useReducedMotion()
  const places = useMemo(
    () => recent.map((item) => ({ place: toPlaceSummary(item), viewedAt: item.viewedAt })),
    [recent],
  )

  if (places.length === 0) return null

  return (
    <CardRail
      title="Continue Exploring"
      className="recently-explored-rail"
      headingVariant="places"
      cardWidth={isMobile ? 320 : isTablet ? 420 : 460}
    >
      {places.map(({ place, viewedAt }, index) => (
        <motion.div
          className="card-rail__item"
          key={place.slug ?? place.name}
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.3,
            delay: Math.min(index * 0.05, 0.25),
            ease: 'easeOut',
          }}
        >
          <PlaceContinuePlanningCard place={place} viewedAt={viewedAt} position={index} />
        </motion.div>
      ))}
    </CardRail>
  )
}
