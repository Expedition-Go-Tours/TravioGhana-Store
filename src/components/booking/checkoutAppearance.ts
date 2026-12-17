import type { StripeElementsOptionsClientSecret, StripeElementsOptionsMode } from '@stripe/stripe-js'

/**
 * Single source of truth for the Stripe Payment Element appearance. Values
 * mirror the storefront design tokens (bookingTheme.css / index.css) so the
 * Stripe iframe feels native to the checkout page instead of like a demo.
 */
function sharedCheckoutElementsOptions() {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return {
    appearance: {
      theme: 'stripe' as const,
      labels: 'floating' as const,
      variables: {
        colorPrimary: '#16a34a',
        colorPrimaryText: '#ffffff',
        colorText: '#101828',
        colorTextSecondary: '#667085',
        colorDanger: '#dc2626',
        colorBackground: '#ffffff',
        fontFamily: '"DM Sans", "Manrope", sans-serif',
        fontSizeBase: '15px',
        borderRadius: '10px',
        spacingUnit: '3px',
        focusBoxShadow: 'none',
      },
      rules: {
        '.Input': { backgroundColor: '#ffffff' },
        '.Input:focus': { borderColor: '#c2c8d1' },
        '.Tab, .Input, .Block': { boxShadow: 'none' },
        '.Tab:hover': { color: '#101828' },
        '.Label': { color: '#344054' },
      },
    },
    // Fonts are served from our own origin (copied to /public/fonts) so the
    // Payment Element iframe can load the brand typefaces.
    fonts: [{ cssSrc: `${origin}/fonts/checkout-fonts.css` }],
  }
}

/** Existing Payment Element flow for a server-created PaymentIntent/SetupIntent. */
export function checkoutElementsOptions(
  clientSecret: string,
  customerSessionClientSecret?: string,
): StripeElementsOptionsClientSecret {
  return {
    clientSecret,
    // Required for the Payment Element to list the customer's saved cards.
    ...(customerSessionClientSecret ? { customerSessionClientSecret } : {}),
    ...sharedCheckoutElementsOptions(),
  }
}

/**
 * Deferred Payment Element flow: mount the Payment Element without a
 * PaymentIntent client secret. The server creates (or reuses) the intent only
 * after the customer submits the payment form, then the client confirms it with
 * the returned client secret.
 */
export function deferredCheckoutElementsOptions(
  amount: number,
  currency: string,
  setupFutureUsage?: 'off_session' | null,
): StripeElementsOptionsMode {
  return {
    mode: 'payment',
    amount,
    currency,
    // Must match the PaymentIntent's setup_future_usage when one is attached
    // to a Stripe customer, otherwise Stripe.js rejects the mismatch.
    ...(setupFutureUsage ? { setupFutureUsage } : {}),
    ...sharedCheckoutElementsOptions(),
  }
}
