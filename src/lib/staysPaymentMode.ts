import type { PaymentCapabilities } from '../hooks/useExpeditionBookings'
import { configuredStripePublishableKey, stripeKeyMode } from './stripe'

export interface StayStripeTestConfig {
  available: boolean
  publishableKey: string | null
  reason: string | null
}

/**
 * Stays checkout is deliberately test-mode only for now.
 *
 * Prefer the server capability payload (mode + non-secret publishable key)
 * when it exposes them, and fall back to the build-time key only when it is a
 * test-mode key. Live mode is always rejected here.
 */
export function resolveStayStripeTestConfig(
  capabilities?: PaymentCapabilities | null,
): StayStripeTestConfig {
  const stripe = capabilities?.stripe
  if (stripe && stripe.available === false) {
    return {
      available: false,
      publishableKey: null,
      reason: 'Stripe is not available right now.',
    }
  }
  if (stripe?.mode && stripe.mode !== 'test') {
    return {
      available: false,
      publishableKey: null,
      reason: 'Card payments are available in test mode only.',
    }
  }
  const candidate = String(
    stripe?.publishableKey || configuredStripePublishableKey() || '',
  ).trim()
  if (stripeKeyMode(candidate) !== 'test') {
    return {
      available: false,
      publishableKey: null,
      reason: 'Card payments are available in test mode only.',
    }
  }
  return { available: true, publishableKey: candidate, reason: null }
}

/** PayPal is only offered while the server is configured for sandbox. */
export function paypalSandboxAvailable(
  capabilities?: PaymentCapabilities | null,
): boolean {
  return Boolean(
    capabilities?.paypal?.available &&
    capabilities.paypal.mode === 'sandbox',
  )
}

/** Refuse to leave Travio for a live PayPal approval page while in test mode. */
export function isPayPalSandboxApprovalUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return host === 'sandbox.paypal.com' || host.endsWith('.sandbox.paypal.com')
  } catch {
    return false
  }
}
