import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import SectionHeading from '../SectionHeading'
import './CardRail.css'

interface CardRailProps {
  title: string
  subtitle?: string
  viewAllLink?: string
  children: ReactNode
  /** Card width in px — the scroll step. Defaults to the home rails' 295. */
  cardWidth?: number
  /** Extra class on the section, for rail-specific sizing. */
  className?: string
  /** Pass a heading treatment through to `SectionHeading`. */
  headingVariant?: 'default' | 'places'
}

/**
 * The horizontal rail used by the storefront home sections (295px cards, arrow
 * controls, hidden scrollbar). Shared by the Places index and detail pages so
 * the new vertical reads as the same product as Tours and Restaurants.
 */
export default function CardRail({ title, subtitle, viewAllLink, children, cardWidth = 295, className, headingVariant }: CardRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)

  const updateArrows = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft < maxScroll - 2)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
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

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    // Measure the rendered item so responsive rails (a wide Continue Planning
    // card on desktop, a standard card on mobile) keep a correct scroll step.
    const first = el.querySelector<HTMLElement>(':scope > *')
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
    const step = first ? first.getBoundingClientRect().width + gap : cardWidth + 16
    const currentIndex = Math.round(el.scrollLeft / step)
    const maxIndex = Math.ceil(el.scrollWidth / step) - 1
    const targetIndex = direction === 'left'
      ? Math.max(0, currentIndex - 3)
      : Math.min(currentIndex + 3, maxIndex)
    el.scrollTo({ left: targetIndex * step, behavior: 'smooth' })
  }

  return (
    <section className={className ? `card-rail ${className}` : 'card-rail'}>
      <SectionHeading
        title={title}
        subtitle={subtitle}
        viewAllLink={viewAllLink}
        viewAllChevron
        variant={headingVariant}
        onScrollLeft={() => scroll('left')}
        onScrollRight={() => scroll('right')}
        disableLeft={!canScrollLeft}
        disableRight={!canScrollRight}
      />
      <div className="card-rail__viewport">
        <div className="card-rail__track" ref={scrollRef} style={{ '--card-rail-width': `${cardWidth}px` } as CSSProperties}>
          {children}
        </div>
      </div>
    </section>
  )
}
