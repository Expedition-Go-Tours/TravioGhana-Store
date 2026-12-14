import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import CardRail from './places/CardRail'
import RestaurantExploreCard from './RestaurantExploreCard'
import useMediaQuery from '../hooks/useMediaQuery'
import { useRestaurantViewHistory } from '../context/RestaurantViewHistoryContext'
import './places/PlaceHistorySection.css'

/**
 * "Continue Exploring" for restaurants — the same personal recently-viewed
 * rail as the Places home page, fed by RestaurantViewHistoryContext. Hidden
 * until the visitor has opened a restaurant.
 */
export default function RestaurantContinueExploringSection() {
  const { viewedRestaurants } = useRestaurantViewHistory()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const isTablet = useMediaQuery('(min-width: 769px) and (max-width: 1024px)')
  const reduceMotion = useReducedMotion()

  const recent = useMemo(
    () =>
      [...viewedRestaurants]
        .sort((a, b) => Date.parse(b.viewedAt) - Date.parse(a.viewedAt))
        .slice(0, 8),
    [viewedRestaurants],
  )

  if (recent.length === 0) return null

  return (
    <CardRail
      title="Continue Exploring"
      className="recently-explored-rail"
      headingVariant="places"
      cardWidth={isMobile ? 242 : isTablet ? 420 : 460}
    >
      {recent.map((venue, index) => (
        <motion.div
          className="card-rail__item"
          key={venue.id || venue.slug}
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.3,
            delay: Math.min(index * 0.05, 0.25),
            ease: 'easeOut',
          }}
        >
          <RestaurantExploreCard venue={venue} viewedAt={venue.viewedAt} position={index} />
        </motion.div>
      ))}
    </CardRail>
  )
}
