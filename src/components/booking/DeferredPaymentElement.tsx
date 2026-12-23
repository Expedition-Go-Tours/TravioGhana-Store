import { useEffect, useRef, useState } from 'react'
import type { Stripe, StripeElements, StripePaymentElement } from '@stripe/stripe-js'
import { getStripePromise, stripeKeyMode } from '../../lib/stripe'
import { deferredCheckoutElementsOptions } from './checkoutAppearance'

export interface DeferredPaymentElementHandle {
  /** Validates and collects the Payment Element data without charging. */
  submit: () => Promise<{ error?: { message?: string; code?: string } }>
  /** Confirms a server-created PaymentIntent using the mounted card form. */
  confirm: (clientSecret: string) => Promise<{ error?: { message?: string; code?: string } }>
}

interface DeferredPaymentElementProps {
  /** Test-mode publishable key used to render card fields only. */
  publishableKey: string
  /** Booking amount in minor units (e.g. cents). */
  amountCents: number
  currency: string
  returnUrl: string
  email?: string
  onReady: (handle: DeferredPaymentElementHandle) => void
  onStateChange?: (state: { ready: boolean; complete: boolean }) => void
}

const TEST_KEY_REQUIRED = 'Card payments are available in test mode only.'

function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message?: unknown }).message || '').trim()
    if (message) return message
  }
  return fallback
}

/**
 * Stripe Payment Element mounted for the deferred-intent flow.
 *
 * Mounting this component only loads Stripe.js and renders card fields using a
 * test publishable key. It never calls the Travio API and never creates or
 * confirms a PaymentIntent until the parent calls the exposed handle on an
 * explicit Pay click.
 */
export default function DeferredPaymentElement({
  publishableKey,
  amountCents,
  currency,
  returnUrl,
  email,
  onReady,
  onStateChange,
}: DeferredPaymentElementProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [fatal, setFatal] = useState<string | null>(null)
  const stripeRef = useRef<Stripe | null>(null)
  const elementsRef = useRef<StripeElements | null>(null)
  const elRef = useRef<StripePaymentElement | null>(null)
  const validTestKey = stripeKeyMode(publishableKey) === 'test'

  useEffect(() => {
    let cancelled = false
    const container = containerRef.current
    if (!container || amountCents <= 0 || !validTestKey) return

    const publishState = (s: { ready: boolean; complete: boolean }) => {
      if (!cancelled) onStateChange?.(s)
    }

    getStripePromise(publishableKey, { requiredMode: 'test' })
      .then((stripe) => {
        if (cancelled) return
        if (!stripe) {
          setFatal(TEST_KEY_REQUIRED)
          publishState({ ready: false, complete: false })
          return
        }
        stripeRef.current = stripe
        setFatal(null)

        const elements = stripe.elements(
          deferredCheckoutElementsOptions(amountCents, currency),
        )
        if (cancelled) return
        elementsRef.current = elements

        const paymentElement = elements.create('payment')
        if (cancelled) {
          paymentElement.destroy()
          return
        }
        elRef.current = paymentElement
        paymentElement.mount(container)

        paymentElement.on('ready', () => publishState({ ready: true, complete: false }))
        paymentElement.on('change', (event) =>
          publishState({ ready: true, complete: Boolean(event.complete) }),
        )
        paymentElement.on('loaderror', (event) => {
          if (cancelled) return
          console.error('[Stripe] Payment Element failed to load:', event?.error)
          publishState({ ready: false, complete: false })
          setFatal(errorMessage(event?.error, TEST_KEY_REQUIRED))
        })

        onReady({
          submit: async () => {
            const currentElements = elementsRef.current
            if (!stripeRef.current || !currentElements) {
              return { error: { message: TEST_KEY_REQUIRED } }
            }
            try {
              const result = await currentElements.submit()
              if (result.error) {
                return {
                  error: {
                    message: result.error.message,
                    code: result.error.code,
                  },
                }
              }
              return {}
            } catch (error) {
              console.error('[Stripe] Payment Element submit failed:', error)
              return {
                error: {
                  message: errorMessage(
                    error,
                    'Card details could not be validated. Please try again.',
                  ),
                },
              }
            }
          },
          confirm: async (clientSecret: string) => {
            const currentStripe = stripeRef.current
            const currentElements = elementsRef.current
            if (!currentStripe || !currentElements) {
              return { error: { message: TEST_KEY_REQUIRED } }
            }
            try {
              const result = await currentStripe.confirmPayment({
                elements: currentElements,
                clientSecret,
                confirmParams: {
                  return_url: returnUrl,
                  payment_method_data: {
                    allow_redisplay: 'always',
                    ...(email ? { billing_details: { email } } : {}),
                  },
                },
              })
              if (result.error) {
                return {
                  error: {
                    message: result.error.message,
                    code: result.error.code,
                  },
                }
              }
              return {}
            } catch (error) {
              console.error('[Stripe] Card confirmation failed:', error)
              return {
                error: {
                  message: errorMessage(
                    error,
                    'Payment could not be completed. Please try again.',
                  ),
                },
              }
            }
          },
        })
      })
      .catch((error) => {
        if (cancelled) return
        console.error('[Stripe] Failed to initialize Payment Element:', error)
        publishState({ ready: false, complete: false })
        setFatal(errorMessage(error, TEST_KEY_REQUIRED))
      })

    return () => {
      cancelled = true
      elRef.current?.unmount()
      elRef.current?.destroy()
      elRef.current = null
      elementsRef.current = null
      stripeRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishableKey, amountCents, currency, returnUrl, email, validTestKey])

  const shownFatal = !validTestKey ? TEST_KEY_REQUIRED : fatal

  return (
    <div>
      <div
        ref={containerRef}
        className="checkout-payment-element rounded-xl border border-[var(--bv-border)] bg-white p-1"
      />
      {shownFatal && (
        <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
          {shownFatal}
        </p>
      )}
    </div>
  )
}
