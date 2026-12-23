import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PaymentCapabilities } from '../hooks/useExpeditionBookings'
import {
  isPayPalSandboxApprovalUrl,
  paypalSandboxAvailable,
  resolveStayStripeTestConfig,
} from './staysPaymentMode'

const capabilities = (over: Partial<PaymentCapabilities['stripe']> = {}, paypal: Partial<PaymentCapabilities['paypal']> = {}): PaymentCapabilities => ({
  stripe: { available: true, mode: 'test', publishableKey: 'pk_test_server', ...over },
  paypal: {
    available: true,
    reason: null,
    currencies: ['USD'],
    mode: 'sandbox',
    ...paypal,
  },
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Stays test-mode payment config', () => {
  it('accepts a test-mode Stripe key from capabilities', () => {
    expect(resolveStayStripeTestConfig(capabilities())).toEqual({
      available: true,
      publishableKey: 'pk_test_server',
      reason: null,
    })
  })

  it('rejects live Stripe mode or a live publishable key', () => {
    expect(resolveStayStripeTestConfig(capabilities({ mode: 'live' })).available).toBe(false)
    expect(resolveStayStripeTestConfig(capabilities({ mode: undefined, publishableKey: 'pk_live_server' })).available).toBe(false)
    expect(resolveStayStripeTestConfig(capabilities({ available: false })).available).toBe(false)
  })

  it('falls back to an env test key when capabilities omit the key', () => {
    vi.stubEnv('VITE_STRIPE_PUBLISHABLE_KEY', 'pk_test_env')
    expect(resolveStayStripeTestConfig(capabilities({ mode: undefined, publishableKey: null }))).toEqual({
      available: true,
      publishableKey: 'pk_test_env',
      reason: null,
    })
  })

  it('refuses a live env fallback', () => {
    vi.stubEnv('VITE_STRIPE_PUBLISHABLE_KEY', 'pk_live_env')
    const result = resolveStayStripeTestConfig(capabilities({ mode: undefined, publishableKey: null }))
    expect(result.available).toBe(false)
    expect(result.reason).toMatch(/test mode only/i)
  })

  it('only enables PayPal for sandbox mode', () => {
    expect(paypalSandboxAvailable(capabilities())).toBe(true)
    expect(paypalSandboxAvailable(capabilities({}, { mode: 'live' }))).toBe(false)
    expect(paypalSandboxAvailable(capabilities({}, { available: false }))).toBe(false)
    expect(paypalSandboxAvailable(undefined)).toBe(false)
  })

  it('only accepts HTTPS PayPal sandbox approval links', () => {
    expect(isPayPalSandboxApprovalUrl('https://www.sandbox.paypal.com/checkoutnow?token=ORDER')).toBe(true)
    expect(isPayPalSandboxApprovalUrl('https://sandbox.paypal.com/checkoutnow?token=ORDER')).toBe(true)
    expect(isPayPalSandboxApprovalUrl('https://www.paypal.com/checkoutnow?token=ORDER')).toBe(false)
    expect(isPayPalSandboxApprovalUrl('http://www.sandbox.paypal.com/checkoutnow')).toBe(false)
    expect(isPayPalSandboxApprovalUrl('not-a-url')).toBe(false)
  })
})
