import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import type { CheckoutElementsHandle } from './CheckoutElements'
import CheckoutElements from './CheckoutElements'

const mocks = vi.hoisted(() => ({
  getStripePromise: vi.fn(),
  confirmPayment: vi.fn(),
  createElement: vi.fn(),
  mount: vi.fn(),
  unmount: vi.fn(),
  destroy: vi.fn(),
  on: vi.fn(),
  elements: vi.fn(),
}))

vi.mock('../../lib/stripe', () => ({
  getStripePromise: (...args: unknown[]) => mocks.getStripePromise(...args),
}))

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
  mocks.createElement.mockReturnValue(element)
  mocks.elements.mockReturnValue({ create: mocks.createElement })
  mocks.getStripePromise.mockResolvedValue({
    elements: mocks.elements,
    confirmPayment: mocks.confirmPayment,
  })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

function renderElements(overrides: Partial<Parameters<typeof CheckoutElements>[0]> = {}) {
  let handle: CheckoutElementsHandle | null = null
  const onStateChange = vi.fn()
  render(
    <CheckoutElements
      clientSecret="pi_secret_test"
      publishableKey="pk_test_backend"
      returnUrl="https://www.travioghana.com/stays/bookings/booking-1?payment=processing"
      email="guest@example.com"
      onReady={(next) => { handle = next }}
      onStateChange={onStateChange}
      {...overrides}
    />,
  )
  return { getHandle: () => handle, onStateChange }
}

describe('CheckoutElements', () => {
  it('loads Stripe with the backend publishable key and confirms the payment', async () => {
    mocks.confirmPayment.mockResolvedValue({})
    const { getHandle, onStateChange } = renderElements()

    await waitFor(() => expect(getHandle()).not.toBeNull())
    expect(mocks.getStripePromise).toHaveBeenCalledWith('pk_test_backend')
    expect(mocks.mount).toHaveBeenCalled()

    act(() => handlers.change?.({ complete: true }))
    expect(onStateChange).toHaveBeenCalledWith({ ready: true, complete: true })

    const result = await getHandle()!.confirm()
    expect(result).toEqual({})
    expect(mocks.confirmPayment).toHaveBeenCalledWith(expect.objectContaining({
      confirmParams: expect.objectContaining({
        return_url: 'https://www.travioghana.com/stays/bookings/booking-1?payment=processing',
      }),
    }))
  })

  it('returns the Stripe confirmation error message', async () => {
    mocks.confirmPayment.mockResolvedValue({
      error: { message: 'Your card was declined.', code: 'card_declined' },
    })
    const { getHandle } = renderElements()
    await waitFor(() => expect(getHandle()).not.toBeNull())

    expect(await getHandle()!.confirm()).toEqual({
      error: { message: 'Your card was declined.', code: 'card_declined' },
    })
  })

  it('surfaces thrown confirmation errors instead of hiding them', async () => {
    mocks.confirmPayment.mockRejectedValue(new Error('Stripe key mode mismatch'))
    const { getHandle } = renderElements()
    await waitFor(() => expect(getHandle()).not.toBeNull())

    expect(await getHandle()!.confirm()).toEqual({
      error: { message: 'Stripe key mode mismatch' },
    })
  })

  it('shows the Payment Element load error and resets ready state', async () => {
    const { getHandle, onStateChange } = renderElements()
    await waitFor(() => expect(getHandle()).not.toBeNull())

    act(() => handlers.loaderror?.({ error: { message: 'Invalid API Key provided' } }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid API Key provided')
    expect(onStateChange).toHaveBeenCalledWith({ ready: false, complete: false })
  })
})
