import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ApiStayBooking } from '../lib/staysApi'
import { ApiError } from '../lib/api'
import StayPaypalReturnPage from './StayPaypalReturnPage'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  promptSignIn: vi.fn(),
  getStayBooking: vi.fn(),
  captureStayPaypal: vi.fn(),
  user: { id: 'user-1', name: 'Test Guest', email: 'guest@example.com' } as
    | { id: string; name: string; email: string }
    | null,
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    useSearchParams: () => [new URLSearchParams(window.location.search)],
  }
})

vi.mock('../hooks/useAuthUser', () => ({ useAuthUser: () => mocks.user }))
vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ promptSignIn: mocks.promptSignIn }),
}))
vi.mock('../lib/staysApi', () => ({
  getStayBooking: (...args: unknown[]) => mocks.getStayBooking(...args),
  captureStayPaypal: (...args: unknown[]) => mocks.captureStayPaypal(...args),
}))
vi.mock('../components/SEO', () => ({ default: () => null }))

const booking = {
  id: 'booking-1',
  bookingNumber: 'TRG-S-1',
  propertyId: 'stay-1',
  propertyName: 'Test Stay',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  guests: 2,
  amount: 200,
  currency: 'USD',
  status: 'NEW',
  paymentStatus: 'PENDING',
} as ApiStayBooking

function setReturnQuery(query: string) {
  window.history.replaceState({}, '', `/stays/payment/paypal/return${query}`)
}

function renderPage() {
  return render(
    <MemoryRouter>
      <StayPaypalReturnPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.user = { id: 'user-1', name: 'Test Guest', email: 'guest@example.com' }
  mocks.getStayBooking.mockResolvedValue(booking)
  mocks.captureStayPaypal.mockResolvedValue({ booking })
  setReturnQuery('?bookingId=booking-1&token=ORDER123&PayerID=PAYER1')
})

describe('StayPaypalReturnPage', () => {
  it('captures once with the PayPal order token only for a verified approval return', async () => {
    const { rerender } = renderPage()

    await waitFor(() =>
      expect(mocks.captureStayPaypal).toHaveBeenCalledWith('booking-1', 'ORDER123'),
    )
    expect(mocks.captureStayPaypal).toHaveBeenCalledOnce()
    expect(mocks.getStayBooking).toHaveBeenCalledWith('booking-1')
    expect(mocks.navigate).toHaveBeenCalledWith(
      '/stays/bookings/booking-1?payment=processing&provider=paypal',
      { replace: true },
    )

    rerender(
      <MemoryRouter>
        <StayPaypalReturnPage />
      </MemoryRouter>,
    )
    expect(mocks.captureStayPaypal).toHaveBeenCalledOnce()
  })

  it('never captures without a booking reference or PayPal token', () => {
    setReturnQuery('?bookingId=booking-1')
    renderPage()

    expect(screen.getByText(/missing payment reference/i)).toBeInTheDocument()
    expect(mocks.getStayBooking).not.toHaveBeenCalled()
    expect(mocks.captureStayPaypal).not.toHaveBeenCalled()
  })

  it('never captures when PayPal returns a cancellation', () => {
    setReturnQuery('?bookingId=booking-1&token=ORDER123&cancel=true')
    renderPage()

    expect(screen.getByText(/paypal payment cancelled/i)).toBeInTheDocument()
    expect(mocks.getStayBooking).not.toHaveBeenCalled()
    expect(mocks.captureStayPaypal).not.toHaveBeenCalled()
  })

  it('never captures without PayPal approval marker', () => {
    setReturnQuery('?bookingId=booking-1&token=ORDER123')
    renderPage()

    expect(screen.getByText(/paypal approval not confirmed/i)).toBeInTheDocument()
    expect(mocks.getStayBooking).not.toHaveBeenCalled()
    expect(mocks.captureStayPaypal).not.toHaveBeenCalled()
  })

  it('preserves the full PayPal return URL when prompting sign-in', () => {
    mocks.user = null
    setReturnQuery('?bookingId=booking-1&token=ORDER123&PayerID=PAYER1')
    renderPage()

    expect(screen.getByText(/sign in to finish this payment/i)).toBeInTheDocument()
    expect(mocks.captureStayPaypal).not.toHaveBeenCalled()
    const signIn = screen.getByRole('button', { name: 'Sign in' })
    signIn.click()
    expect(mocks.promptSignIn).toHaveBeenCalledWith(
      '/stays/payment/paypal/return?bookingId=booking-1&token=ORDER123&PayerID=PAYER1',
    )
  })

  it('skips capture when the booking is already paid', async () => {
    mocks.getStayBooking.mockResolvedValue({ ...booking, paymentStatus: 'SUCCEEDED' })
    renderPage()

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith('/stays/bookings/booking-1', { replace: true }),
    )
    expect(mocks.captureStayPaypal).not.toHaveBeenCalled()
  })

  it('skips capture when the booking is cancelled or refunded', async () => {
    mocks.getStayBooking.mockResolvedValue({ ...booking, status: 'cancelled' })
    renderPage()

    expect(await screen.findByText(/no longer payable/i)).toBeInTheDocument()
    expect(mocks.captureStayPaypal).not.toHaveBeenCalled()
  })

  it('shows the server refusal without navigating', async () => {
    mocks.captureStayPaypal.mockRejectedValueOnce(new Error('PayPal order was not approved.'))
    renderPage()

    expect(await screen.findByText('PayPal order was not approved.')).toBeInTheDocument()
    expect(mocks.navigate).not.toHaveBeenCalled()
  })

  it('prompts sign-in with the return URL on a 401 capture response', async () => {
    mocks.captureStayPaypal.mockRejectedValueOnce(new ApiError('Unauthorized', 401))
    renderPage()

    await waitFor(() =>
      expect(mocks.promptSignIn).toHaveBeenCalledWith(
        '/stays/payment/paypal/return?bookingId=booking-1&token=ORDER123&PayerID=PAYER1',
      ),
    )
    expect(mocks.navigate).not.toHaveBeenCalled()
  })
})
