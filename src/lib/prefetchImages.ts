import { LIGHTBOX_IMAGE, lightboxImageUrls } from './image'

const MAX_IDLE_PREFETCH = 3

/**
 * Warm the first few photo-viewer images on desktop after idle, so the first
 * "next" click in "View all photos" paints from cache instead of starting a
 * fresh Cloudinary request.
 *
 * It must stay a small sample: the old implementation created an Image object
 * for EVERY gallery photo at 1200/2400w — on a 18-photo restaurant that meant
 * quietly downloading the whole gallery at full-screen size on mobile. We now
 * skip mobile (where the lightbox is rarely opened and data matters most),
 * skip data-saver/slow networks, skip bundled assets (their viewer uses Vercel
 * Image Optimization, not the raw 1400px file), and cap the sample at 3 photos
 * starting from the second photo (the first is already the gallery hero).
 *
 * @returns a cleanup function that cancels a still-pending prefetch.
 */
export function prefetchLightboxImages(sources: (string | null | undefined)[]): () => void {
  if (typeof window === 'undefined' || sources.length <= 1) return () => {}

  // Mobile/narrow screens: keep the page data-light; the viewer loads on demand.
  if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 768px)').matches) {
    return () => {}
  }

  // Respect data-saver and slow connections: the viewer still loads on demand.
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string }
    }
  ).connection
  if (connection?.saveData) return () => {}
  if (connection?.effectiveType && /^(slow-2g|2g)$/i.test(connection.effectiveType)) {
    return () => {}
  }

  const urls = sources
    .filter((src): src is string => typeof src === 'string' && !src.startsWith('/assets/'))
    .slice(1, 1 + MAX_IDLE_PREFETCH)
    .map(lightboxImageUrls)
    .filter((u): u is { src: string; srcSet: string } => u !== null)
  if (urls.length === 0) return () => {}

  const warm = () => {
    for (const { src, srcSet } of urls) {
      const img = new Image()
      img.decoding = 'async'
      img.sizes = LIGHTBOX_IMAGE.sizes
      img.srcset = srcSet
      img.src = src
    }
  }

  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(warm, { timeout: 2000 })
    return () => window.cancelIdleCallback(handle)
  }

  const timer = window.setTimeout(warm, 1000)
  return () => window.clearTimeout(timer)
}
