import { useEffect, useRef, useState } from 'react'
import type { Stripe, StripeElements, StripePaymentElement } from '@stripe/stripe-js'
import { getStripePromise } from '../../lib/stripe'
import { checkoutElementsOptions, deferredCheckoutElementsOptions } from './checkoutAppearance'

export interface CheckoutElementsHandle {
  /** Calls stripe.confirmPayment on the mounted Payment Element. On success the
   *  browser is redirected to `returnUrl` by Stripe; on failure an error is
   *  returned for the page to display (never expose raw card data). */
  confirm: () => Promise<{ error?: { message?: string; code?: string } }>
}

interface CheckoutElementsBaseProps {
  customerSessionClientSecret?: string
  returnUrl: string
  email?: string
  onReady: (handle: CheckoutElementsHandle) => void
  onStateChange?: (state: { ready: boolean; complete: boolean }) => void
  /** Surfaced when Stripe.js or the Payment Element itself cannot load. */
  onError?: (message: string) => void
}

interface CheckoutElementsClientSecretProps extends CheckoutElementsBaseProps {
  clientSecret: string
  amount?: never
  currency?: never
  setupFutureUsage?: never
  createClientSecret?: never
}

interface CheckoutElementsDeferredProps extends CheckoutElementsBaseProps {
  clientSecret?: never
  amount: number
  currency: string
  /** Must match the PaymentIntent's setup_future_usage (signed-in customers). */
  setupFutureUsage?: 'off_session' | null
  createClientSecret: () => Promise<string>
}

type CheckoutElementsProps = CheckoutElementsClientSecretProps | CheckoutElementsDeferredProps

const UNAVAILABLE = 'Secure payment is unavailable right now — please try again shortly.'

export default function CheckoutElements(props: CheckoutElementsProps) {
  const {
    clientSecret,
    customerSessionClientSecret,
    returnUrl,
    email,
    onReady,
    onStateChange,
    onError,
    amount,
    currency,
  } = props
  const deferred = !clientSecret
  const setupFutureUsage = deferred ? props.setupFutureUsage : undefined
  const containerRef = useRef<HTMLDivElement>(null)
  const [fatal, setFatal] = useState<string | null>(null)
  const stripeRef = useRef<Stripe | null>(null)
  const elementsRef = useRef<StripeElements | null>(null)
  const elRef = useRef<StripePaymentElement | null>(null)
  // Keep callbacks/labels fresh without remounting the Payment Element when a
  // parent re-renders (e.g. React Query polling the combo group).
  const createClientSecret = deferred ? props.createClientSecret : undefined
  const latestRef = useRef({ createClientSecret, returnUrl, email, onReady, onStateChange, onError })
  useEffect(() => {
    latestRef.current = { createClientSecret, returnUrl, email, onReady, onStateChange, onError }
  }, [createClientSecret, returnUrl, email, onReady, onStateChange, onError])

  useEffect(() => {
    let cancelled = false
    const container = containerRef.current
    const isDeferred = !clientSecret
    if (!container || (isDeferred && (amount == null || !currency))) return

    const publishState = (s: { ready: boolean; complete: boolean }) => {
      if (!cancelled) latestRef.current.onStateChange?.(s)
    }
    const publishError = (message: string) => {
      if (cancelled) return
      setFatal(message)
      latestRef.current.onError?.(message)
    }

    const confirmParams = () => ({
      return_url: latestRef.current.returnUrl,
      payment_method_data: {
        // Save new cards in a redisplayable state so they appear as a saved
        // option on the next checkout (Stripe's default, 'unspecified', hides
        // them from the Payment Element).
        allow_redisplay: 'always' as const,
        ...(latestRef.current.email
          ? { billing_details: { email: latestRef.current.email } }
          : {}),
      },
    })

    getStripePromise()
      .then(async (stripe) => {
        if (cancelled) return
        if (!stripe) {
          publishError(UNAVAILABLE)
          return
        }
        stripeRef.current = stripe

        const elements = isDeferred
          ? stripe.elements(
              deferredCheckoutElementsOptions(
                amount as number,
                currency as string,
                setupFutureUsage,
              ),
            )
          : stripe.elements(checkoutElementsOptions(clientSecret as string, customerSessionClientSecret))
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
        paymentElement.on('change', (e) =>
          publishState({ ready: true, complete: Boolean(e.complete) }),
        )
        paymentElement.on('loaderror', (event) => {
          publishError(event?.error?.message || UNAVAILABLE)
        })

        latestRef.current.onReady({
          confirm: async () => {
            const currentStripe = stripeRef.current
            const currentElements = elementsRef.current
            if (!currentStripe || !currentElements) {
              return { error: { message: UNAVAILABLE } }
            }
            try {
              if (isDeferred) {
                // Validate the form first so deferred payment methods (wallets,
                // etc.) can collect whatever they need before the intent exists.
                const submitted = await currentElements.submit()
                if (submitted.error) {
                  return { error: { message: submitted.error.message, code: submitted.error.code } }
                }
                const requestClientSecret = latestRef.current.createClientSecret
                if (!requestClientSecret) {
                  return { error: { message: UNAVAILABLE } }
                }
                let intentClientSecret: string
                try {
                  intentClientSecret = await requestClientSecret()
                } catch (err) {
                  return {
                    error: {
                      message: err instanceof Error && err.message
                        ? err.message
                        : 'Could not start payment. Please try again.',
                    },
                  }
                }
                if (!intentClientSecret) {
                  return { error: { message: 'Could not start payment. Please try again.' } }
                }
                const result = await currentStripe.confirmPayment({
                  elements: currentElements,
                  clientSecret: intentClientSecret,
                  confirmParams: confirmParams(),
                })
                if (result.error) {
                  return { error: { message: result.error.message, code: result.error.code } }
                }
                return {}
              }

              const result = await currentStripe.confirmPayment({
                elements: currentElements,
                confirmParams: confirmParams(),
              })
              // Stripe only returns when confirmation failed (success navigates away).
              if (result.error) {
                return { error: { message: result.error.message, code: result.error.code } }
              }
              return {}
            } catch {
              return { error: { message: 'Payment could not be completed. Please try again.' } }
            }
          },
        })
      })
      .catch(() => {
        publishError(UNAVAILABLE)
      })

    return () => {
      cancelled = true
      elRef.current?.unmount()
      elRef.current?.destroy()
      elRef.current = null
      elementsRef.current = null
      stripeRef.current = null
    }
  }, [clientSecret, customerSessionClientSecret, amount, currency, setupFutureUsage])

  return (
    <div>
      <div
        ref={containerRef}
        className="checkout-payment-element rounded-xl border border-[var(--bv-border)] bg-white p-1"
      />
      {fatal && (
        <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
          {fatal}
        </p>
      )}
    </div>
  )
}
