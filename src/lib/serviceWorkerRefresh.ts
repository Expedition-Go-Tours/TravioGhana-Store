/**
 * Keep the service worker current in long-lived tabs.
 *
 * `registerSW({ immediate: true })` checks for a new worker exactly once, when
 * the page loads. A tab left open for hours (a common pattern for a travel
 * site someone keeps in the background) therefore keeps the build it started
 * with: the new worker installs and activates (`skipWaiting` +
 * `clientsClaim`), but nothing asks the browser to look. The visible symptom is
 * a lazy route that 404s after a deploy.
 *
 * Asking for an update on focus/visibility is the cheap, safe half of the fix:
 * it cannot lose a half-filled checkout form the way an automatic reload can,
 * and it means the next navigation is served the current `index.html`. The
 * other half — recovering when a chunk has ALREADY 404'd — is
 * `chunkReloadGuard.recoverFromStaleChunk()`.
 */

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000

interface ServiceWorkerLike {
  getRegistration: () => Promise<{ update: () => Promise<unknown> } | undefined>
}

interface DocumentLike {
  visibilityState: DocumentVisibilityState
  addEventListener: (type: string, listener: () => void) => void
  removeEventListener: (type: string, listener: () => void) => void
}

interface WindowLike {
  addEventListener: (type: string, listener: () => void) => void
  removeEventListener: (type: string, listener: () => void) => void
}

export interface ServiceWorkerRefreshOptions {
  serviceWorker?: ServiceWorkerLike
  doc?: DocumentLike
  win?: Pick<WindowLike, 'addEventListener' | 'removeEventListener'>
  intervalMs?: number
  setIntervalFn?: typeof setInterval
  clearIntervalFn?: typeof clearInterval
}

/**
 * Ask the browser to check for a new worker on every return to the tab, plus a
 * slow interval for sessions that stay in the foreground.
 *
 * @returns cleanup function (tests, and StrictMode's double-invoke).
 */
export function installServiceWorkerRefresh(options: ServiceWorkerRefreshOptions = {}): () => void {
  const serviceWorker =
    options.serviceWorker ??
    (typeof navigator !== 'undefined' ? (navigator.serviceWorker as ServiceWorkerLike | undefined) : undefined)
  // Nothing to refresh without a worker (dev, or VITE_ENABLE_PWA=0).
  if (!serviceWorker) return () => {}

  const doc = options.doc ?? (typeof document !== 'undefined' ? document : undefined)
  const win = options.win ?? (typeof window !== 'undefined' ? window : undefined)
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS
  const setIntervalFn = options.setIntervalFn ?? setInterval
  const clearIntervalFn = options.clearIntervalFn ?? clearInterval

  let inFlight = false

  const check = () => {
    // A hidden tab has nothing to gain from a background update and the check
    // costs a network round trip.
    if (doc && doc.visibilityState === 'hidden') return
    if (inFlight) return
    inFlight = true
    serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {
        // Offline, or the registration is being replaced. Nothing to do.
      })
      .finally(() => {
        inFlight = false
      })
  }

  const onVisibility = () => {
    if (doc?.visibilityState === 'visible') check()
  }

  doc?.addEventListener('visibilitychange', onVisibility)
  win?.addEventListener('focus', check)
  const timer = setIntervalFn(check, intervalMs)

  return () => {
    doc?.removeEventListener('visibilitychange', onVisibility)
    win?.removeEventListener('focus', check)
    clearIntervalFn(timer)
  }
}
