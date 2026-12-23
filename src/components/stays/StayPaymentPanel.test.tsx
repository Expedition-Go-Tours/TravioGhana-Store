import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ApiStayBooking } from '../../lib/staysApi'
import type { PaymentCapabilities } from '../../hooks/useExpeditionBookings'
import StayPaymentPanel from './StayPaymentPanel'

const defaultCapabilities: PaymentCapabilities = {
  stripe: {
    available: true,
    mode: 'test',
    publishableKey: 'pk_test_stays',
  },
  paypal: {
    available: true,
    reason: null,
    currencies: ['USD'],
    mode: 'sandbox',
  },
}

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  promptSignIn: vi.fn(),
  submit: vi.fn(),
  confirm: vi.fn(),
  assign: vi.fn(),
  createStayPaymentIntent: vi.fn(),
  createStayPaypalOrder: vi.fn(),
  toastSuccess: vi.fn(),
  refetch: vi.fn(),
  capabilities: {
    data: undefined as PaymentCapabilities | undefined,
    isLoading: false,
    isError: false,
    refetch: (...args: unknown[]) => mocks.refetch(...args),
  },
}))

vi.mock('../../lib/staysApi', () => ({
  createStayPaymentIntent: (...args: unknown[]) => mocks.createStayPaymentIntent(...args),
  createStayPaypalOrder: (...args: unknown[]) => mocks.createStayPaypalOrder(...args),
}))

vi.mock('../../hooks/useExpeditionBookings', () => ({
  usePaymentCapabilities: () => mocks.capabilities,
}))

vi.mock('../booking/DeferredPaymentElement', () => ({
  default: ({
    publishableKey,
    amountCents,
    currency,
    onReady,
    onStateChange,
  }: {
    publishableKey: string
    amountCents: number
    currency: string
    onReady: (handle: {
      submit: () => Promise<{ error?: { message?: string } }>
      confirm: (clientSecret: string) => Promise<{ error?: { message?: string } }>
    }) => void
    onStateChange?: (state: { ready: boolean; complete: boolean }) => void
  }) => (
    <div
      data-testid="deferred-payment-element"
      data-publishable-key={publishableKey}
      data-amount-cents={amountCents}
      data-currency={currency}
    >
      <button
        type="button"
        onClick={() => {
          onReady({ submit: mocks.submit, confirm: mocks.confirm })
          onStateChange?.({ ready: true, complete: false })
        }}
      >
        Mock card ready
      </button>
      <button
        type="button"
        onClick={() => onStateChange?.({ ready: true, complete: true })}
      >
        Mock card complete
      </button>
    </div>
  ),
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => mocks.navigate }
})

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ promptSignIn: mocks.promptSignIn }),
}))

vi.mock('sonner', () => ({
  toast: { success: (...args: unknown[]) => mocks.toastSuccess(...args), error: vi.fn() },
}))

const booking = {
  id: 'booking-1',
  bookingNumber: 'TRG-S-1',
  propertyId: 'stay-1',
  propertyName: 'Test Stay',
  guestName: 'Test Guest',
  guestEmail: 'guest@example.com',
  guestPhone: '+233241234567',
  roomId: 'room-1',
  roomName: 'Standard Room',
  ratePlanId: 'plan-1',
  ratePlanName: 'Flexible rate',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  guests: 2,
  amount: 200,
  currency: 'USD',
  status: 'NEW',
  paymentStatus: 'PENDING',
  paymentTiming: 'now',
} as ApiStayBooking

const originalLocation = window.location

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('VITE_STRIPE_PUBLISHABLE_KEY', 'pk_test_stays')
  mocks.capabilities.data = defaultCapabilities
  mocks.capabilities.isLoading = false
  mocks.capabilities.isError = false
  mocks.submit.mockResolvedValue({})
  mocks.confirm.mockResolvedValue({})
  mocks.createStayPaymentIntent.mockResolvedValue({
    clientSecret: 'pi_test_secret_1',
    publishableKey: 'pk_test_stays',
  })
  mocks.createStayPaypalOrder.mockResolvedValue({
    approvalUrl: 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER123',
  })
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      origin: 'https://www.travioghana.com',
      assign: mocks.assign,
      pathname: '/stays/test-stay/book',
      search: '',
    },
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation,
  })
})

