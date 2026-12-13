import {
  Children,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import SectionHeading from '../SectionHeading'
import './PlaceRail.css'

interface PlaceRailProps {
  title: string
  subtitle?: string
  viewAllLink?: string
  /** Extra controls in the heading row — the Nearby rail's location picker. */
  action?: ReactNode
  /** Extra class on the section, for one-off rails. */
  className?: string
  children: ReactNode
}

/**
 * The places rail: a container-width-driven row of cards (five across on a
 * wide screen, down to a 1.4-card peek on a phone) with a single heading row
 * of title, "View all" and the two arrows.
 *
 * Unlike `CardRail` this does not pin a card width — the column count is a
 * container query, so the same rail reads correctly inside the places column,
 * a narrower panel, or full bleed. Tour and restaurant rails keep `CardRail`.
 */
export default function PlaceRail({ title, subtitle, viewAllLink, action, className, children }: PlaceRailProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateArrows = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    const left = el.scrollLeft > 2
    const right = el.scrollLeft < maxScroll - 2
    // Only re-render when a bound actually changes; a scroll event fires
    // dozens of times per gesture and each one would otherwise re-render.
    setCanScrollLeft((prev) => (prev === left ? prev : left))
    setCanScrollRight((prev) => (prev === right ? prev : right))
  }, [])

  const count = Children.count(children)

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    updateArrows()
    el.addEventListener('scroll', updateArrows, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateArrows) : null
    ro?.observe(el)
    return () => {
      el.removeEventListener('scroll', updateArrows)
      ro?.disconnect()
    }
  }, [updateArrows])

  // Cards arriving (or a rail shrinking) changes scrollWidth without resizing
  // the track, so re-measure once the new row has been laid out.
  useEffect(() => {
    const frame = requestAnimationFrame(updateArrows)
    return () => cancelAnimationFrame(frame)
  }, [count, updateArrows])

  // A section with nothing in it renders nothing — a bare heading over empty
  // space reads as a broken page.
  if (count === 0) return null

  const scroll = (direction: 'left' | 'right') => {
    const el = trackRef.current
    if (!el) return
    // One card per press, measured from the rendered grid so the peek layout
    // and the five-up layout both step by exactly one card.
    const first = el.querySelector<HTMLElement>(':scope > *')
    const styles = getComputedStyle(el)
    const gap = parseFloat(styles.columnGap || styles.gap || '0') || 0
    const step = first ? first.getBoundingClientRect().width + gap : el.clientWidth
    el.scrollBy({ left: direction === 'left' ? -step : step, behavior: 'smooth' })
  }

  return (
    <section className={className ? `place-rail ${className}` : 'place-rail'}>
      <SectionHeading
        title={title}
        subtitle={subtitle}
        viewAllLink={viewAllLink}
        variant="places"
        onScrollLeft={() => scroll('left')}
        onScrollRight={() => scroll('right')}
        disableLeft={!canScrollLeft}
        disableRight={!canScrollRight}
      />
      {action && <div className="place-rail__actions">{action}</div>}
      <div className="place-rail__viewport">
        <div className="place-rail__track" ref={trackRef}>
          {children}
        </div>
      </div>
    </section>
  )
}
