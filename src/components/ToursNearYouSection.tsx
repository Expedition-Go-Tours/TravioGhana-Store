import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import SectionHeading from './SectionHeading'
import TourCard from './TourCard'
import TourCardSkeleton from './TourCardSkeleton'
import { useNearbyPlace } from '../hooks/useNearbyPlace'
import { useNearbyTours } from '../hooks/useExpeditionTours'
import './ToursNearYouSection.css'

const CARD_WIDTH = 295
const GAP = 16

/**
 * "Experiences Near You" — the tours counterpart of "Places Nearby" and
 * "Restaurants Near You". The row measures from the traveller's shared
 * coordinates when there are one, otherwise the city their network address
 * points at. No location picker and no permission prompt.
 */
export default function ToursNearYouSection() {
  const { t } = useTranslation()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const near = useNearbyPlace()
  const { data: tours, isLoading } = useNearbyTours({
    lat: near.nearMe ? near.position.lat : null,
    lng: near.nearMe ? near.position.lng : null,
    city: near.city,
  })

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

  if (!tours?.length && !isLoading) return null

  return (
    <section className="toursnear-section">
      <div className="toursnear-container">
        <div className="toursnear-viewport">
          <SectionHeading
            title={t('sections.toursNearYou', { defaultValue: 'Experiences Near You' })}
            viewAllLink={`/tours?near=${encodeURIComponent(near.city)}`}
            onScrollLeft={() => scroll('left')}
            onScrollRight={() => scroll('right')}
            disableLeft={!canScrollLeft}
            disableRight={!canScrollRight}
          />
          <div className="toursnear-clip">
            <div className="toursnear-carousel" ref={scrollRef}>
              {isLoading && !tours
                ? Array.from({ length: 6 }).map((_, index) => (
                    <div key={`skeleton-${index}`} className="toursnear-card-wrap">
                      <TourCardSkeleton />
                    </div>
                  ))
                : tours?.map((tour) => (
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
