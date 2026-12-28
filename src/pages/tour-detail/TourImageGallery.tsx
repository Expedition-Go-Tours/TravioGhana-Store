import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { Images, ArrowLeft, Heart, Share } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import GalleryDialog from './GalleryDialog'
import PhotoGalleryModal, { type GalleryVideoItem, type PhotoGalleryCta } from '@/components/gallery/PhotoGalleryModal'
import './TourImageGallery.css'
import OptimizedImage from '@/components/shared/OptimizedImage'
import { prefetchLightboxImages } from '@/lib/prefetchImages'

interface TourImageGalleryProps {
  images: string[]
  title: string
  fallbackImage?: string
  /** History-aware back handler. Rendered as an overlay on the hero. */
  onBack?: () => void
  /** Hide the overlay back button (e.g. once the sticky bar has taken over). */
  hideBack?: boolean
  /** Mobile only: the tour is in the wishlist. */
  isSaved?: boolean
  /** Mobile only: toggle the wishlist entry. */
  onToggleSave?: () => void
  /** Mobile only: share the page (navigator.share with a clipboard fallback). */
  onShare?: () => void
  /** Accessible label for the mobile photo carousel (defaults to Tour photos). */
  carouselLabel?: string
  /** Cap the idle lightbox prefetch (stays can expose 12 external images). */
  prefetchLimit?: number
  /** Intrinsic width of Vite-bundled `/assets/*` photos (Stays mock catalogue). */
  intrinsicWidth?: number
  /** Header meta for the "View all photos" modal (TripAdvisor-style). */
  rating?: number | null
  reviewCount?: number | null
  /** Photos travellers attached to their reviews, for the modal's Traveller category. */
  travellerPhotos?: string[]
  /** Video clips for the modal's Videos category (hidden when omitted). */
  videos?: GalleryVideoItem[]
  /** Header CTA pill inside the modal (e.g. "Check availability"). */
  cta?: PhotoGalleryCta
}

type Size = { w: number; h: number }

/**
 * The mosaic height follows the booking card, which settles in small steps
 * while the pricing state changes. Snapping the measured tile height to 40px
 * buckets keeps the Cloudinary transform URL stable across those steps
 * (e.g. 469–496px all crop at 480), so a few pixels of movement never
 * re-downloads every photo; `object-fit: cover` absorbs the difference.
 */
const TILE_HEIGHT_BUCKET = 40
function snapTileHeight(height: number): number {
  return Math.max(TILE_HEIGHT_BUCKET, Math.round(height / TILE_HEIGHT_BUCKET) * TILE_HEIGHT_BUCKET)
}

function sameSizeMap(a: Record<number, Size>, b: Record<number, Size>): boolean {
  const aKeys = Object.keys(a)
  return (
    aKeys.length === Object.keys(b).length &&
    Object.entries(b).every(([key, box]) => {
      const before = a[Number(key)]
      return before?.w === box.w && before?.h === box.h
    })
  )
}

interface Column {
  key: string
  grow: number
  shrink: number
  basis: string
  indexes: number[]
}

/**
 * Desktop mosaic geometry (mockup): the cover photo takes the large hero tile
 * on the left (~2/3 of the width) and a right column takes the remainder with
 * the next photos stacked as equal tiles. 4px gaps, 12px outer radius.
 */
const HERO_COLUMN = { grow: 0, shrink: 0, basis: '68%' }
const STACK_COLUMN = { grow: 1, shrink: 1, basis: '0%' }

/**
 * Same proportions at every count, degraded gracefully for short galleries:
 *   4+ → hero (cover) + right column with three stacked tiles (any extra
 *        photos stay in the lightbox, reachable via "View all N photos")
 *   3  → hero (cover) + right column with two stacked tiles
 *   2  → two half-width tiles
 *   1  → one full-width tile
 * The cover photo (index 0) always takes the hero tile.
 */
function buildColumns(count: number): Column[] {
  if (count <= 0) return []
  if (count === 1) return [{ key: 'single', grow: 1, shrink: 1, basis: '100%', indexes: [0] }]
  if (count === 2) {
    return [
      // Both halves share the row's free space so the 4px gap sits inside the
      // gallery width instead of overflowing and clipping the second tile.
      { key: 'half-0', grow: 1, shrink: 1, basis: '0%', indexes: [0] },
      { key: 'half-1', grow: 1, shrink: 1, basis: '0%', indexes: [1] },
    ]
  }
  if (count === 3) {
    return [
      { key: 'hero', ...HERO_COLUMN, indexes: [0] },
      { key: 'stack', ...STACK_COLUMN, indexes: [1, 2] },
    ]
  }
  return [
    { key: 'hero', ...HERO_COLUMN, indexes: [0] },
    { key: 'stack', ...STACK_COLUMN, indexes: [1, 2, 3] },
  ]
}

