import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import * as Slider from '@radix-ui/react-slider'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react'
import { getLenis } from '../../lib/LenisProvider'
import './catalogue.css'

/**
 * The shared catalogue kit: the chrome every view-all page (places,
 * restaurants, tours) renders around its cards. Extracted from the places
 * catalogue so the three pages cannot drift apart — pill filters, chip rows,
 * the results grid, numbered pagination, empty/error states and the mobile
 * filter drawer live here once. Pages supply their own data, options and
 * cards; everything around the cards is this kit.
 */

/* ── Pagination tokens ───────────────────────────────────────────────── */

export type PageToken = number | 'ellipsis-start' | 'ellipsis-end'

/** 1 2 3 4 5 6 7 for short lists; windowed with ellipses for long ones. */
export function paginationTokens(current: number, total: number): PageToken[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const tokens: PageToken[] = [1]
  let start = Math.max(2, current - 1)
  let end = Math.min(total - 1, current + 1)
  if (current <= 3) end = Math.min(total - 1, 4)
  if (current >= total - 2) start = Math.max(2, total - 3)
  if (start > 2) tokens.push('ellipsis-start')
  for (let page = start; page <= end; page += 1) tokens.push(page)
  if (end < total - 1) tokens.push('ellipsis-end')
  tokens.push(total)
  return tokens
}

/* ── Search ──────────────────────────────────────────────────────────── */

/** Results search with a 400ms debounce; Enter still commits immediately. */
export function CatalogueSearch({
  value,
  onCommit,
  placeholder,
  label,
}: {
  value: string
  onCommit: (next: string) => void
  placeholder: string
  label: string
}) {
  const [draft, setDraft] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  const commitRef = useRef(onCommit)

  // Derived-state reset: the URL is the source of truth, so when it changes
  // outside the field (clear-all, back button) the draft follows it.
  if (value !== lastValue) {
    setLastValue(value)
    setDraft(value)
  }

  useEffect(() => {
    commitRef.current = onCommit
  }, [onCommit])

  useEffect(() => {
    if (draft === lastValue) return
    const timer = window.setTimeout(() => {
      commitRef.current(draft.trim())
    }, 400)
    return () => window.clearTimeout(timer)
  }, [draft, lastValue])

  const commitNow = (next: string) => {
    setLastValue(next)
    commitRef.current(next.trim())
  }

  return (
    <form
      className="cat-search"
      role="search"
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        commitNow(draft)
      }}
    >
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
      {draft && (
        <button
          type="button"
          className="cat-search-clear"
          aria-label="Clear search"
          onClick={() => {
            setDraft('')
            commitNow('')
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
      <button type="submit" className="cat-search-submit">Search</button>
    </form>
  )
}

/* ── Filter pills ────────────────────────────────────────────────────── */

/**
 * One filter group. Buttons with aria-pressed keep every option visible and
 * touch-friendly — no native selects or hidden off-canvas controls.
 */
export function FilterGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="cat-group">
      <legend>{legend}</legend>
      <div className="cat-options">{children}</div>
    </fieldset>
  )
}

