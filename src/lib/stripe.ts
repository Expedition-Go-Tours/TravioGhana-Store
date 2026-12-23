import { loadStripe } from '@stripe/stripe-js'
import type { Stripe as StripeJs } from '@stripe/stripe-js'

const stripePromises = new Map<string, Promise<StripeJs | null>>()

export type StripeKeyMode = 'test' | 'live'

/** Classify a Stripe publishable key without loading Stripe.js. */
export function stripeKeyMode(publishableKey?: string | null): StripeKeyMode | null {
  const key = String(publishableKey ?? '').trim()
  if (/^pk_test_/.test(key)) return 'test'
  if (/^pk_live_/.test(key)) return 'live'
  return null
}

export function configuredStripePublishableKey(): string {
  return String(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? '').trim()
}

/**
 * Load Stripe.js, optionally using an explicit publishable key.
 *
 * Stays payment intents return the publishable key that pairs with the server
 * secret key, so the card flow can pass it here instead of relying on a
 * build-time env key that may be in a different mode (test vs live).
 *
 * Pass `requiredMode: 'test'` to fail closed when a live key is supplied.
 */
export function getStripePromise(
  publishableKeyOverride?: string | null,
  options?: { requiredMode?: StripeKeyMode },
): Promise<StripeJs | null> {
  const override = String(publishableKeyOverride ?? '').trim()
  const publishableKey = override || configuredStripePublishableKey()

  if (!publishableKey) {
    console.error('[Stripe] VITE_STRIPE_PUBLISHABLE_KEY is not configured')
    return Promise.resolve(null)
  }

  const mode = stripeKeyMode(publishableKey)
  if (!mode) {
    console.error('[Stripe] Publishable key is invalid (expected pk_test_… or pk_live_…)')
    return Promise.resolve(null)
  }
  if (options?.requiredMode && mode !== options.requiredMode) {
    console.error(`[Stripe] ${options.requiredMode} mode is required; refusing ${mode} publishable key`)
    return Promise.resolve(null)
  }

  let promise = stripePromises.get(publishableKey)
  if (!promise) {
    promise = loadStripe(publishableKey)
    stripePromises.set(publishableKey, promise)
  }
  return promise
}
