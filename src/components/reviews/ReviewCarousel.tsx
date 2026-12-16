import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import SectionHeading from '../SectionHeading'
import StarRating from '../StarRating'
import ReviewRailCard from './ReviewRailCard'
import useMediaQuery from '../../hooks/useMediaQuery'
import useRafCallback from '../../hooks/useRafCallback'
import type { RailReview } from './reviewRail'
import './ReviewCarousel.css'

const AUTO_SCROLL_INTERVAL = 5000
/** Copies of the rail used for the endless swipe (previous / current / next). */
const LOOP_COPIES = 3

/**
 * Horizontal, endlessly looping review rail for the place + restaurant detail
 * pages. Matches the tours "What Travellers are Saying" section: heading with
 * arrows, a rating stats bar, and a swipeable row of review cards. Every
 * review source is passed in one flat list, so there is no per-source
 * partition; the rail loops in both directions with no "View all".
 */
export default function ReviewCarousel({
  reviews,
  rating = null,
  reviewCount = 0,
  title = 'What Travellers are Saying',
  action,
  showSeeAll = true,
}: {
  reviews: RailReview[]
  rating?: number | null
  reviewCount?: number
  title?: string
  /** Extra control beside the stats (e.g. "Write a review"). */
  action?: ReactNode
  /** Show the heading's "See all reviews" dialog trigger. */
  showSeeAll?: boolean
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const [visible, setVisible] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const isMobile = useMediaQuery('(max-width: 1023px)')
  const reduceMotion = useReducedMotion()
  const isHovering = useRef(false)
  const autoScrollTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const looping = reviews.length > 1

  const loopedCards = useMemo(() => {
    if (!looping) return reviews.map((review) => ({ key: review.id, review, decorative: false }))
    const cards: { key: string; review: RailReview; decorative: boolean }[] = []
    for (let copy = 0; copy < LOOP_COPIES; copy += 1) {
      for (const review of reviews) {
        cards.push({ key: `${copy}:${review.id}`, review, decorative: copy !== 1 })
      }
    }
    return cards
  }, [reviews, looping])

  const measureStep = useCallback(() => {
    const el = scrollRef.current
    if (!el) return 0
    const first = el.querySelector<HTMLElement>('.rail-review-card-wrap')
    if (!first) return 0
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
    return first.getBoundingClientRect().width + gap
  }, [])

  const updateArrows = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    if (looping) {
      const setWidth = measureStep() * reviews.length
      if (setWidth > 0) {
        if (el.scrollLeft <= 1) el.scrollLeft += setWidth
        else if (el.scrollLeft >= setWidth * 2) el.scrollLeft -= setWidth
      }
      setCanScrollLeft(true)
      setCanScrollRight(true)
      return
    }
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 5)
    setCanScrollRight(el.scrollLeft < maxScroll - 5)
  }, [looping, measureStep, reviews.length])
  const updateArrowsRaf = useRafCallback(updateArrows)

  const scrollTo = (target: number) => {
    const el = scrollRef.current
    if (!el) return
    if (looping) {
      el.scrollTo({ left: target, behavior: 'smooth' })
      return
    }
    const maxScroll = el.scrollWidth - el.clientWidth
    el.scrollTo({ left: Math.min(target, maxScroll), behavior: 'smooth' })
  }

  const pageStep = () => {
    const el = scrollRef.current
    const step = measureStep()
    if (!el || !step) return 0
    return step * Math.max(1, Math.round(el.clientWidth / step))
  }

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    const delta = pageStep()
    scrollTo(direction === 'left' ? el.scrollLeft - delta : el.scrollLeft + delta)
  }

  // Start in the middle copy so the first swipe works in both directions.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el || !looping) return
    const setWidth = measureStep() * reviews.length
    if (setWidth > 0) el.scrollLeft = setWidth
  }, [looping, measureStep, reviews.length])

  const startAutoScroll = useCallback(() => {
    if (autoScrollTimer.current) return
    autoScrollTimer.current = setInterval(() => {
      const el = scrollRef.current
      if (!el || isHovering.current) return
      const step = measureStep()
      if (!step) return
      scrollTo(el.scrollLeft + step)
    }, AUTO_SCROLL_INTERVAL)
  }, [measureStep])

  const stopAutoScroll = useCallback(() => {
    if (autoScrollTimer.current) {
      clearInterval(autoScrollTimer.current)
      autoScrollTimer.current = null
    }
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateArrows()
    const onScroll = () => updateArrowsRaf()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [updateArrows, updateArrowsRaf, reviews])

  // A resize changes the card width (and therefore a copy's width): recentre.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !looping || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const setWidth = measureStep() * reviews.length
      if (setWidth <= 0) return
      if (el.scrollLeft <= 1 || el.scrollLeft >= setWidth * 2) {
        el.scrollLeft = setWidth
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [looping, measureStep, reviews.length])

  // Track visibility so desktop auto-scroll only runs while on screen.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '200px',
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (isMobile || reduceMotion || !visible || !looping) {
      stopAutoScroll()
      return
    }
    startAutoScroll()
    return () => stopAutoScroll()
  }, [isMobile, reduceMotion, visible, looping, startAutoScroll, stopAutoScroll])

  // The "See all reviews" list closes on Escape like every other dialog.
  useEffect(() => {
    if (!showSeeAll || !showAll) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowAll(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [showAll, showSeeAll])

  // Lock background scroll while the reviews sheet is open.
  useEffect(() => {
    if (!showAll) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [showAll])

  if (reviews.length === 0) return null

  return (
    <section className="review-rail" aria-label={title}>
      <SectionHeading
        title={title}
        onViewAllClick={showSeeAll ? () => setShowAll(true) : undefined}
        viewAllLabel={showSeeAll ? 'See all reviews →' : undefined}
        onScrollLeft={() => scroll('left')}
        onScrollRight={() => scroll('right')}
        disableLeft={!canScrollLeft}
        disableRight={!canScrollRight}
      />

      <div className={`review-rail__stats${action ? ' review-rail__stats--with-action' : ''}`}>
        <div className="review-rail__rating">
          {rating != null && (
            <>
              <span className="review-rail__number">{rating.toFixed(1)}</span>
              <StarRating
                value={rating}
                size={16}
                gap={1}
                filledColor="#16a34a"
                emptyColor="#e5e7eb"
              />
              <span className="review-rail__divider" aria-hidden="true" />
            </>
          )}
          <span className="review-rail__text">
            <span className="review-rail__from">From </span>
            <strong>{reviewCount.toLocaleString()}</strong>{' '}
            {reviewCount === 1 ? 'review' : 'reviews'}
          </span>
        </div>
        {action}
      </div>

      <div
        className="review-rail__clip"
        onMouseEnter={() => {
          isHovering.current = true
        }}
        onMouseLeave={() => {
          isHovering.current = false
        }}
      >
        <div
          className="review-rail__carousel"
          ref={scrollRef}
          aria-label={looping ? 'Reviews, swipe for more' : undefined}
        >
          {loopedCards.map(({ key, review, decorative }) => (
            <div key={key} className="rail-review-card-wrap" aria-hidden={decorative || undefined}>
              <ReviewRailCard review={review} decorative={decorative} />
            </div>
          ))}
        </div>
      </div>

      {showSeeAll && showAll && (
        <div className="review-rail__all-overlay" onClick={() => setShowAll(false)}>
          <div
            className="review-rail__all-modal"
            role="dialog"
            aria-modal="true"
            aria-label="All reviews"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="review-rail__all-handle" aria-hidden="true" />
            <div className="review-rail__all-header">
              <div className="review-rail__all-heading">
                <p className="review-rail__all-eyebrow">Guest reviews</p>
                <h3 className="review-rail__all-title">What travellers are saying</h3>
                <div className="review-rail__all-summary">
                  {rating != null && (
                    <span className="review-rail__all-score">{rating.toFixed(1)}</span>
                  )}
                  {rating != null && (
                    <StarRating
                      value={rating}
                      size={15}
                      gap={1}
                      filledColor="#16a34a"
                      emptyColor="#e5e7eb"
                    />
                  )}
                  <span className="review-rail__all-count">
                    {reviewCount.toLocaleString()} {reviewCount === 1 ? 'review' : 'reviews'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="review-rail__all-close"
                onClick={() => setShowAll(false)}
                aria-label="Close reviews"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="review-rail__all-list">
              {reviews.map((review) => (
                <ReviewRailCard key={review.id} review={review} full />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
