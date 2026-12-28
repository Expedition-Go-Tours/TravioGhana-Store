import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, Heart, Play, X } from 'lucide-react'
import OptimizedImage from '@/components/shared/OptimizedImage'
import StarRating from '@/components/StarRating'
import GalleryDialog from '@/pages/tour-detail/GalleryDialog'
import useMediaQuery from '@/hooks/useMediaQuery'
import { lockModalScroll, unlockModalScroll } from '@/lib/modalScrollLock'
import './PhotoGalleryModal.css'

export interface GalleryVideoItem {
  /** Poster/thumbnail shown in the grid; a dark tile is used when absent. */
  thumbnail?: string
  /** Opens the page's own video player (e.g. the tour VideoModal). */
  onPlay: () => void
}

export interface PhotoGalleryCta {
  label: string
  onClick: () => void
}

interface PhotoGalleryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Header meta: green rating + "(count)", TripAdvisor-style. */
  rating?: number | null
  reviewCount?: number | null
  /** Header save heart — rendered only when a toggle is wired. */
  isSaved?: boolean
  onToggleSave?: () => void
  /** Header CTA pill (e.g. "Check availability"). Closes the modal when fired. */
  cta?: PhotoGalleryCta
  /** The listing's own photos (operator/supplier uploads). */
  operatorPhotos: string[]
  /** Photos travellers attached to their reviews. */
  travellerPhotos?: string[]
  videos?: GalleryVideoItem[]
  fallbackImage?: string
}

type CategoryKey = 'all' | 'operator' | 'traveller' | 'videos'

interface Category {
  key: CategoryKey
  label: string
  photos: string[]
  videos: GalleryVideoItem[]
  thumbnail: string | null
}

function dedupePhotos(photos: string[]): string[] {
  const seen = new Set<string>()
  const rows: string[] = []
  for (const photo of photos) {
    const key = String(photo || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '')
    if (!key || seen.has(key)) continue
    seen.add(key)
    rows.push(photo)
  }
  return rows
}

/**
 * TripAdvisor-parity "View all photos" modal.
 *
 * The desktop layout is a titled sheet (rating, save heart, booking CTA) with a
 * category rail (All photos / Operator / Traveller / Videos) and a masonry
 * photo grid; on phones the header collapses to a "Back to {title}" link and
 * the rail becomes a horizontal thumbnail strip, exactly like the reference.
 *
 * Clicking a grid photo opens the shared GalleryDialog lightbox scoped to the
 * active category, so prev/next walks the same album the visitor was browsing.
 * Rendered through a portal on `document.body` like every other overlay in the
 * app (below the lightbox's z-index so the viewer stacks on top of it).
 */
