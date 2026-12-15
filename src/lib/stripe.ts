import { loadStripe } from '@stripe/stripe-js'
import type { Stripe as StripeJs } from '@stripe/stripe-js'

const stripePromises = new Map<string, Promise<StripeJs | null>>()

/**
 * Load Stripe.js, optionally using an explicit publishable key.
 *
 * Stays payment intents return the publishable key that pairs with the server
 * secret key, so the card flow can pass it here instead of relying on a
 * build-time env key that may be in a different mode (test vs live).
 */
export function getStripePromise(
  publishableKeyOverride?: string | null,
): Promise<StripeJs | null> {
  const override = String(publishableKeyOverride ?? '').trim()
  const publishableKey = override || String(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? '').trim()

  if (!publishableKey) {
    console.error('[Stripe] VITE_STRIPE_PUBLISHABLE_KEY is not configured')
    return Promise.resolve(null)
  }

  if (!/^pk_(test|live)_/.test(publishableKey)) {
    console.error('[Stripe] Publishable key is invalid (expected pk_test_… or pk_live_…)')
    return Promise.resolve(null)
  }

  let promise = stripePromises.get(publishableKey)
  if (!promise) {
    promise = loadStripe(publishableKey)
    stripePromises.set(publishableKey, promise)
  }
  return promise
}