describe('StayPaymentPanel', () => {
  it('mounts test-mode card fields without creating a PaymentIntent or PayPal order', async () => {
    render(<StayPaymentPanel booking={booking} checkout />)

    expect(screen.getByText('Choose payment method')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Credit or Debit Card/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /PayPal/ })).not.toBeChecked()

    const element = screen.getByTestId('deferred-payment-element')
    expect(element).toHaveAttribute('data-publishable-key', 'pk_test_stays')
    expect(element).toHaveAttribute('data-amount-cents', '20000')
    expect(element).toHaveAttribute('data-currency', 'USD')
    expect(mocks.createStayPaymentIntent).not.toHaveBeenCalled()
    expect(mocks.createStayPaypalOrder).not.toHaveBeenCalled()

    // Card entry alone still must not create anything server-side.
    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))
    expect(screen.getByRole('button', { name: 'Complete booking' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Mock card complete' }))
    expect(screen.getByRole('button', { name: 'Complete booking' })).toBeEnabled()
    expect(mocks.createStayPaymentIntent).not.toHaveBeenCalled()
  })

  it('creates the intent only after card details are complete and Pay is clicked', async () => {
    render(<StayPaymentPanel booking={booking} checkout />)

    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mock card complete' }))
    mocks.createStayPaymentIntent.mockClear()
    mockOrder()
    fireEvent.click(screen.getByRole('button', { name: 'Complete booking' }))

    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledWith('pi_test_secret_1'))
    expect(mocks.submit).toHaveBeenCalledOnce()
    expect(mocks.createStayPaymentIntent).toHaveBeenCalledOnce()
    expect(mocks.createStayPaymentIntent).toHaveBeenCalledWith(
      'booking-1',
      expect.stringContaining(':intent'),
    )
    expect(mocks.submit.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.createStayPaymentIntent.mock.invocationCallOrder[0],
    )
    expect(mocks.createStayPaymentIntent.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.confirm.mock.invocationCallOrder[0],
    )
    expect(mocks.navigate).toHaveBeenCalledWith(
      '/stays/bookings/booking-1?payment=processing&provider=stripe',
    )
  })

  it('does not create an intent on method switching and keeps PayPal on click', async () => {
    render(<StayPaymentPanel booking={booking} checkout />)

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))
    expect(screen.queryByTestId('deferred-payment-element')).not.toBeInTheDocument()
    expect(screen.getByText('Continue with PayPal')).toBeInTheDocument()
    expect(mocks.createStayPaypalOrder).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('radio', { name: /Credit or Debit Card/ }))
    expect(await screen.findByTestId('deferred-payment-element')).toBeInTheDocument()
    expect(mocks.createStayPaymentIntent).not.toHaveBeenCalled()
    expect(mocks.createStayPaypalOrder).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' }))
    await waitFor(() =>
      expect(mocks.createStayPaypalOrder).toHaveBeenCalledWith(
        'booking-1',
        expect.stringContaining(':paypal'),
      ),
    )
    expect(mocks.assign).toHaveBeenCalledWith(
      'https://www.sandbox.paypal.com/checkoutnow?token=ORDER123',
    )
  })

  it('rejects a live Stripe publishable key from the server before confirming', async () => {
    mocks.createStayPaymentIntent.mockResolvedValue({
      clientSecret: 'pi_live_secret',
      publishableKey: 'pk_live_stays',
    })
    render(<StayPaymentPanel booking={booking} checkout />)

    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mock card complete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Complete booking' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/live key/i)
    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(mocks.navigate).not.toHaveBeenCalled()
  })

  it('does not render Stripe/PayPal when capabilities expose live mode only', () => {
    mocks.capabilities.data = {
      stripe: { available: true, mode: 'live' },
      paypal: {
        available: true,
        reason: null,
        currencies: ['USD'],
        mode: 'live',
      },
    }
    render(<StayPaymentPanel booking={booking} checkout />)

    expect(screen.queryByTestId('deferred-payment-element')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /PayPal/ })).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/test-mode payments are not available/i)
    expect(mocks.createStayPaymentIntent).not.toHaveBeenCalled()
    expect(mocks.createStayPaypalOrder).not.toHaveBeenCalled()
  })

  it('hides PayPal while capabilities report live mode but still offers Stripe test mode', () => {
    mocks.capabilities.data = {
      ...defaultCapabilities,
      paypal: { ...defaultCapabilities.paypal, mode: 'live' },
    }
    render(<StayPaymentPanel booking={booking} checkout />)

    expect(screen.getByTestId('deferred-payment-element')).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /PayPal/ })).not.toBeInTheDocument()
  })

  it('refuses a non-sandbox PayPal approval URL without redirecting', async () => {
    mocks.createStayPaypalOrder.mockResolvedValueOnce({
      approvalUrl: 'https://www.paypal.com/checkoutnow?token=ORDER-LIVE',
    })
    render(<StayPaymentPanel booking={booking} />)

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/non-sandbox/i)
    expect(mocks.assign).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' })).toBeEnabled()
  })

  it('guards PayPal against a rapid double click before redirecting', async () => {
    let resolveOrder: (value: { approvalUrl: string }) => void = () => {}
    mocks.createStayPaypalOrder.mockImplementationOnce(
      () => new Promise((resolve) => { resolveOrder = resolve }),
    )
    render(<StayPaymentPanel booking={booking} />)

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))
    const payButton = screen.getByRole('button', { name: 'Pay with PayPal — $200.00' })
    fireEvent.click(payButton)
    fireEvent.click(payButton)

    expect(mocks.createStayPaypalOrder).toHaveBeenCalledOnce()
    resolveOrder({ approvalUrl: 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER123' })
    await waitFor(() => expect(mocks.assign).toHaveBeenCalledOnce())
  })

  it('guards Stripe against a rapid double click and reuses the intent on retry', async () => {
    let resolveIntent: (value: { clientSecret: string; publishableKey: string }) => void = () => {}
    mocks.createStayPaymentIntent.mockImplementationOnce(
      () => new Promise((resolve) => { resolveIntent = resolve }),
    )
    render(<StayPaymentPanel booking={booking} checkout />)

    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mock card complete' }))
    const payButton = screen.getByRole('button', { name: 'Complete booking' })
    fireEvent.click(payButton)
    fireEvent.click(payButton)

    await waitFor(() => expect(mocks.createStayPaymentIntent).toHaveBeenCalledOnce())
    resolveIntent({ clientSecret: 'pi_test_secret_1', publishableKey: 'pk_test_stays' })
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledOnce())
    expect(mocks.submit).toHaveBeenCalledOnce()
  })

  it('reuses the created test intent when a declined card is retried', async () => {
    mocks.confirm
      .mockResolvedValueOnce({ error: { message: 'Your card was declined.' } })
      .mockResolvedValueOnce({})
    render(<StayPaymentPanel booking={booking} checkout />)

    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mock card complete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Complete booking' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Your card was declined.')
    expect(mocks.createStayPaymentIntent).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Complete booking' }))

    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledTimes(2))
    expect(mocks.confirm).toHaveBeenLastCalledWith('pi_test_secret_1')
    expect(mocks.createStayPaymentIntent).toHaveBeenCalledOnce()
  })

  it('shows a PayPal error and keeps the action retryable', async () => {
    mocks.createStayPaypalOrder.mockRejectedValueOnce(new Error('PayPal is unavailable'))
    render(<StayPaymentPanel booking={booking} />)

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('PayPal is unavailable')
    expect(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' })).toBeEnabled()
  })

  it('stops before creating an intent when card validation fails', async () => {
    mocks.submit.mockResolvedValueOnce({ error: { message: 'Your card number is incomplete.' } })
    render(<StayPaymentPanel booking={booking} checkout />)

    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mock card complete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Complete booking' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Your card number is incomplete.')
    expect(mocks.createStayPaymentIntent).not.toHaveBeenCalled()
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('shows a card error and does not unlock payment on a refunded booking', () => {
    const { rerender } = render(<StayPaymentPanel booking={booking} checkout />)
    rerender(
      <StayPaymentPanel
        booking={{ ...booking, paymentStatus: 'REFUNDED' }}
        checkout
      />,
    )
    expect(screen.getByText(/has been refunded/i)).toBeInTheDocument()
    expect(screen.queryByTestId('deferred-payment-element')).not.toBeInTheDocument()
  })
})

function mockOrder() {
  mocks.submit.mockResolvedValue({})
  mocks.confirm.mockResolvedValue({})
  mocks.createStayPaymentIntent.mockResolvedValue({
    clientSecret: 'pi_test_secret_1',
    publishableKey: 'pk_test_stays',
  })
}
