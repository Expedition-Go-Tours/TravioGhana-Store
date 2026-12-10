import { Component, type ReactNode } from 'react'
import {
  canAttemptChunkReload,
  recoverFromStaleChunk,
} from '../lib/chunkReloadGuard'

interface RouteErrorBoundaryProps {
  children: ReactNode
}

interface RouteErrorBoundaryState {
  hasError: boolean
  message?: string
  /** True for a stale-deploy chunk failure, which "Reload" can actually fix. */
  chunkError?: boolean
}

/**
 * True when the failure is a stale-deploy module/chunk fetch (the currently
 * loaded index.html references a hashed chunk a redeploy already deleted).
 * Those are recoverable with a plain reload; render bugs are not.
 */
const CHUNK_LOAD_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading (?:CSS )?chunk \d+ failed|failed to fetch dynamically imported module|Unable to preload (?:CSS )?[^\s]* for/i

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return CHUNK_LOAD_ERROR.test(error.message)
}

// Auto-recover for a stale deploy. The budget lives in chunkReloadGuard so the
// `vite:preloadError` handler and this boundary share one cooldown — a module
// flag here reset on every reload, so a chunk that is genuinely gone would
// reload forever instead of ever showing this screen.
let chunkReloadAttempted = false

/**
 * App-level error boundary around the routed pages. Without this, any render
 * error during a client-side route change unmounts the whole tree and leaves a
 * blank white screen (React 18). With it, the user sees a "reload" screen and
 * the error is logged so this class of bug stops being invisible. Stale-deploy
 * chunk failures (a route chunk that no longer exists after a redeploy) are
 * recovered automatically with a single hard reload instead of a dead end.
 */
export default class RouteErrorBoundary extends Component<RouteErrorBoundaryProps, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(error: unknown): RouteErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
      chunkError: isChunkLoadError(error),
    }
  }

  componentDidCatch(error: unknown, info: unknown): void {
    console.error('[RouteErrorBoundary] Page crashed during navigation:', error, info)

    // Stale chunk after a redeploy. A bare reload is not enough: the service
    // worker answers the navigation from its precache (the OLD index.html), so
    // the tab lands on the same manifest and the same dead chunks. Evict the
    // worker and its caches first, then reload onto what the site is serving
    // now. `canAttemptChunkReload` is the shared cooldown, so this can never
    // become a reload loop.
    if (isChunkLoadError(error) && !chunkReloadAttempted && canAttemptChunkReload()) {
      chunkReloadAttempted = true
      void recoverFromStaleChunk()
    }
  }

  private handleReload = () => {
    // Even a manual reload must drop the stale precache, otherwise the button
    // reproduces the failure the screen is reporting.
    void recoverFromStaleChunk()
  }

  render() {
    if (this.state.hasError) {
      const stale = Boolean(this.state.chunkError)
      return (
        <div
          style={{
            minHeight: '60vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            textAlign: 'center',
            padding: 24,
          }}
        >
          <h1 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: 22, color: '#1a1a2e' }}>
            {stale ? 'A new version was published' : 'Something went wrong'}
          </h1>
          <p style={{ margin: 0, maxWidth: 440, fontFamily: 'var(--font-body)', fontSize: 14, color: '#667085' }}>
            {stale
              ? 'This page was updated while you were here, so part of it could not load. Reload to pick up the latest version.'
              : 'An unexpected error happened while loading this page. Please reload to continue.'}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              padding: '10px 22px',
              borderRadius: 999,
              border: 'none',
              background: 'var(--bv-accent, #16a34a)',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            Reload page
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
