import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { isVerticalPath } from './heroVertical'
import { scrollToPosition } from './scrollToTop'

/**
 * Clear scroll-driven chrome at the instant a vertical tab is clicked.
 *
 * React Router commits the new route a frame later. Without this the old,
 * scrolled navbar (and its compact search dock) is still painted over the new
 * hero for that frame — the "navbar looks scrolled" flash. The scroll reset is
 * deliberately NOT done here: moving the outgoing page to the top made it jump
 * visibly for a frame before the incoming page mounted. useVerticalScrollReset
 * resets in a layout effect instead, which lands before the new page paints.
 */
let restoreSwitchChromeFrame = 0
let verticalEnterTimer = 0

export const VERTICAL_SWITCH_BROWSE_ENTER_CLASS = 'vertical-switch-browse-enter'

/**
 * One-shot flag read while the incoming route mounts so App can animate only
 * tab switches. Kept on <body> because Navbar rewrites its own className on
 * the same commit.
 */
export function isVerticalSwitchEnter(): boolean {
  return document.body.classList.contains('vertical-switch-enter')
}

export function isVerticalBrowseSwitchEnter(): boolean {
  return document.body.classList.contains(VERTICAL_SWITCH_BROWSE_ENTER_CLASS)
}

export function prepareVerticalSwitch(mode: 'home' | 'browse' = 'home'): void {
  const navbar = document.querySelector<HTMLElement>('.navbar')
  document.body.classList.remove('hero--search-sticky')
  // Home switches land on vertical homepages with a hero, so the translucent
  // navbar belongs there immediately — before React commits the route and
  // recomputes isOverHero. Browse switches land on solid-white results pages,
  // so they must never inherit the over-hero treatment. The no-transition flag
  // lives on <body>: Navbar rewrites its own className on the same commit, so
  // a class added to the <nav> itself would be wiped out.
  document.body.classList.add('vertical-switching')
  // Home tab switches animate the page body in beneath the shared hero.
  // Browse/view-all switches keep the header/tabs stable and reveal the
  // swapped results with an iOS-unlock-style scale+fade.
  if (mode === 'browse') {
    document.body.classList.remove('vertical-switch-enter')
    document.body.classList.add(VERTICAL_SWITCH_BROWSE_ENTER_CLASS)
    if (verticalEnterTimer) window.clearTimeout(verticalEnterTimer)
    verticalEnterTimer = window.setTimeout(() => {
      document.body.classList.remove(VERTICAL_SWITCH_BROWSE_ENTER_CLASS)
      verticalEnterTimer = 0
    }, 560)
  } else {
    document.body.classList.remove(VERTICAL_SWITCH_BROWSE_ENTER_CLASS)
    document.body.classList.add('vertical-switch-enter')
    if (verticalEnterTimer) window.clearTimeout(verticalEnterTimer)
    verticalEnterTimer = window.setTimeout(() => {
      document.body.classList.remove('vertical-switch-enter')
      verticalEnterTimer = 0
    }, 420)
  }
  if (navbar) {
    if (mode === 'home') {
      navbar.classList.remove('scrolled', 'navbar--elevated')
      navbar.classList.add('navbar--over-hero')
      void navbar.offsetHeight
    } else {
      navbar.classList.remove('navbar--over-hero')
    }
  }
  // Coming from the solid-white results page would otherwise flash white and a
  // fading shadow over the new hero. Hand the normal transition back only after
  // the incoming route has painted.
  if (restoreSwitchChromeFrame) cancelAnimationFrame(restoreSwitchChromeFrame)
  restoreSwitchChromeFrame = requestAnimationFrame(() => {
    restoreSwitchChromeFrame = requestAnimationFrame(() => {
      document.body.classList.remove('vertical-switching')
      restoreSwitchChromeFrame = 0
    })
  })
}

/**
 * A vertical switch is a tab change, not a page you arrived at mid-scroll.
 * Reset its offset before paint so the incoming hero is framed from the top;
 * doing it in a normal effect let the browser paint the new page at the old
 * scroll position first, which reads as a jump.
 *
 * Real Back/Forward is left to useScrollRestoration — only pushed navigation
 * between verticals is handled here. scrollToPosition drives Lenis as well as
 * the native scroller, so an in-flight glide cannot drag the new page back down.
 */
export function useVerticalScrollReset(): void {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const previous = useRef(pathname)

  useLayoutEffect(() => {
    const from = previous.current
    previous.current = pathname
    if (navigationType === 'POP' || from === pathname) return
    if (!(isVerticalPath(from) || isVerticalPath(pathname))) return
    scrollToPosition(0)
    document.body.classList.remove('hero--search-sticky')
  }, [pathname, navigationType])
}
