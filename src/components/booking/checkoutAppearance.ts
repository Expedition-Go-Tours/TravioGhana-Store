import type {
  StripeElementsOptionsClientSecret,
  StripeElementsOptionsMode,
} from '@stripe/stripe-js'

/**
 * Single source of truth for the Stripe Payment Element appearance. Values
 * mirror the storefront design tokens (bookingTheme.css / index.css) so the
 * Stripe iframe feels native to the checkout page instead of like a demo.
 */
function checkoutAppearance(): NonNullable<StripeElementsOptionsClientSecret['appearance']> {
  return {
    theme: 'stripe',
    labels: 'floating',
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
  }
}

function checkoutFonts(): NonNullable<StripeElementsOptionsClientSecret['fonts']> {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  // Fonts are served from our own origin (copied to /public/fonts) so the
  // Payment Element iframe can load the brand typefaces.
  return [{ cssSrc: `${origin}/fonts/checkout-fonts.css` }]
}

export function checkoutElementsOptions(
  clientSecret: string,
  customerSessionClientSecret?: string,
): StripeElementsOptionsClientSecret {
  return {
    clientSecret,
    // Required for the Payment Element to list the customer's saved cards.
    ...(customerSessionClientSecret ? { customerSessionClientSecret } : {}),
    appearance: checkoutAppearance(),
    fonts: checkoutFonts(),
  }
}

/**
 * Deferred-intent Elements options: mounts the Payment Element with no
 * PaymentIntent on the server. The caller creates/confirms the intent only
 * after the customer completes the form and explicitly clicks Pay.
 */
export function deferredCheckoutElementsOptions(
  amountCents: number,
  currency: string,
): StripeElementsOptionsMode {
  return {
    mode: 'payment',
    amount: Math.max(0, Math.round(amountCents)),
    currency: currency.toLowerCase(),
    paymentMethodTypes: ['card'],
    appearance: checkoutAppearance(),
    fonts: checkoutFonts(),
  }
}
