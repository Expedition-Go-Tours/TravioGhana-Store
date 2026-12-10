import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import RouteErrorBoundary, { isChunkLoadError } from './RouteErrorBoundary'

const recover = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../lib/chunkReloadGuard', async () => {
  const actual = await vi.importActual<typeof import('../lib/chunkReloadGuard')>('../lib/chunkReloadGuard')
  return { ...actual, recoverFromStaleChunk: recover }
})

function Boom({ error }: { error: Error }): never {
  throw error
}

describe('isChunkLoadError', () => {
  it('matches a stale-deploy dynamic-import failure (Vite)', () => {
    expect(
      isChunkLoadError(
        new Error(
          'Failed to fetch dynamically imported module: https://expeditiongotours.vercel.app/assets/AuthForm-8yim78WF.js',
        ),
      ),
    ).toBe(true)
  })

  it('matches Vite "Loading chunk … failed" messages', () => {
    expect(isChunkLoadError(new Error('Loading chunk 12 failed.'))).toBe(true)
    expect(isChunkLoadError(new Error('Loading CSS chunk 3 failed.'))).toBe(true)
  })

  it('matches "Importing a module script failed"', () => {
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
  })

  it('matches a failed CSS preload, which is the same stale-deploy failure', () => {
    // Vite's __vitePreload rejects with this when a lazy route's stylesheet is
    // gone; the boundary used to treat it as a render bug and skip recovery.
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/RestaurantCard-DfAFWaC-.css'))).toBe(true)
  })

  it('does not match ordinary render/runtime errors', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError(undefined)).toBe(false)
    expect(isChunkLoadError('some string')).toBe(false)
  })
})

describe('RouteErrorBoundary screen', () => {
  beforeEach(() => {
    // The boundary logs every crash; that is expected here.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    recover.mockClear()
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('explains a stale deploy rather than claiming a crash', () => {
    render(
      <RouteErrorBoundary>
        <Boom error={new Error('Failed to fetch dynamically imported module: /assets/PlacesPage-CjMLot6W.js')} />
      </RouteErrorBoundary>,
    )

    expect(screen.getByRole('heading').textContent).toMatch(/new version/i)
    expect(screen.getByRole('button', { name: /reload/i })).toBeTruthy()
  })

  it('keeps the generic copy for a real render bug', () => {
    render(
      <RouteErrorBoundary>
        <Boom error={new Error('Cannot read properties of undefined (reading "x")')} />
      </RouteErrorBoundary>,
    )

    expect(screen.getByRole('heading').textContent).toMatch(/something went wrong/i)
  })
})
