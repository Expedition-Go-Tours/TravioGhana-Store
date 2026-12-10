/* ============================================================================
   Stale-chunk recovery.
   ----------------------------------------------------------------------------
   A freshly deployed SPA drops the hashed chunks an already-open tab still
   references, so the next lazy route it navigates to 404s.

   Vite reports that through `vite:preloadError`, and its handler only re-throws
   when the event was NOT default-prevented (vite/dist/node/chunks/node.js):

     function handlePreloadError(err) {
       const e = new Event("vite:preloadError", { cancelable: true })
       e.payload = err
       window.dispatchEvent(e)
       if (!e.defaultPrevented) throw err
     }
     ...
     return baseModule().catch(handlePreloadError)

   That is the trap this module exists to avoid: calling `preventDefault()`
   WITHOUT recovering silences the failure, so the dynamic import resolves to
   `undefined` and React's lazy payload dies reading `.default`:

     TypeError: Cannot read properties of undefined (reading 'default')
         at lazyInitializer (…)

   So the rule is: only silence Vite when we are about to reload, and otherwise
   let the error surface so the route boundary reports it honestly.
   ========================================================================== */

const CHUNK_RELOAD_KEY = 'expedition.chunkReloadedAt'

/**
 * Reloading again inside this window cannot recover — the chunk is either
 * still missing or the network is down — so treat it as a loop rather than a
 * recovery. Outside it, a later deploy is allowed to trigger a fresh reload,
 * which a one-shot "already reloaded" flag could never do.
 */
export const CHUNK_RELOAD_COOLDOWN_MS = 10_000

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>
/**
 * The slice of `window` this module needs. Kept structural so tests can pass a
 * plain object instead of a real browser window.
 */
export interface WindowLike {
  addEventListener: (type: string, listener: EventListener) => void
  location: { reload: () => void }
}

function readStorage(): StorageLike | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null
  } catch {
    // Access can throw when storage is blocked by the browser.
    return null
  }
}

function readLastReloadAt(storage: StorageLike | null): number {
  if (!storage) return 0
  try {
    const raw = storage.getItem(CHUNK_RELOAD_KEY)
    const at = raw ? Number(raw) : 0
    return Number.isFinite(at) ? at : 0
  } catch {
    return 0
  }
}

/**
 * Whether a stale-chunk reload is still worth attempting. False while we are
 * inside the cooldown, i.e. we reloaded moments ago and it is still failing.
 *
 * Exported so the route error boundary shares one budget with the
 * `vite:preloadError` handler: an error that reaches the boundary without
 * going through Vite (`isChunkLoadError`) must not start a second, competing
 * reload loop.
 */
export function canAttemptChunkReload(
  storage: StorageLike | null = readStorage(),
  now: () => number = Date.now,
): boolean {
  const lastReloadAt = readLastReloadAt(storage)
  return !lastReloadAt || now() - lastReloadAt >= CHUNK_RELOAD_COOLDOWN_MS
}

/** Record that a stale-chunk reload is happening now. */
export function markChunkReload(
  storage: StorageLike | null = readStorage(),
  now: () => number = Date.now,
): void {
  try {
    storage?.setItem(CHUNK_RELOAD_KEY, String(now()))
  } catch {
    /* storage unavailable — the caller still reloads */
  }
}

export function installChunkReloadGuard(
  win: WindowLike | undefined = typeof window !== 'undefined' ? window : undefined,
  storage: StorageLike | null = readStorage(),
  now: () => number = Date.now,
): void {
  if (!win) return

  win.addEventListener('vite:preloadError', ((event: Event) => {
    if (!canAttemptChunkReload(storage, now)) {
      // We already reloaded moments ago and it is still failing. Do NOT
      // preventDefault: let Vite reject so the route boundary can report it,
      // instead of handing React an undefined module.
      return
    }

    // Only silence Vite once we are certain we are about to recover.
    ;(event as { preventDefault?: () => void }).preventDefault?.()
    void recoverFromStaleChunk({ win, storage, now })
  }) as EventListener)
}

/**
 * Drop the service worker and every cache it owns.
 *
 * This is the part that actually breaks the loop. A reload is a navigation, and
 * a navigation is answered by the ACTIVE worker from its precache — which holds
 * the problem build's `index.html`. So the tab reloads onto the same stale
 * manifest, requests the same dead chunks, and lands back in this handler inside
 * the cooldown, where it used to show the crash screen. Unregistering (and
 * clearing Cache Storage) means the next navigation goes to the network.
 */
export async function clearServiceWorkerAndCaches(): Promise<void> {
  try {
    const container = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined
    const registrations = container ? await container.getRegistrations() : []
    await Promise.all(registrations.map((registration) => registration.unregister()))
  } catch {
    // Best effort: a reload without eviction is still better than a dead end.
  }

  try {
    const storage = typeof caches !== 'undefined' ? caches : undefined
    const keys = storage ? await storage.keys() : []
    await Promise.all(keys.map((key) => storage!.delete(key)))
  } catch {
    // Cache Storage can be unavailable in private modes; ignore.
  }
}

/** Eviction must never hold the reload hostage on a slow API. */
const EVICT_BUDGET_MS = 2_000

async function withBudget(promise: Promise<unknown>, budgetMs: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      promise,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, budgetMs)
      }),
    ])
  } catch {
    // Callers treat eviction as best effort.
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export interface RecoveryOptions {
  win?: WindowLike
  storage?: StorageLike | null
  now?: () => number
  /** Injected by tests; defaults to clearing the real worker + caches. */
  evict?: () => Promise<void>
}

/**
 * Recover from a stale-deploy chunk failure: evict the worker and its caches,
 * then reload so the tab fetches the manifest the site is actually serving.
 *
 * Shared by the `vite:preloadError` handler and the route error boundary's
 * Reload button, so both paths do the same thing and neither can reload onto
 * the stale precache.
 */
export async function recoverFromStaleChunk(options: RecoveryOptions = {}): Promise<void> {
  const win = options.win ?? (typeof window !== 'undefined' ? window : undefined)
  const storage = options.storage ?? readStorage()
  const now = options.now ?? Date.now
  const evict = options.evict ?? clearServiceWorkerAndCaches

  // Record first: if the reload is delayed or interrupted, the cooldown must
  // still know an attempt is in flight, or a failing import could reload-loop.
  markChunkReload(storage, now)
  await withBudget(evict(), EVICT_BUDGET_MS)
  win?.location.reload()
}
