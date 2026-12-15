import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { transformImage } from '@/lib/image'
import './MoodSection.css'

const CARD_WIDTH = 295
const GAP = 16

export interface MoodCarouselItem {
  key: string
  label: string
  image: string | null
  count: number
  href: string
}

/**
 * One mood card. With an `href` it is a real anchor (crawlers can follow the
 * category link); without one it stays a button for same-page behaviour.
 */
function MoodCard({
  item,
  index,
  onSelect,
  countLabel,
  fallbackImage,
}: {
  item: MoodCarouselItem
  index: number
  onSelect: (item: MoodCarouselItem, index: number) => void
  countLabel: (count: number, item: MoodCarouselItem) => string
  fallbackImage: (label: string) => string
}) {
  const content = (
    <>
      <img
        src={
          transformImage(item.image || fallbackImage(item.label), {
            width: 400,
            quality: 'auto:good',
            format: 'auto',
          }) ?? item.image ?? fallbackImage(item.label)
        }
        alt={item.label}
        loading={index < 4 ? 'eager' : 'lazy'}
        fetchPriority={index === 0 ? 'high' : undefined}
        decoding="async"
        width={400}
        height={300}
        className="mood-card-img"
        onError={(e) => {
          const fallback = fallbackImage(item.label)
          if (e.currentTarget.src !== fallback) {
            e.currentTarget.src = fallback
          }
        }}
      />
      <div className="mood-badges">
        <span className="mood-tag">{item.label}</span>
        <span className="mood-count">{countLabel(item.count, item)}</span>
      </div>
      <div className="mood-gradient" />
      <div className="mood-footer">
        <h3 className="mood-card-title">{item.label}</h3>
        <div className="mood-arrow-btn">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </div>
      </div>
    </>
  )

  return item.href ? (
    <Link className="mood-card" to={item.href} onClick={() => onSelect(item, index)}>
      {content}
    </Link>
  ) : (
    <button className="mood-card" onClick={() => onSelect(item, index)}>
      {content}
    </button>
  )
}

/**
 * Shared horizontal card rail used by tours and restaurants.
 * The caller supplies the items and the count wording; this component owns
 * scrolling, arrows, image fallback and the card markup.
 */
export default function MoodCarousel({
  title,
  items,
  isLoading,
  countLabel,
  fallbackImage,
  onSelect,
  onViewAllClick,
  embedded = false,
}: {
  title: string
  items: MoodCarouselItem[] | null
  isLoading?: boolean
  countLabel: (count: number, item: MoodCarouselItem) => string
  fallbackImage: (label: string) => string
  onSelect: (item: MoodCarouselItem, index: number) => void
  /** Optional header action that opens the complete facet sidebar. */
  onViewAllClick?: () => void
  /** Inside an existing page column: drop the outer gutters and centred cap. */
  embedded?: boolean
}) {
  const { t } = useTranslation()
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

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    const first = el.querySelector<HTMLElement>('.mood-card-wrap')
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || GAP
    const cardStep = (first?.getBoundingClientRect().width ?? CARD_WIDTH) + gap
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
    return () => el.removeEventListener('scroll', onScroll)
  }, [updateArrows])

  if (!items && !isLoading) return null

  return (
    <section className={`mood-section${embedded ? ' mood-section--embedded' : ''}`}>
      <div className="mood-container">
        <div className="mood-viewport">
          <div className="mood-header">
            <h2 className="mood-title">{title}</h2>
            <div className="mood-actions">
              {onViewAllClick && items && items.length > 0 && (
                <button
                  type="button"
                  className="mood-view-all"
                  onClick={onViewAllClick}
                  aria-haspopup="dialog"
                >
                  {t('sections.viewAll')}
                </button>
              )}
              <div className="mood-arrows">
                <button
                  className={`mood-arrow${!canScrollLeft ? ' muted' : ''}`}
                  onClick={() => scroll('left')}
                  aria-label={t('common.scrollLeft')}
                  disabled={!canScrollLeft}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
                <button
                  className={`mood-arrow${!canScrollRight ? ' muted' : ''}`}
                  onClick={() => scroll('right')}
                  aria-label={t('common.scrollRight')}
                  disabled={!canScrollRight}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <div className="mood-clip">
            <div className="mood-carousel" ref={scrollRef}>
              {isLoading && !items
                ? Array.from({ length: 8 }).map((_, i) => (
                    <div key={`skeleton-${i}`} className="mood-card-wrap">
                      <div className="mood-skeleton" role="status" aria-label="Loading">
                        <span className="mood-skeleton-title" />
                      </div>
                    </div>
                  ))
                : items?.map((item, i) => (
                    <div key={`${item.key}-${i}`} className="mood-card-wrap">
                      <MoodCard
                        item={item}
                        index={i}
                        onSelect={onSelect}
                        countLabel={countLabel}
                        fallbackImage={fallbackImage}
                      />
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
