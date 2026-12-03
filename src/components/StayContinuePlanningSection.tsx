import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import SectionHeading from './SectionHeading'
import StayCard from './StayCard'
import StayContinueCard from './StayContinueCard'
import { useViewedStays } from '../hooks/useViewedStays'
import useMediaQuery from '../hooks/useMediaQuery'
import './ContinuePlanningSection.css'

const CARD_WIDTH = 560
const GAP = 24

/**
 * "Continue where you left off" on the stays home.
 *
 * Layout parity with the tours/attractions homepage rail: mobile uses the
 * compact vertical stay card, tablet and desktop use the horizontal card, and
 * the shared `.continue-planning-*` shell keeps the widths, gaps, snapping and
 * arrow behaviour identical.
 */
export default function StayContinuePlanningSection() {
  const { t } = useTranslation()
  const { stays } = useViewedStays()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const [hasOverflow, setHasOverflow] = useState(false)

  const updateArrows = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setHasOverflow(maxScroll > 1)
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft < maxScroll - 2)
  }, [])

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    const cardStep = CARD_WIDTH + GAP
    const currentIndex = Math.round(el.scrollLeft / cardStep)
    const maxIndex = Math.ceil(el.scrollWidth / cardStep) - 1
    const targetIndex =
      direction === 'left'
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
    window.addEventListener('resize', updateArrows)
    return () => {
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', updateArrows)
    }
  }, [updateArrows, stays.length])

  if (stays.length === 0) return null

  return (
    <section className={`continue-planning-section${hasOverflow ? ' has-overflow' : ''}`}>
      <div className="continue-planning-container">
        <div className="continue-planning-viewport">
          <SectionHeading
            title={t('sections.continueWhereYouLeftOff', {
              defaultValue: 'Continue where you left off',
            })}
            onScrollLeft={() => scroll('left')}
            onScrollRight={() => scroll('right')}
            disableLeft={!canScrollLeft}
            disableRight={!canScrollRight}
          />
          <div className="continue-planning-clip">
            <div className="continue-planning-carousel" ref={scrollRef}>
              {stays.map((stay) => (
                <div key={stay.id} className="continue-planning-card-wrap">
                  {isMobile ? <StayCard stay={stay} /> : <StayContinueCard stay={stay} />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