/**
 * Mobile Viator-style shelf: one primary photo + a right stack of two, then up
 * to two more full tiles, then a "View all" tile when more photos exist in the
 * lightbox. The first five photos are visible on the shelf; the rest stay in
 * the gallery dialog.
 */
export interface MobileShelf {
  primary: number | null
  stack: number[]
  full: number[]
  showSeeAll: boolean
}

export function buildMobileShelf(count: number): MobileShelf {
  if (count <= 0) return { primary: null, stack: [], full: [], showSeeAll: false }
  if (count === 1) return { primary: 0, stack: [], full: [], showSeeAll: false }
  if (count === 2) return { primary: 0, stack: [], full: [1], showSeeAll: false }

  const stack = [1, 2]
  const full: number[] = []
  if (count > 3) full.push(3)
  if (count > 4) full.push(4)
  return { primary: 0, stack, full, showSeeAll: count > 5 }
}

export default function TourImageGallery({
  images,
  title,
  fallbackImage,
  onBack,
  hideBack,
  isSaved = false,
  onToggleSave,
  onShare,
  carouselLabel,
  prefetchLimit,
  intrinsicWidth,
  rating,
  reviewCount,
  travellerPhotos,
  videos,
  cta,
}: TourImageGalleryProps) {
  const { t } = useTranslation()
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  // "View all photos" opens the TripAdvisor-style album modal first; tapping a
  // photo there opens the lightbox above it.
  const [showAllOpen, setShowAllOpen] = useState(false)
  // Measured tile boxes: the CDN crops every tile to the exact box it renders
  // in, so the browser never has to crop (or upscale) anything.
  const [tileSizes, setTileSizes] = useState<Record<number, Size>>({})
  const [mobileTileSizes, setMobileTileSizes] = useState<Record<number, Size>>({})

  const rootRef = useRef<HTMLDivElement>(null)
  const tileRefs = useRef<Record<number, HTMLElement | null>>({})
  const mobileTileRefs = useRef<Record<number, HTMLElement | null>>({})
  const scrollerRef = useRef<HTMLDivElement>(null)

  const columns = useMemo(() => buildColumns(images.length), [images.length])
  const desktopIndexes = useMemo(() => columns.flatMap((c) => c.indexes), [columns])
  const mobileShelf = useMemo(() => buildMobileShelf(images.length), [images.length])

  // The album modal shows operator + traveller photos (and video tiles), so
  // "View all" is worth showing whenever anything beyond the shelf exists.
  const totalPhotos = useMemo(
    () => new Set([...images, ...(travellerPhotos ?? [])]).size,
    [images, travellerPhotos],
  )
  const hasAlbumContent = totalPhotos > 1 || (videos?.length ?? 0) > 0
  // On phones the shelf shows at most five operator photos, so anything the
  // shelf cannot reach (more photos, traveller photos, videos) earns See All.
  const showMobileSeeAll = hasAlbumContent

  const measure = useCallback(() => {
    const next: Record<number, Size> = {}
    for (const index of desktopIndexes) {
      const el = tileRefs.current[index]
      if (!el) continue
      const rect = el.getBoundingClientRect()
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      if (w > 0 && h > 0) next[index] = { w, h: snapTileHeight(h) }
    }
    setTileSizes((prev) => (sameSizeMap(prev, next) ? prev : next))

    // Mobile tiles differ in size per page (a hero, a half tile, a tall tile),
    // so each one is measured rather than reusing a single slide box.
    const nextMobile: Record<number, Size> = {}
    for (const [key, el] of Object.entries(mobileTileRefs.current)) {
      if (!el) continue
      const rect = el.getBoundingClientRect()
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      if (w > 0 && h > 0) nextMobile[Number(key)] = { w, h }
    }
    setMobileTileSizes((prev) => (sameSizeMap(prev, nextMobile) ? prev : nextMobile))
  }, [desktopIndexes])

  useEffect(() => {
    const target = rootRef.current
    if (!target) return
    if (typeof ResizeObserver === 'undefined') {
      // Very old browsers have no ResizeObserver: measure once after paint.
      const timer = window.setTimeout(() => measure(), 0)
      return () => window.clearTimeout(timer)
    }
    // ResizeObserver delivers an initial observation as soon as observation
    // starts, so the first measurement arrives through the callback instead of
    // as a synchronous setState inside the effect body.
    const observer = new ResizeObserver(() => measure())
    observer.observe(target)
    return () => observer.disconnect()
  }, [measure])

  // Warm the viewer's photos while the page is idle: the first "next" click in
  // "View all photos" then paints from cache instead of waiting on Cloudinary.
  // Stays can pass a cap so a 12-image property does not warm every photo.
  useEffect(() => {
    const sources = prefetchLimit && prefetchLimit > 0
      ? images.slice(0, prefetchLimit)
      : images
    return prefetchLightboxImages(sources.map((image) => image || fallbackImage))
  }, [images, fallbackImage, prefetchLimit])

  // Snap the strip back only when the photo set changes. The page index is
  // reset above, during render.
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    // jsdom has no layout engine and no scrollTo; fall back to the property.
    if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ left: 0 })
    else scroller.scrollLeft = 0
  }, [images.length])

  const openLightbox = useCallback((index: number) => {
    if (images.length === 0) return
    setLightboxIndex(Math.max(0, Math.min(index, images.length - 1)))
  }, [images.length])

  const handleImageError = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.dataset.exhausted) return
    if (fallbackImage && e.currentTarget.src !== fallbackImage) {
      e.currentTarget.src = fallbackImage
      e.currentTarget.dataset.exhausted = 'true'
    }
  }, [fallbackImage])

  const renderMobileTile = (imageIndex: number, className = '') => {
    const box = mobileTileSizes[imageIndex]
    return (
      <button
        key={imageIndex}
        type="button"
        ref={(el) => { mobileTileRefs.current[imageIndex] = el }}
        className={`tour-gallery-mobile-tile ${className}`.trim()}
        onClick={() => openLightbox(imageIndex)}
        aria-label={t('gallery.viewPhoto', { number: imageIndex + 1 })}
        data-testid={`tour-gallery-mobile-tile-${imageIndex}`}
      >
        {box && (
          <OptimizedImage
            src={images[imageIndex] || fallbackImage}
            alt={`${title} ${imageIndex + 1}`}
            onError={handleImageError}
            width={box.w}
            height={box.h}
            fit="fill"
            gravity="auto"
            intrinsicWidth={intrinsicWidth}
            sizes="100vw"
            className="tour-gallery-mobile-image"
            priority={imageIndex === 0}
          />
        )}
      </button>
    )
  }

  return (
    <>
      <div className="tour-image-gallery" ref={rootRef}>
        {/* Desktop / tablet mosaic — GetYourGuide ≥768px */}
        {columns.length > 0 && (
          <div className="tour-gallery-mosaic" data-testid="tour-gallery-mosaic">
            {columns.map((column) => (
              <div
                key={column.key}
                className="tour-gallery-mosaic-column"
                style={{
                  flexGrow: column.grow,
                  flexShrink: column.shrink,
                  flexBasis: column.basis,
                }}
              >
                {column.indexes.map((imageIndex) => {
                  const box = tileSizes[imageIndex]
                  return (
                    <button
                      key={imageIndex}
                      type="button"
                      ref={(el) => { tileRefs.current[imageIndex] = el }}
                      className="tour-gallery-tile"
                      onClick={() => openLightbox(imageIndex)}
                      aria-label={t('gallery.showImage', { number: imageIndex + 1 })}
                      data-testid={`tour-gallery-tile-${imageIndex}`}
                    >
                      {box && (
                        <OptimizedImage
                          src={images[imageIndex] || fallbackImage}
                          alt={`${title} ${imageIndex + 1}`}
                          onError={handleImageError}
                          width={box.w}
                          height={box.h}
                          fit="fill"
                          gravity="auto"
                          intrinsicWidth={intrinsicWidth}
                          sizes={`${box.w}px`}
                          className="tour-gallery-tile-image"
                          priority={imageIndex === 0}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        )}

        {/* Mobile (<768px) — Viator-style horizontal shelf with a taller frame.
            The first five photos live on the shelf; the rest open in the dialog. */}
        <div
          className={`tour-gallery-mobile${mobileShelf.stack.length === 0 && mobileShelf.full.length === 0 && !mobileShelf.showSeeAll ? ' tour-gallery-mobile--single' : ''}`}
          data-testid="tour-gallery-mobile"
        >
          <div
            ref={scrollerRef}
            className="tour-gallery-mobile-scroller"
            role="region"
            tabIndex={0}
            aria-label={carouselLabel || t('gallery.carouselLabel', { defaultValue: 'Tour photos' })}
          >
            {mobileShelf.primary !== null && renderMobileTile(
              mobileShelf.primary,
              `tour-gallery-mobile-primary${mobileShelf.stack.length === 0 && mobileShelf.full.length === 0 && !mobileShelf.showSeeAll ? ' tour-gallery-mobile-primary--solo' : ''}`,
            )}

            {mobileShelf.stack.length > 0 && (
              <div className="tour-gallery-mobile-stack" data-testid="tour-gallery-mobile-stack">
                {mobileShelf.stack.map((imageIndex) => renderMobileTile(imageIndex, 'tour-gallery-mobile-stack-tile'))}
              </div>
            )}

            {mobileShelf.full.map((imageIndex, index) => {
              const isLast = !mobileShelf.showSeeAll && index === mobileShelf.full.length - 1
              return renderMobileTile(imageIndex, `tour-gallery-mobile-full${isLast ? ' tour-gallery-mobile-full--last' : ''}`)
            })}

            {showMobileSeeAll && (
              <button
                type="button"
                className="tour-gallery-mobile-see-all"
                data-testid="tour-gallery-mobile-see-all"
                onClick={() => setShowAllOpen(true)}
              >
                <Images size={24} strokeWidth={2} aria-hidden="true" />
                <span className="tour-gallery-view-all-text">
                  {t('gallery.viewAllImages', {
                    count: totalPhotos,
                    defaultValue: 'View all {{count}} images',
                  })}
                </span>
                <span className="tour-gallery-view-all-pill">
                  {t('gallery.openGallery', 'Open gallery')}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile-only save + share, pinned over the strip like the reference.
            Desktop keeps its own wishlist/share affordances elsewhere. */}
        {(onToggleSave || onShare) && (
          <div className="tour-gallery-mobile-actions">
            {onToggleSave && (
              <button
                type="button"
                className={`tour-gallery-round${isSaved ? ' is-saved' : ''}`}
                onClick={onToggleSave}
                aria-label={
                  isSaved
                    ? t('common.removeFromWishlist', 'Remove from wishlist')
                    : t('common.addToWishlist', 'Add to wishlist')
                }
                aria-pressed={isSaved}
              >
                <Heart size={20} strokeWidth={2} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            )}
            {onShare && (
              <button
                type="button"
                className="tour-gallery-round"
                onClick={onShare}
                aria-label={t('common.share', 'Share')}
              >
                <Share size={19} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* The page's primary back affordance: a bare left arrow on a round
            white button, top-left of the gallery. Once the sticky title/tabs
            slide in, `hideBack` retires it so two backs never show at once. */}
        {onBack && !hideBack && (
          <button
            type="button"
            className="tour-gallery-back"
            onClick={onBack}
            aria-label={t('common.goBack', 'Go back')}
          >
            <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}

        {/* "View all photos" — desktop only. On phones the last page owns it.
            A single photo has nothing more to reveal, so the pill is omitted. */}
        {hasAlbumContent && (
          <button
            type="button"
            className="tour-gallery-show-all"
            data-testid="tour-gallery-show-all"
            onClick={() => setShowAllOpen(true)}
            aria-label={t('gallery.viewAllPhotos', {
              count: totalPhotos,
              defaultValue: `View all ${totalPhotos} photos`,
            })}
          >
            <Images size={18} strokeWidth={2} aria-hidden="true" />
            <span className="tour-gallery-show-all-desktop">
              {t('gallery.viewAllPhotos', {
                count: totalPhotos,
                defaultValue: `View all ${totalPhotos} photos`,
              })}
            </span>
            <span className="tour-gallery-show-all-mobile">
              {t('gallery.viewAll', { defaultValue: 'View all' })}
            </span>
          </button>
        )}
      </div>

      {lightboxIndex !== null && (
        <GalleryDialog
          // Remount per open so the dialog always starts on the clicked photo.
          key={`tour-gallery-lightbox-${lightboxIndex}`}
          open
          onOpenChange={(isOpen) => { if (!isOpen) setLightboxIndex(null) }}
          images={images}
          initialIndex={lightboxIndex}
          fallbackImage={fallbackImage}
          onImageError={handleImageError}
        />
      )}

      {/* Kept mounted (open prop drives AnimatePresence) so the bottom-sheet
          exit animation can play when the modal closes. */}
      <PhotoGalleryModal
        open={showAllOpen}
        onOpenChange={(isOpen) => { if (!isOpen) setShowAllOpen(false) }}
        title={title}
        rating={rating}
        reviewCount={reviewCount}
        isSaved={isSaved}
        onToggleSave={onToggleSave}
        cta={cta}
        operatorPhotos={images}
        travellerPhotos={travellerPhotos}
        videos={videos}
        fallbackImage={fallbackImage}
      />
    </>
  )
}
