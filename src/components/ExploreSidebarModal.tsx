import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Search, X } from 'lucide-react'
import OptimizedImage from '@/components/shared/OptimizedImage'
import { getLenis } from '../lib/LenisProvider'
import './ExploreSidebarModal.css'

export interface ExploreSidebarItem {
  key: string
  label: string
  /** Short fact line under the title, e.g. "Accra · 634 restaurants". */
  meta: string
  /** Optional secondary line, e.g. the region's top places. */
  detail?: string
  image: string | null
  href: string
  /** Extra searchable terms beyond label, meta and detail. */
  searchText?: string
}

interface ExploreSidebarModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  subtitle: string
  searchPlaceholder: string
  allLabel: string
  resultSingular: string
  resultPlural: string
  emptyText: string
  items: ExploreSidebarItem[]
  fallbackImage?: (label: string) => string | null | undefined
}

/**
 * Shared right-side explorer drawer for the region/cuisine "View All" actions
 * in restaurants and places. Mirrors the tours DestinationsModal: portal to
 * body, locked page scroll, search and a two-column tile grid, with
 * Escape/backdrop close and focus restoration.
 */
export default function ExploreSidebarModal({
  isOpen,
  onClose,
  title,
  subtitle,
  searchPlaceholder,
  allLabel,
  resultSingular,
  resultPlural,
  emptyText,
  items,
  fallbackImage,
}: ExploreSidebarModalProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  // Lock the page while the drawer is open. Both html and body must be locked:
  // index.css gives the root its own overflow, so hiding body alone leaves the
  // document scrollable. Lenis also needs stopping — it drives the page with
  // its own wheel/touch loop and would keep scrolling the page underneath.
  useEffect(() => {
    if (!isOpen) return

    const root = document.documentElement
    const body = document.body
    const lenis = getLenis()
    const prevRootOverflow = root.style.overflow
    const prevBodyOverflow = body.style.overflow
    const prevBodyPaddingRight = body.style.paddingRight
    const scrollbarWidth = window.innerWidth - root.clientWidth

    lenis?.stop()
    root.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`

    return () => {
      lenis?.start()
      root.style.overflow = prevRootOverflow
      body.style.overflow = prevBodyOverflow
      body.style.paddingRight = prevBodyPaddingRight
    }
  }, [isOpen])

  // Escape to close
  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  // Move focus into the drawer, and return it to the trigger when closed.
  useEffect(() => {
    if (!isOpen) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0)
    return () => {
      window.clearTimeout(focusTimer)
      previousFocusRef.current?.focus?.()
    }
  }, [isOpen])

  // Reset the search field when opening.
  useEffect(() => {
    if (!isOpen) return
    const resetTimer = window.setTimeout(() => setSearchQuery(''), 0)
    return () => window.clearTimeout(resetTimer)
  }, [isOpen])

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return items
    return items.filter((item) => {
      const haystack = [item.label, item.meta, item.detail, item.searchText]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [items, searchQuery])

  const handleSelect = useCallback(
    (item: ExploreSidebarItem) => {
      onClose()
      navigate(item.href)
    },
    [navigate, onClose],
  )

  const content = (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="explore-sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="explore-sidebar-title"
            className="explore-sidebar-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="explore-sidebar-header">
              <div>
                <h2 id="explore-sidebar-title" className="explore-sidebar-title">{title}</h2>
                <p className="explore-sidebar-subtitle">{subtitle}</p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                className="explore-sidebar-close"
                aria-label={t('common.close')}
              >
                <X size={24} />
              </button>
            </div>

            <div className="explore-sidebar-search-wrap">
              <div className="explore-sidebar-search">
                <Search size={16} className="explore-sidebar-search-icon" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="explore-sidebar-search-input"
                />
              </div>
            </div>

            <div className="explore-sidebar-content" data-lenis-prevent>
              <div className="explore-sidebar-section">
                <h3 className="explore-sidebar-section-title">
                  {searchQuery.trim()
                    ? `${filtered.length} ${filtered.length === 1 ? resultSingular : resultPlural}`
                    : allLabel}
                </h3>
                {filtered.length > 0 ? (
                  <div className="explore-sidebar-grid">
                    {filtered.map((item, index) => {
                      const image = item.image || fallbackImage?.(item.label) || null
                      return (
                        <motion.button
                          key={item.key}
                          type="button"
                          className="explore-sidebar-card"
                          onClick={() => handleSelect(item)}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.25, delay: index * 0.04, ease: 'easeOut' }}
                        >
                          <span className="explore-sidebar-card-media">
                            <OptimizedImage
                              src={image}
                              alt={item.label}
                              width={300}
                              sizes="(max-width: 640px) 50vw, 300px"
                            />
                            <span className="explore-sidebar-card-gradient" />
                            <span className="explore-sidebar-card-info">
                              <span className="explore-sidebar-card-title">{item.label}</span>
                              <span className="explore-sidebar-card-meta">{item.meta}</span>
                              {item.detail && (
                                <span className="explore-sidebar-card-detail">{item.detail}</span>
                              )}
                            </span>
                          </span>
                        </motion.button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="explore-sidebar-empty" role="status">
                    {emptyText}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )

  if (typeof document === 'undefined') return null
  return createPortal(content, document.body)
}
