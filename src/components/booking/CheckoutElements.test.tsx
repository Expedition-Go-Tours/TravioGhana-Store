import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'

const h = vi.hoisted(() => {
  const handlers: Record<string, (event: unknown) => void> = {}
  const paymentElement = {
    mount: vi.fn(),
    on: vi.fn((event: string, cb: (event: unknown) => void) => {
      handlers[event] = cb
    }),
    unmount: vi.fn(),
    destroy: vi.fn(),
  }
  const confirmPayment = vi.fn(async () => ({}))
  const elements = { create: vi.fn(() => paymentElement) }
  const stripe = {
    elements: vi.fn(() => elements),
    confirmPayment,
  }
  const getStripePromise = vi.fn(async () => stripe)
  return { handlers, paymentElement, elements, stripe, getStripePromise }
})

vi.mock('../../lib/stripe', () => ({
  getStripePromise: () => h.getStripePromise(),
}))

import CheckoutElements, { type CheckoutElementsHandle } from './CheckoutElements'

describe('CheckoutElements', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const key of Object.keys(h.handlers)) delete h.handlers[key]
    h.getStripePromise.mockResolvedValue(h.stripe)
  })

  it('publishes readiness/complete state and confirms through Stripe', async () => {
    const onReady = vi.fn()
    const onStateChange = vi.fn()
    render(
      <CheckoutElements
        clientSecret="pi_1_secret_abc"
        returnUrl="https://example.com/return"
        email="guest@example.com"
        onReady={onReady}
        onStateChange={onStateChange}
      />,
    )

    await waitFor(() => expect(h.paymentElement.mount).toHaveBeenCalled())
    act(() => {
      h.handlers.ready({})
      h.handlers.change({ complete: true })
    })
    expect(onStateChange).toHaveBeenCalledWith({ ready: true, complete: false })
    expect(onStateChange).toHaveBeenCalledWith({ ready: true, complete: true })

    const handle = onReady.mock.calls[0][0] as CheckoutElementsHandle
    await handle.confirm()
    expect(h.stripe.confirmPayment).toHaveBeenCalledWith(expect.objectContaining({
      elements: h.elements,
      confirmParams: expect.objectContaining({
        return_url: 'https://example.com/return',
        payment_method_data: expect.objectContaining({
          allow_redisplay: 'always',
          billing_details: { email: 'guest@example.com' },
        }),
      }),
    }))
  })

  it('surfaces an element load failure to the parent checkout', async () => {
    const onError = vi.fn()
    render(
      <CheckoutElements
        clientSecret="pi_1_secret_abc"
        returnUrl="https://example.com/return"
        onReady={vi.fn()}
        onError={onError}
      />,
    )

    await waitFor(() => expect(h.paymentElement.on).toHaveBeenCalled())
    act(() => {
      h.handlers.loaderror({ error: { message: 'The PaymentIntent is not usable.' } })
    })

    expect(onError).toHaveBeenCalledWith('The PaymentIntent is not usable.')
    expect(screen.getByRole('alert')).toHaveTextContent('The PaymentIntent is not usable.')
  })

  it('surfaces a generic error when Stripe.js is unavailable', async () => {
    h.getStripePromise.mockResolvedValueOnce(null as never)
    const onError = vi.fn()
    render(
      <CheckoutElements
        clientSecret="pi_1_secret_abc"
        returnUrl="https://example.com/return"
        onReady={vi.fn()}
        onError={onError}
      />,
    )

    await waitFor(() => expect(onError).toHaveBeenCalledWith(expect.stringMatching(/unavailable/i)))
    expect(screen.getByRole('alert')).toHaveTextContent(/unavailable/i)
  })
})
