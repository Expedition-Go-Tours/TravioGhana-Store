import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  loadStripe: vi.fn(async (key: string) => ({ key })),
}))

vi.mock('@stripe/stripe-js', () => ({
  loadStripe: (key: string) => mocks.loadStripe(key),
}))

import { getStripePromise, stripeKeyMode } from './stripe'

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('getStripePromise', () => {
  it('loads and caches an explicit publishable key', async () => {
    const first = await getStripePromise('pk_test_explicit_123')
    const second = await getStripePromise('pk_test_explicit_123')

    expect(first).toEqual({ key: 'pk_test_explicit_123' })
    expect(second).toBe(first)
    expect(mocks.loadStripe).toHaveBeenCalledTimes(1)
    expect(mocks.loadStripe).toHaveBeenCalledWith('pk_test_explicit_123')
  })

  it('keeps separate cache entries for different key modes', async () => {
    await getStripePromise('pk_test_cache_a')
    await getStripePromise('pk_live_cache_b')

    expect(mocks.loadStripe).toHaveBeenCalledWith('pk_test_cache_a')
    expect(mocks.loadStripe).toHaveBeenCalledWith('pk_live_cache_b')
  })

  it('rejects malformed keys without loading Stripe', async () => {
    expect(await getStripePromise('sk_test_secret_key')).toBeNull()
    expect(mocks.loadStripe).not.toHaveBeenCalled()
  })

  it('falls back to the env key when no override is supplied', async () => {
    vi.stubEnv('VITE_STRIPE_PUBLISHABLE_KEY', 'pk_test_env_fallback')
    try {
      await getStripePromise()
      expect(mocks.loadStripe).toHaveBeenCalled()
      expect(String(mocks.loadStripe.mock.calls[0][0])).toMatch(/^pk_(test|live)_/)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('classifies publishable key modes', () => {
    expect(stripeKeyMode('pk_test_123')).toBe('test')
    expect(stripeKeyMode('pk_live_123')).toBe('live')
    expect(stripeKeyMode('sk_test_123')).toBeNull()
    expect(stripeKeyMode('')).toBeNull()
  })

  it('can require test mode and refuses live keys without loading Stripe', async () => {
    expect(await getStripePromise('pk_live_required_test', { requiredMode: 'test' })).toBeNull()
    expect(mocks.loadStripe).not.toHaveBeenCalled()

    expect(await getStripePromise('pk_test_required_test', { requiredMode: 'test' })).toEqual({
      key: 'pk_test_required_test',
    })
    expect(mocks.loadStripe).toHaveBeenCalledWith('pk_test_required_test')
  })
})