export function FilterPill({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean
  onClick: () => void
  count?: number
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`cat-pill${active ? ' active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
      {count != null && (
        <span className="cat-pill__count" aria-hidden="true">{count}</span>
      )}
    </button>
  )
}

/* ── Chip rows (collections, sort) ───────────────────────────────────── */

/** One horizontally scrollable row of chips. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cat-chips" role="group" aria-label={label}>
      {children}
    </div>
  )
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`cat-chip${active ? ' active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/* ── Price range ─────────────────────────────────────────────────────── */

export interface PriceRangeValue {
  min: number
  max: number
}

/**
 * Dual-handle price slider, built on Radix Slider so keyboard stepping,
 * focus order and thumb ARIA are handled properly. The number fields sit
 * beside it because a slider is for coarse exploration; exact prices need
 * an input (the same pattern Shopify and Airbnb use for price filters).
 */
export function PriceRangeSlider({
  min,
  max,
  value,
  onChange,
  format = (amount: number) => `$${amount.toLocaleString()}`,
  label = 'Price range',
  count,
}: {
  min: number
  max: number
  value: PriceRangeValue
  onChange: (next: PriceRangeValue) => void
  format?: (amount: number) => string
  label?: string
  /** Live result count for the current range. */
  count?: number
}) {
  const step = Math.max(1, Math.round((max - min) / 50))
  const clamp = (amount: number) => Math.min(max, Math.max(min, amount))
  const setMin = (amount: number) =>
    onChange({ min: Math.min(clamp(amount), value.max), max: value.max })
  const setMax = (amount: number) =>
    onChange({ min: value.min, max: Math.max(clamp(amount), value.min) })

  return (
    <div className="cat-range" aria-label={label}>
      <div className="cat-range__values">
        <span>{format(value.min)}</span>
        {count != null && <span className="cat-range__count">{count} tours</span>}
        <span>{format(value.max)}</span>
      </div>

      <Slider.Root
        className="cat-range__slider"
        min={min}
        max={max}
        step={step}
        value={[value.min, value.max]}
        minStepsBetweenThumbs={1}
        onValueChange={([nextMin, nextMax]) => onChange({ min: nextMin, max: nextMax })}
      >
        <Slider.Track className="cat-range__track">
          <Slider.Range className="cat-range__fill" />
        </Slider.Track>
        <Slider.Thumb className="cat-range__thumb" aria-label="Minimum price" />
        <Slider.Thumb className="cat-range__thumb" aria-label="Maximum price" />
      </Slider.Root>

      <div className="cat-range__fields">
        <label className="cat-range__field">
          <span>From</span>
          <input
            type="number"
            min={min}
            max={value.max}
            step={step}
            value={value.min}
            aria-label="Minimum price amount"
            onChange={(event) => setMin(Number(event.target.value))}
          />
        </label>
        <label className="cat-range__field">
          <span>To</span>
          <input
            type="number"
            min={value.min}
            max={max}
            step={step}
            value={value.max}
            aria-label="Maximum price amount"
            onChange={(event) => setMax(Number(event.target.value))}
          />
        </label>
      </div>
    </div>
  )
}

/* ── Active filters + mobile toggle ──────────────────────────────────── */

export interface ActiveChip {
  key: string
  label: string
  remove: () => void
}

export function ActiveFilterChips({
  chips,
  onClear,
  clearLabel = 'Clear filters',
}: {
  chips: ActiveChip[]
  onClear: () => void
  clearLabel?: string
}) {
  if (chips.length === 0) return null
  return (
    <div className="cat-active" aria-label="Active filters">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.remove}
          aria-label={`Remove ${chip.label} filter`}
        >
          {chip.label}
          <X size={13} aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="cat-active__clear" onClick={onClear}>
        {clearLabel}
      </button>
    </div>
  )
}

export function FiltersToggle({
  onClick,
  count = 0,
  label = 'Filters',
  open = false,
}: {
  onClick: () => void
  count?: number
  label?: string
  open?: boolean
}) {
  return (
    <button
      type="button"
      className="cat-filters-toggle"
      aria-expanded={open}
      aria-controls="cat-mobile-filters"
      onClick={onClick}
    >
      <SlidersHorizontal size={16} aria-hidden="true" />
      {label}
      {count > 0 && <span className="cat-filters-toggle__count">{count}</span>}
    </button>
  )
}

/* ── Pagination ──────────────────────────────────────────────────────── */

export function CataloguePagination({
  page,
  pages,
  onPage,
  label,
  prevLabel = 'Previous',
  nextLabel = 'Next',
}: {
  page: number
  pages: number
  onPage: (next: number) => void
  label: string
  prevLabel?: string
  nextLabel?: string
}) {
  if (pages <= 1) return null
  return (
    <nav className="cat-pagination" aria-label={label}>
      <button
        type="button"
        className="cat-pagination__arrow"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft size={15} aria-hidden="true" />
        {prevLabel}
      </button>
      <div className="cat-pagination__pages">
        {paginationTokens(page, pages).map((token, index) =>
          typeof token === 'number' ? (
            <button
              key={token}
              type="button"
              className={`cat-pagination__page${token === page ? ' active' : ''}`}
              aria-current={token === page ? 'page' : undefined}
              aria-label={`Page ${token}`}
              onClick={() => onPage(token)}
            >
              {token}
            </button>
          ) : (
            <span key={`${token}-${index}`} className="cat-pagination__ellipsis" aria-hidden="true">
              …
            </span>
          ),
        )}
      </div>
      <button
        type="button"
        className="cat-pagination__arrow"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        {nextLabel}
        <ChevronRight size={15} aria-hidden="true" />
      </button>
      <span className="cat-pagination__status">
        Page {page} of {pages}
      </span>
    </nav>
  )
}

/* ── Mobile filter drawer ────────────────────────────────────────────── */

/**
 * The mobile filter drawer: portal, slide-in, Escape to close, page scroll
 * locked while open, focus restored to the opener on close. The panel body is
 * the same filter groups the desktop rail renders.
 */
export function CatalogueDrawer({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const root = document.documentElement
    const body = document.body
    const lenis = getLenis()
    const prevRootOverflow = root.style.overflow
    const prevBodyOverflow = body.style.overflow
    const prevPaddingRight = body.style.paddingRight
    const scrollbarWidth = window.innerWidth - root.clientWidth
    lenis?.stop()
    root.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKey)
      lenis?.start()
      root.style.overflow = prevRootOverflow
      body.style.overflow = prevBodyOverflow
      body.style.paddingRight = prevPaddingRight
      previousFocusRef.current?.focus?.()
    }
  }, [open, onClose])

  if (typeof document === 'undefined') return null
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="cat-drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={onClose}
          />
          <motion.aside
            id="cat-mobile-filters"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="cat-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="cat-drawer__head">
              <h2>{title}</h2>
              <button
                ref={closeRef}
                type="button"
                className="cat-drawer__close"
                aria-label="Close filters"
                onClick={onClose}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="cat-drawer__body" data-lenis-prevent>
              {children}
            </div>
            {footer && <div className="cat-drawer__foot">{footer}</div>}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ── States ──────────────────────────────────────────────────────────── */

export function CatalogueEmpty({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="cat-empty">
      {icon}
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  )
}

export function CatalogueError({
  title,
  body,
  onRetry,
}: {
  title: string
  body: string
  onRetry: () => void
}) {
  return (
    <div className="cat-error" role="alert">
      <h3>{title}</h3>
      <p>{body}</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

/* ── Skeleton ────────────────────────────────────────────────────────── */

/** Card-shaped placeholders in the results grid, so nothing jumps on load. */
export function CatalogueSkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="cat-skeleton-grid cat-grid" aria-hidden="true" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="cat-skeleton-card" key={index}>
          <div className="cat-skeleton-card__media" />
          <div className="cat-skeleton-card__body">
            <span className="cat-skeleton-line cat-skeleton-line--title" />
            <span className="cat-skeleton-line cat-skeleton-line--title cat-skeleton-line--short" />
            <span className="cat-skeleton-line" />
          </div>
        </div>
      ))}
    </div>
  )
}
