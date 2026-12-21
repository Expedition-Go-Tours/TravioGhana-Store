/**
 * "Go back" that actually returns the user to where they came from.
 *
 * A bare `navigate(-1)` is a dead end for anyone who landed on the page
 * directly — a pasted link, a share, a new tab. There is no in-app history, so
 * it either does nothing or drops them out of the site entirely. react-router
 * keeps an `idx` on the history state (0 for a fresh entry), which is how we
 * tell the two cases apart and fall through to a sensible parent page instead.
 *
 * @see AllToursPage, which used this inline before it was extracted.
 */
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * When a detail page was opened in a fresh tab (modifier-click, target=_blank
 * on an older link, or a link shared internally), the browser still tells us
 * which same-origin page opened it via document.referrer. Returning there
 * keeps the "Back" arrow useful without trusting cross-origin referrers.
 */
function sameOriginReferrerPath(): string | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null
  const raw = document.referrer
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.origin !== window.location.origin) return null
    const current = `${window.location.pathname}${window.location.search}`
    const target = `${url.pathname}${url.search}`
    if (target === current) return null
    return `${target}${url.hash}`
  } catch {
    return null
  }
}

export function useBackNavigation(fallback: string) {
  const navigate = useNavigate()

  return useCallback(() => {
    const idx = typeof window !== 'undefined' ? (window.history.state?.idx ?? 0) : 0
    if (idx > 0) {
      navigate(-1)
      return
    }
    const referrer = sameOriginReferrerPath()
    if (referrer) {
      navigate(referrer)
      return
    }
    navigate(fallback)
  }, [navigate, fallback])
}
