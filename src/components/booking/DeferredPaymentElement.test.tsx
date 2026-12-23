import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import type { DeferredPaymentElementHandle } from './DeferredPaymentElement'
import DeferredPaymentElement from './DeferredPaymentElement'

const mocks = vi.hoisted(() => ({
  getStripePromise: vi.fn(),
  elements: vi.fn(),
  create: vi.fn(),
  submit: vi.fn(),
  confirmPayment: vi.fn(),
  mount: vi.fn(),
  unmount: vi.fn(),
  destroy: vi.fn(),
  on: vi.fn(),
}))

vi.mock('../../lib/stripe', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/stripe')>()
  return {
    ...actual,
    getStripePromise: (...args: unknown[]) => mocks.getStripePromise(...args),
  }
})

const handlers: Record<string, (event?: unknown) => void> = {}

beforeEach(() => {
  vi.clearAllMocks()
  for (const key of Object.keys(handlers)) delete handlers[key]
  const element = {
    mount: mocks.mount,
    unmount: mocks.unmount,
    destroy: mocks.destroy,
    on: mocks.on.mockImplementation((event: string, handler: (value?: unknown) => void) => {
      handlers[event] = handler
      return element
    }),
  }
  mocks.create.mockReturnValue(element)
  mocks.submit.mockResolvedValue({})
  mocks.confirmPayment.mockResolvedValue({})
  mocks.elements.mockReturnValue({ create: mocks.create, submit: mocks.submit })
  mocks.getStripePromise.mockResolvedValue({
    elements: mocks.elements,
    confirmPayment: mocks.confirmPayment,
  })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

function renderElement(overrides: Partial<Parameters<typeof DeferredPaymentElement>[0]> = {}) {
  let handle: DeferredPaymentElementHandle | null = null
  const onStateChange = vi.fn()
  const result = render(
    <DeferredPaymentElement
      publishableKey="pk_test_backend"
      amountCents={20000}
      currency="USD"
      returnUrl="https://www.travioghana.com/stays/bookings/booking-1?payment=processing"
      email="guest@example.com"
      onReady={(next) => { handle = next }}
      onStateChange={onStateChange}
      {...overrides}
    />,
  )
  return { getHandle: () => handle, onStateChange, result }
}

describe('DeferredPaymentElement', () => {
  it('mounts deferred card fields with a test key without creating a PaymentIntent', async () => {
    const { getHandle, onStateChange } = renderElement()

    await waitFor(() => expect(getHandle()).not.toBeNull())
    expect(mocks.getStripePromise).toHaveBeenCalledWith('pk_test_backend', { requiredMode: 'test' })
    expect(mocks.elements).toHaveBeenCalledWith(expect.objectContaining({
      mode: 'payment',
      amount: 20000,
      currency: 'usd',
      paymentMethodTypes: ['card'],
    }))
    expect(mocks.elements.mock.calls[0][0].clientSecret).toBeUndefined()
    expect(mocks.mount).toHaveBeenCalled()

    act(() => handlers.change?.({ complete: true }))
    expect(onStateChange).toHaveBeenCalledWith({ ready: true, complete: true })
  })

  it('submits card data without server/Stripe confirmation and confirms only when called', async () => {
    const { getHandle } = renderElement()
    await waitFor(() => expect(getHandle()).not.toBeNull())

    expect(await getHandle()!.submit()).toEqual({})
    expect(mocks.submit).toHaveBeenCalledOnce()
    expect(mocks.confirmPayment).not.toHaveBeenCalled()

    expect(await getHandle()!.confirm('pi_test_secret')).toEqual({})
    expect(mocks.confirmPayment).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.objectContaining({ create: expect.any(Function) }),
      clientSecret: 'pi_test_secret',
      confirmParams: expect.objectContaining({
        return_url: 'https://www.travioghana.com/stays/bookings/booking-1?payment=processing',
      }),
    }))
  })

  it('surfaces submit and confirmation errors', async () => {
    mocks.submit.mockResolvedValueOnce({ error: { message: 'Card details incomplete', code: 'incomplete' } })
    mocks.confirmPayment.mockResolvedValueOnce({ error: { message: 'Your card was declined.', code: 'card_declined' } })
    const { getHandle } = renderElement()
    await waitFor(() => expect(getHandle()).not.toBeNull())

    expect(await getHandle()!.submit()).toEqual({
      error: { message: 'Card details incomplete', code: 'incomplete' },
    })
    expect(await getHandle()!.confirm('pi_test_secret')).toEqual({
      error: { message: 'Your card was declined.', code: 'card_declined' },
    })
  })

  it('refuses to mount a live key without loading Stripe', async () => {
    renderElement({ publishableKey: 'pk_live_forbidden' })

    expect(await screen.findByRole('alert')).toHaveTextContent(/test mode only/i)
    expect(mocks.getStripePromise).not.toHaveBeenCalled()
    expect(mocks.mount).not.toHaveBeenCalled()
  })
})
