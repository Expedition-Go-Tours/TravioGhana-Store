import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The watchdog must never sign a customer out because their connection
 * blipped. Only a definitive 401/403 from the refresh endpoint ends a session;
 * anything else (offline, timeout, 5xx) is retried.
 */
vi.mock('../lib/auth', () => {
  class AuthError extends Error {
    status: number
    constructor(message: string, status: number) {
      super(message)
      this.name = 'AuthError'
      this.status = status
    }
  }
  return {
    AuthError,
    // Access token already expired, so the watchdog refreshes immediately.
    getAccessTokenExpiryMs: vi.fn(() => Date.now() - 1000),
    refreshAuthToken: vi.fn(),
  }
})

vi.mock('./authSync', () => ({
  authBroadcast: vi.fn(),
  authSyncSubscribe: vi.fn(() => () => {}),
}))

async function loadManager() {
  vi.resetModules()
  return import('./sessionManager')
}

async function startWithError(error: unknown) {
  const auth = await import('../lib/auth')
  vi.mocked(auth.refreshAuthToken).mockRejectedValue(error)
  const manager = await loadManager()
  const onInvalid = vi.fn()
  manager.onSessionInvalidated(onInvalid)
  manager.startSessionWatchdog()
  await new Promise((resolve) => setTimeout(resolve, 25))
  return { manager, onInvalid }
}

beforeEach(() => {
  vi.useRealTimers()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('session watchdog', () => {
  it('keeps the session on a network failure', async () => {
    const { manager, onInvalid } = await startWithError(new TypeError('Failed to fetch'))

    expect(onInvalid).not.toHaveBeenCalled()
    manager.stopSessionWatchdog()
  })

  it('keeps the session when the API is temporarily unavailable', async () => {
    const auth = await import('../lib/auth')
    const { manager, onInvalid } = await startWithError(
      new auth.AuthError('Service unavailable', 503),
    )

    expect(onInvalid).not.toHaveBeenCalled()
    manager.stopSessionWatchdog()
  })

  it('ends the session when the refresh token is rejected', async () => {
    const auth = await import('../lib/auth')
    const { manager, onInvalid } = await startWithError(
      new auth.AuthError('Refresh token has been revoked', 401),
    )

    expect(onInvalid).toHaveBeenCalledTimes(1)
    manager.stopSessionWatchdog()
  })
})
