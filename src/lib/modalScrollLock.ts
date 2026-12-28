import { getLenis } from './LenisProvider'

/**
 * Shared scroll lock for stacked modals / lightboxes.
 *
 * Locking only `body` is not enough on this site: index.css gives <html> its
 * own overflow, and Lenis drives the document scroll with its own wheel loop,
 * so trackpad swipes keep scrolling the page underneath the overlay. This
 * stops Lenis and locks both html and body. Reference-counted so a lightbox
 * opened on top of the photo-gallery modal does not re-enable page scrolling
 * when it closes while the modal is still open.
 */

interface SavedScrollState {
  rootOverflow: string
  bodyOverflow: string
  bodyPaddingRight: string
}

let lockCount = 0
let saved: SavedScrollState | null = null

export function lockModalScroll(): void {
  lockCount += 1
  if (lockCount > 1) return

  const root = document.documentElement
  const body = document.body
  saved = {
    rootOverflow: root.style.overflow,
    bodyOverflow: body.style.overflow,
    bodyPaddingRight: body.style.paddingRight,
  }
  const scrollbarWidth = window.innerWidth - root.clientWidth

  getLenis()?.stop()
  root.style.overflow = 'hidden'
  body.style.overflow = 'hidden'
  if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
}

export function unlockModalScroll(): void {
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount > 0 || !saved) return

  const root = document.documentElement
  const body = document.body
  getLenis()?.start()
  root.style.overflow = saved.rootOverflow
  body.style.overflow = saved.bodyOverflow
  body.style.paddingRight = saved.bodyPaddingRight
  saved = null
}
