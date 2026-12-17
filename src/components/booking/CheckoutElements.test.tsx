import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'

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
  const elements = {
    create: vi.fn((type: string) => {
      void type
      return paymentElement
    }),
    submit: vi.fn().mockResolvedValue({} as {
      error?: { message: string; code?: string }
    }),
  }
  const stripe = {
    elements: vi.fn((options?: Record<string, unknown>) => {
      void options
      return elements
    }),
    confirmPayment: vi.fn(async (options?: Record<string, unknown>) => {
      void options
      return {} as { error?: { message: string; code?: string } }
    }),
  }
  const getStripePromise = vi.fn(async () => stripe)
  return { handlers, paymentElement, elements, stripe, getStripePromise }
})

vi.mock('../../lib/stripe', () => ({
  getStripePromise: () => h.getStripePromise(),
}))

import CheckoutElements, { type CheckoutElementsHandle } from './CheckoutElements'

beforeEach(() => {
  vi.clearAllMocks()
  for (const key of Object.keys(h.handlers)) delete h.handlers[key]
  h.elements.submit.mockReset()
  h.elements.submit.mockResolvedValue({})
  h.stripe.confirmPayment.mockReset()
  h.stripe.confirmPayment.mockResolvedValue({})
  h.getStripePromise.mockReset()
  h.getStripePromise.mockResolvedValue(h.stripe)
})

afterEach(() => {
  cleanup()
})

describe('CheckoutElements — existing clientSecret mode', () => {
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

  it('still confirms a server-created PaymentIntent without creating another one', async () => {
    const onReady = vi.fn()

    render(
      <CheckoutElements
        clientSecret="cs_existing"
        returnUrl="https://example.com/return"
        onReady={onReady}
      />,
    )

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))
    expect(h.stripe.elements.mock.calls[0][0]).toMatchObject({ clientSecret: 'cs_existing' })

    const handle = onReady.mock.calls[0][0] as CheckoutElementsHandle
    const result = await handle.confirm()

    expect(result).toEqual({})
    expect(h.elements.submit).not.toHaveBeenCalled()
    expect(h.stripe.confirmPayment).toHaveBeenCalledWith({
      elements: h.elements,
      confirmParams: {
        return_url: 'https://example.com/return',
        payment_method_data: { allow_redisplay: 'always' },
      },
    })
  })
})

describe('CheckoutElements — deferred Payment Element', () => {
  it('mounts without a clientSecret and only creates + confirms the intent when confirm() runs', async () => {
    const createClientSecret = vi.fn().mockResolvedValue('cs_created')
    const onReady = vi.fn()

    render(
      <CheckoutElements
        amount={16000}
        currency="usd"
        setupFutureUsage="off_session"
        createClientSecret={createClientSecret}
        returnUrl="https://example.com/confirmation"
        email="buyer@example.com"
        onReady={onReady}
      />,
    )

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))
    // Merely mounting the payment step never creates a PaymentIntent.
    expect(createClientSecret).not.toHaveBeenCalled()
    expect(h.elements.submit).not.toHaveBeenCalled()
    expect(h.stripe.confirmPayment).not.toHaveBeenCalled()

    const options = h.stripe.elements.mock.calls[0][0] ?? {}
    expect(options).toMatchObject({
      mode: 'payment',
      amount: 16000,
      currency: 'usd',
      setupFutureUsage: 'off_session',
    })
    expect(options).not.toHaveProperty('clientSecret')

    const handle = onReady.mock.calls[0][0] as CheckoutElementsHandle
    const result = await handle.confirm()

    expect(result).toEqual({})
    expect(h.elements.submit).toHaveBeenCalledTimes(1)
    expect(createClientSecret).toHaveBeenCalledTimes(1)
    expect(h.elements.submit.mock.invocationCallOrder[0]).toBeLessThan(
      createClientSecret.mock.invocationCallOrder[0],
    )
    expect(h.stripe.confirmPayment).toHaveBeenCalledWith({
      elements: h.elements,
      clientSecret: 'cs_created',
      confirmParams: {
        return_url: 'https://example.com/confirmation',
        payment_method_data: {
          allow_redisplay: 'always',
          billing_details: { email: 'buyer@example.com' },
        },
      },
    })
  })

  it('never creates an intent when payment-element validation fails', async () => {
    h.elements.submit.mockResolvedValue({
      error: { message: 'Your card details are incomplete.', code: 'incomplete' },
    })
    const createClientSecret = vi.fn().mockResolvedValue('cs_created')
    const onReady = vi.fn()

    render(
      <CheckoutElements
        amount={16000}
        currency="usd"
        createClientSecret={createClientSecret}
        returnUrl="https://example.com/confirmation"
        onReady={onReady}
      />,
    )

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))
    const handle = onReady.mock.calls[0][0] as CheckoutElementsHandle
    const result = await handle.confirm()

    expect(result.error?.message).toBe('Your card details are incomplete.')
    expect(createClientSecret).not.toHaveBeenCalled()
    expect(h.stripe.confirmPayment).not.toHaveBeenCalled()
  })

  it('surfaces a failed intent creation without confirming payment', async () => {
    const createClientSecret = vi.fn().mockRejectedValue(new Error('Payment could not be started.'))
    const onReady = vi.fn()

    render(
      <CheckoutElements
        amount={16000}
        currency="usd"
        createClientSecret={createClientSecret}
        returnUrl="https://example.com/confirmation"
        onReady={onReady}
      />,
    )

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))
    const handle = onReady.mock.calls[0][0] as CheckoutElementsHandle
    const result = await handle.confirm()

    expect(result.error?.message).toBe('Payment could not be started.')
    expect(h.stripe.confirmPayment).not.toHaveBeenCalled()
  })

  it('keeps the mounted element across parent re-renders (e.g. group polling)', async () => {
    const onReady = vi.fn()
    const createClientSecret = vi.fn().mockResolvedValue('cs_created')
    const { rerender } = render(
      <CheckoutElements
        amount={16000}
        currency="usd"
        createClientSecret={createClientSecret}
        returnUrl="https://example.com/confirmation"
        email="a@example.com"
        onReady={onReady}
      />,
    )

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))
    rerender(
      <CheckoutElements
        amount={16000}
        currency="usd"
        createClientSecret={createClientSecret}
        returnUrl="https://example.com/confirmation"
        email="b@example.com"
        onReady={onReady}
      />,
    )

    expect(h.stripe.elements).toHaveBeenCalledTimes(1)
    expect(h.elements.create).toHaveBeenCalledTimes(1)
  })
})
