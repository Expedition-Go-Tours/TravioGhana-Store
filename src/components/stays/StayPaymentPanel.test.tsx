import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ApiStayBooking } from '../../lib/staysApi'
import StayPaymentPanel from './StayPaymentPanel'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  promptSignIn: vi.fn(),
  confirm: vi.fn(),
  assign: vi.fn(),
  createStayPaymentIntent: vi.fn(),
  createStayPaypalOrder: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('../../lib/staysApi', () => ({
  createStayPaymentIntent: (...args: unknown[]) => mocks.createStayPaymentIntent(...args),
  createStayPaypalOrder: (...args: unknown[]) => mocks.createStayPaypalOrder(...args),
}))

vi.mock('../booking/CheckoutElements', () => ({
  default: ({
    clientSecret,
    publishableKey,
    returnUrl,
    email,
    onReady,
  }: {
    clientSecret: string
    publishableKey?: string | null
    returnUrl: string
    email?: string
    onReady: (handle: { confirm: () => Promise<{ error?: { message?: string } }> }) => void
  }) => (
    <div
      data-testid="checkout-elements"
      data-secret={clientSecret}
      data-publishable-key={publishableKey || ''}
      data-return-url={returnUrl}
      data-email={email || ''}
    >
      <button type="button" onClick={() => onReady({ confirm: mocks.confirm })}>
        Mock card ready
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
  mocks.confirm.mockResolvedValue({})
  mocks.createStayPaymentIntent.mockResolvedValue({
    clientSecret: 'pi_secret_1',
    publishableKey: 'pk_test_stays',
  })
  mocks.createStayPaypalOrder.mockResolvedValue({
    approvalUrl: 'https://www.paypal.com/checkoutnow?token=ORDER123',
  })
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      origin: 'https://www.travioghana.com',
      assign: mocks.assign,
    },
  })
})

afterEach(() => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation,
  })
})

describe('StayPaymentPanel', () => {
  it('renders tour-style Card and PayPal radio options and starts the card intent', async () => {
    render(<StayPaymentPanel booking={booking} checkout />)

    expect(screen.getByText('Choose payment method')).toBeInTheDocument()
    const cardRadio = screen.getByRole('radio', { name: /Credit or Debit Card/ })
    const paypalRadio = screen.getByRole('radio', { name: /PayPal/ })
    expect(cardRadio).toBeChecked()
    expect(paypalRadio).not.toBeChecked()

    await waitFor(() =>
      expect(mocks.createStayPaymentIntent).toHaveBeenCalledWith('booking-1'),
    )
    expect(await screen.findByTestId('checkout-elements')).toHaveAttribute(
      'data-secret',
      'pi_secret_1',
    )
    expect(screen.getByTestId('checkout-elements')).toHaveAttribute(
      'data-publishable-key',
      'pk_test_stays',
    )
    expect(screen.getByTestId('checkout-elements')).toHaveAttribute(
      'data-return-url',
      'https://www.travioghana.com/stays/bookings/booking-1?payment=processing&provider=stripe',
    )

    const complete = screen.getByRole('button', { name: 'Complete booking' })
    expect(complete).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))
    expect(complete).toBeEnabled()
    fireEvent.click(complete)

    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledOnce())
    expect(mocks.navigate).toHaveBeenCalledWith(
      '/stays/bookings/booking-1?payment=processing&provider=stripe',
    )
  })

  it('switches to PayPal without card fields and only redirects after the PayPal button is clicked', async () => {
    render(<StayPaymentPanel booking={booking} checkout />)
    expect(await screen.findByTestId('checkout-elements')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))

    expect(screen.queryByTestId('checkout-elements')).not.toBeInTheDocument()
    expect(screen.getByText('Continue with PayPal')).toBeInTheDocument()
    expect(mocks.createStayPaypalOrder).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' }))

    await waitFor(() =>
      expect(mocks.createStayPaypalOrder).toHaveBeenCalledWith('booking-1'),
    )
    expect(mocks.assign).toHaveBeenCalledWith(
      'https://www.paypal.com/checkoutnow?token=ORDER123',
    )
  })

  it('shows a PayPal error and keeps the action retryable', async () => {
    mocks.createStayPaypalOrder.mockRejectedValueOnce(new Error('PayPal is unavailable'))
    render(<StayPaymentPanel booking={booking} />)

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('PayPal is unavailable')
    expect(screen.queryByTestId('checkout-elements')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pay with PayPal — $200.00' })).toBeEnabled()
  })

  it('shows a card error and retries the payment intent', async () => {
    mocks.createStayPaymentIntent.mockRejectedValueOnce(new Error('Stripe is unavailable'))
    render(<StayPaymentPanel booking={booking} checkout />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Stripe is unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Try card payment again' }))

    await waitFor(() => expect(mocks.createStayPaymentIntent).toHaveBeenCalledTimes(2))
    expect(await screen.findByTestId('checkout-elements')).toHaveAttribute(
      'data-secret',
      'pi_secret_1',
    )
  })

  it('switching back to Card reuses the loaded secret and resets the Stripe readiness gate', async () => {
    render(<StayPaymentPanel booking={booking} />)
    expect(await screen.findByTestId('checkout-elements')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mock card ready' }))

    fireEvent.click(screen.getByRole('radio', { name: /PayPal/ }))
    fireEvent.click(screen.getByRole('radio', { name: /Credit or Debit Card/ }))

    expect(await screen.findByTestId('checkout-elements')).toHaveAttribute(
      'data-secret',
      'pi_secret_1',
    )
    expect(screen.getByRole('button', { name: 'Pay $200.00' })).toBeDisabled()
    expect(mocks.createStayPaymentIntent).toHaveBeenCalledOnce()
  })
})