export default function PhotoGalleryModal({
  open,
  onOpenChange,
  title,
  rating,
  reviewCount,
  isSaved = false,
  onToggleSave,
  cta,
  operatorPhotos,
  travellerPhotos,
  videos,
  fallbackImage,
}: PhotoGalleryModalProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 767px)')
  const reduceMotion = useReducedMotion()
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all')
  const [lightbox, setLightbox] = useState<{ photos: string[]; index: number } | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const categories = useMemo<Category[]>(() => {
    const operator = dedupePhotos(operatorPhotos)
    const traveller = dedupePhotos(travellerPhotos ?? [])
    const clips = videos ?? []
    const all = dedupePhotos([...operator, ...traveller])
    const rows: Category[] = [
      {
        key: 'all',
        label: t('gallery.catAll', { defaultValue: 'All photos' }),
        photos: all,
        videos: clips,
        thumbnail: all[0] ?? clips[0]?.thumbnail ?? null,
      },
      {
        key: 'operator',
        label: t('gallery.catOperator', { defaultValue: 'Operator' }),
        photos: operator,
        videos: [],
        thumbnail: operator[0] ?? null,
      },
      {
        key: 'traveller',
        label: t('gallery.catTraveller', { defaultValue: 'Traveller' }),
        photos: traveller,
        videos: [],
        thumbnail: traveller[0] ?? null,
      },
      {
        key: 'videos',
        label: t('gallery.catVideos', { defaultValue: 'Videos' }),
        photos: [],
        videos: clips,
        thumbnail: clips[0]?.thumbnail ?? null,
      },
    ]
    // Empty categories are hidden entirely (no video → no Videos tile).
    return rows.filter((row) => row.photos.length > 0 || row.videos.length > 0)
  }, [operatorPhotos, travellerPhotos, videos, t])

  const active = categories.find((row) => row.key === activeCategory) ?? categories[0]

  useEffect(() => {
    if (!open) return
    closeButtonRef.current?.focus()
  }, [open])

  // ESC closes the topmost layer only: while the lightbox is open it owns ESC.
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (lightbox !== null) return
      close()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, lightbox, close])

  useEffect(() => {
    if (!open) return
    // Lock the page the same way the other modals do: Lenis drives the
    // document scroll with its own wheel loop and index.css gives <html> its
    // own overflow, so hiding body alone lets trackpad swipes keep scrolling
    // the page instead of the modal's photo grid. Reference-counted so the
    // lightbox on top can share the lock.
    lockModalScroll()
    return () => unlockModalScroll()
  }, [open])

  // Horizontal trackpad swipe must stay inside the modal: without this the
  // browser treats it as a page/history swipe (back/forward) on macOS. The
  // lightbox above handles its own swipe to move between photos.
  useEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    if (!dialog) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.preventDefault()
    }
    dialog.addEventListener('wheel', onWheel, { passive: false })
    return () => dialog.removeEventListener('wheel', onWheel)
  }, [open])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return
    const focusables = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])')
    if (!focusables || focusables.length === 0) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const openLightbox = useCallback((photos: string[], index: number) => {
    if (photos.length === 0) return
    setLightbox({ photos, index: Math.max(0, Math.min(index, photos.length - 1)) })
  }, [])

  const handleCta = useCallback(() => {
    close()
    cta?.onClick()
  }, [close, cta])

  if (typeof document === 'undefined') return null
  if (!active) return null

  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="pgm-overlay"
            className="pgm-overlay"
            onClick={close}
            variants={{ open: { opacity: 1 }, closed: { opacity: 0 } }}
            initial="closed"
            animate="open"
            exit="closed"
            transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: 'easeOut' }}
          >
            <motion.div
              className="pgm"
              role="dialog"
              aria-modal="true"
              aria-label={t('gallery.modalLabel', { defaultValue: '{{title}} photos', title })}
              ref={dialogRef}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={handleKeyDown}
              variants={
                isMobile
                  ? {
                      open: { y: 0 },
                      closed: { y: '100%' },
                    }
                  : {
                      open: { opacity: 1, y: 0, scale: 1 },
                      closed: { opacity: 0, y: 16, scale: 0.98 },
                    }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : isMobile
                    ? { type: 'spring', stiffness: 320, damping: 34, mass: 0.9 }
                    : { duration: 0.2, ease: 'easeOut' }
              }
            >
          {/* Desktop header: title · rating · save · CTA · close */}
          <header className="pgm-header">
            <h2 className="pgm-title">{title}</h2>
            {rating != null && rating > 0 && (
              <span className="pgm-rating">
                <StarRating value={rating} size={15} />
                <strong>{rating.toFixed(1)}</strong>
                {reviewCount != null && reviewCount > 0 && (
                  <span className="pgm-rating-count">({reviewCount.toLocaleString()})</span>
                )}
              </span>
            )}
            {onToggleSave && (
              <button
                type="button"
                className={`pgm-heart${isSaved ? ' is-saved' : ''}`}
                onClick={onToggleSave}
                aria-pressed={isSaved}
                aria-label={
                  isSaved
                    ? t('common.removeFromWishlist', 'Remove from wishlist')
                    : t('common.addToWishlist', 'Add to wishlist')
                }
              >
                <Heart size={20} strokeWidth={2} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            )}
            {cta && (
              <button type="button" className="pgm-cta" onClick={handleCta}>
                {cta.label}
              </button>
            )}
            <button
              type="button"
              ref={closeButtonRef}
              onClick={close}
              className="pgm-close"
              aria-label={t('gallery.closeGallery')}
            >
              <X size={22} strokeWidth={2.25} aria-hidden="true" />
            </button>
          </header>

          {/* Mobile header: the underlined "Back to {title}" link of the reference. */}
          <button type="button" className="pgm-back" onClick={close}>
            <ChevronLeft size={22} strokeWidth={2.5} aria-hidden="true" />
            <span className="pgm-back-label">
              {t('gallery.backTo', { defaultValue: 'Back to {{title}}', title })}
            </span>
          </button>

          <div className="pgm-body">
            <nav className="pgm-cats" data-lenis-prevent aria-label={t('gallery.photoCategories', { defaultValue: 'Photo categories' })}>
              {categories.map((row) => (
                <button
                  key={row.key}
                  type="button"
                  className={`pgm-cat${row.key === active.key ? ' is-active' : ''}`}
                  onClick={() => setActiveCategory(row.key)}
                  aria-pressed={row.key === active.key}
                  data-testid={`pgm-cat-${row.key}`}
                >
                  <span className="pgm-cat-thumb">
                    {row.thumbnail ? (
                      <OptimizedImage
                        src={row.thumbnail}
                        alt=""
                        width={120}
                        height={120}
                        fit="fill"
                        gravity="auto"
                        sizes="120px"
                      />
                    ) : (
                      <span className="pgm-cat-thumb-empty" />
                    )}
                  </span>
                  <span className="pgm-cat-label">{row.label}</span>
                </button>
              ))}
            </nav>

            <div className="pgm-grid-wrap" data-lenis-prevent>
              <div className="pgm-grid" data-testid="pgm-grid">
                {active.photos.map((photo, index) => (
                  <button
                    key={photo}
                    type="button"
                    className="pgm-tile"
                    onClick={() => openLightbox(active.photos, index)}
                    aria-label={t('gallery.viewPhoto', { number: index + 1 })}
                    data-testid={`pgm-photo-${index}`}
                  >
                    <OptimizedImage
                      src={photo || fallbackImage}
                      alt={`${title} ${index + 1}`}
                      width={640}
                      crop="limit"
                      sizes="(max-width: 767px) 50vw, 33vw"
                      className="pgm-tile-img"
                      style={{ aspectRatio: 'auto 4 / 3' }}
                    />
                  </button>
                ))}
                {active.videos.map((video, index) => (
                  <button
                    key={`video-${index}`}
                    type="button"
                    className="pgm-tile pgm-tile--video"
                    onClick={video.onPlay}
                    aria-label={t('gallery.playVideo', { defaultValue: 'Play video' })}
                    data-testid={`pgm-video-${index}`}
                  >
                    {video.thumbnail ? (
                      <OptimizedImage
                        src={video.thumbnail}
                        alt=""
                        width={640}
                        crop="limit"
                        sizes="(max-width: 767px) 50vw, 33vw"
                        className="pgm-tile-img"
                        style={{ aspectRatio: 'auto 4 / 3' }}
                      />
                    ) : (
                      <span className="pgm-tile-img pgm-tile-img--empty" />
                    )}
                    <span className="pgm-play" aria-hidden="true">
                      <Play size={22} strokeWidth={2} fill="currentColor" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {lightbox && (
        <GalleryDialog
          // Remount per open so the viewer starts on the clicked photo.
          key={`pgm-lightbox-${lightbox.index}`}
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) setLightbox(null)
          }}
          images={lightbox.photos}
          initialIndex={lightbox.index}
          fallbackImage={fallbackImage}
        />
      )}
    </>,
    document.body,
  )
}
