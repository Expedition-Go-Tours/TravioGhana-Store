import { useEffect, useRef } from 'react'
import { getLenis } from '../lib/LenisProvider'

/**
 * Locks the page behind a modal/drawer.
 *
 * The storefront runs Lenis for the main document scroll, so hiding the body
 * overflow alone is not enough: Lenis keeps driving its rAF loop and the page
 * behind the overlay keeps gliding. Every well-behaved overlay in the app
 * (`LanguageCurrencyModal`, `DestinationsModal`, `ChangeBookingModal`) stops
 * it explicitly; this hook centralises that recipe.
 *
 * Reference-counted so nested overlays (e.g. the mobile menu with the updates
 * sub-drawer open on top) do not release the lock early or restore a half-locked
 * page: the page is locked while the first overlay is open and unlocked only
 * when the last one closes.
 */

let lockCount = 0
let saved: {
  rootOverflow: string
  bodyOverflow: string
  bodyPaddingRight: string
} | null = null

function acquire() {
  if (lockCount === 0) {
    const root = document.documentElement
    const body = document.body
    saved = {
      rootOverflow: root.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
    }
    // Compensate the scrollbar so locking does not shift the page sideways.
    const scrollbarWidth = window.innerWidth - root.clientWidth
    getLenis()?.stop()
    root.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
  }
  lockCount += 1
}

function release() {
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount > 0 || !saved) return

  const root = document.documentElement
  const body = document.body
  root.style.overflow = saved.rootOverflow
  body.style.overflow = saved.bodyOverflow
  body.style.paddingRight = saved.bodyPaddingRight
  getLenis()?.start()
  saved = null
}

export interface UseModalLockOptions {
  /** Lock only while open (the drawer pattern). Defaults to true. */
  active?: boolean
  /** Called on Escape while the overlay is open. */
  onEscape?: () => void
  /** Return focus to the opener on close. Defaults to true. */
  restoreFocus?: boolean
}

export function useModalLock({ active = true, onEscape, restoreFocus = true }: UseModalLockOptions = {}) {
  // Keep the latest handler without re-running the mount effect (callers pass
  // inline arrows, and re-locking on every parent render would be wasteful).
  const onEscapeRef = useRef(onEscape)
  useEffect(() => {
    onEscapeRef.current = onEscape
  }, [onEscape])

  useEffect(() => {
    if (!active) return

    const previouslyFocused = restoreFocus ? (document.activeElement as HTMLElement | null) : null
    acquire()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onEscapeRef.current?.()
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      release()
      previouslyFocused?.focus?.({ preventScroll: true })
    }
  }, [active, restoreFocus])
}

export default useModalLock
