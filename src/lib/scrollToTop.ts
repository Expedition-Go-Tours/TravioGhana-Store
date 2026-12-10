import { getLenis } from './LenisProvider'

/**
 * Land at the top of the document, even while Lenis is mid-glide.
 *
 * A bare `window.scrollTo(0, 0)` is silently dropped by Lenis when its wheel
 * animation is running: `onNativeScroll` only adopts native positions while
 * `isScrolling` is `false`/`'native'`, and the rAF loop then re-applies the
 * old offset every frame — so navigating right after a flick-scroll left the
 * new page parked mid-list (the homepage→/tours mood-card repro).
 *
 * Driving Lenis directly (`immediate`) cancels the in-flight animation and
 * syncs its internal `animatedScroll`/`targetScroll` to 0. `force` covers a
 * stopped/locked instance (open modal). The native call stays as the fallback
 * for when Lenis isn't mounted (tests, pre-mount frames).
 */
export function scrollToTop(): void {
  scrollToPosition(0)
}

/**
 * Jump to an absolute document offset, without the glide.
 *
 * Scroll restoration is a *return*, not a scroll: animating a 6,000px glide
 * would look like a page still loading. Driving Lenis with `immediate` also
 * syncs its `animatedScroll`/`targetScroll`, so the next wheel event starts
 * from the restored position instead of the top.
 */
export function scrollToPosition(y: number): void {
  const target = Number.isFinite(y) ? Math.max(0, y) : 0
  const lenis = getLenis()
  if (lenis) {
    lenis.scrollTo(target, { immediate: true, force: true })
  }
  window.scrollTo(0, target)
}

/**
 * Scroll to an in-page section by id.
 *
 * Native `href="#id"` jumps are unreliable once Lenis owns the scroll — the
 * browser sets a native offset that Lenis then re-applies over. Driving Lenis
 * directly lands the section under the fixed navbar (respecting the element's
 * own `scroll-margin-top`), and native `scrollTo` covers tests/pre-mount.
 */
export function scrollToSection(id: string): void {
  if (typeof document === 'undefined') return
  const element = document.getElementById(id)
  if (!element) {
    window.location.hash = id
    return
  }
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 88
  const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - margin)
  const lenis = getLenis()
  if (lenis) {
    lenis.scrollTo(top, { immediate: Boolean(reduced), force: true })
    return
  }
  window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
}
