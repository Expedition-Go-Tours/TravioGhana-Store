import { getLenis } from './LenisProvider'

/** Breathing room between the fixed navbar and the top of the target section. */
export const SECTION_SCROLL_GAP = 16

/** Current fixed-navbar height (72px desktop / 64px mobile) from the CSS token. */
export function getNavbarHeight(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 72
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue('--navbar-height').trim()
  const parsed = parseFloat(raw)
  if (Number.isFinite(parsed) && parsed > 0) return parsed
  const nav = document.querySelector<HTMLElement>('.navbar')
  return nav?.offsetHeight || 72
}

export interface ScrollToSectionOptions {
  /** Distance to leave between the viewport top and the section (px). Defaults to navbar + 16. */
  offset?: number
  /** Lenis glide duration in seconds. */
  duration?: number
  /** Jump straight to the target (deep-link arrivals) instead of gliding. */
  immediate?: boolean
  /** Update the URL hash (via replaceState, no native jump). Defaults to true. */
  updateHash?: boolean
}

/**
 * Smoothly scroll an internal section into view, parked just below the fixed
 * navbar. Drives Lenis directly when mounted (a native smooth scroll competes
 * with Lenis's own rAF loop) and falls back to native smooth scrolling
 * otherwise. Respects `prefers-reduced-motion`.
 */
export function scrollToSection(
  target: string | HTMLElement,
  options: ScrollToSectionOptions = {},
): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false

  const el = typeof target === 'string'
    ? document.getElementById(target.replace(/^#/, ''))
    : target
  if (!el) return false

  const offset = options.offset ?? getNavbarHeight() + SECTION_SCROLL_GAP
  const reduced = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const instant = options.immediate === true || reduced
  const lenis = getLenis()

  if (lenis) {
    // Freshly mounted routes (e.g. loading /december-deals#combo-builder
    // directly) can race Lenis's dimension observer: its limit is still 0
    // from the Suspense fallback, so scrollTo would clamp to the top. Refresh
    // the dimensions first, then scroll.
    lenis.resize()
    // Lenis itself subtracts the element's CSS scroll-margin-top (and root
    // scroll-padding-top) from its target. Cancel that out so the caller's
    // `offset` is what actually lands above the section — otherwise the CSS
    // fallback margin gets applied twice.
    const style = window.getComputedStyle(el)
    const cssMargin = parseFloat(style.scrollMarginTop) || 0
    const rootStyle = window.getComputedStyle(document.documentElement)
    const cssPadding = parseFloat(rootStyle.scrollPaddingTop) || 0
    const lenisOffset = cssMargin + cssPadding - offset
    lenis.scrollTo(
      el,
      instant
        ? { offset: lenisOffset, immediate: true, force: true }
        : { offset: lenisOffset, duration: options.duration ?? 1.05, force: true },
    )
  } else {
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset)
    window.scrollTo({ top, behavior: instant ? 'instant' : 'smooth' })
  }

  if (options.updateHash !== false && el.id) {
    const nextHash = `#${el.id}`
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}${nextHash}`,
        )
      } catch {
        /* history unavailable — scrolling already happened */
      }
    }
  }

  return true
}
