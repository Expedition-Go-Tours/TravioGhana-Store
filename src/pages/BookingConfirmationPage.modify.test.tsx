/**
 * Booking confirmations are the page customers land on after reserving, so the
 * self-service edit entry point must be visible there — not only inside the
 * dashboard workspace. The server gate (`modify.allowed`) decides when it shows.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  user: { email: 'buyer@example.com' } as { email: string } | null,
  booking: null as Record<string, unknown> | null,
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => h.navigate,
  useParams: () => ({ bookingId: 'b1' }),
  useSearchParams: () => [new URLSearchParams('')],
}))

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ setQueryData: vi.fn() }) }))
vi.mock('canvas-confetti', () => ({ default: vi.fn() }))
vi.mock('../hooks/useAuthUser', () => ({ useAuthUser: () => h.user }))
vi.mock('../context/AuthModalContext', () => ({ useAuthModal: () => ({ openAuth: vi.fn() }) }))
vi.mock('../hooks/useExpeditionBookings', () => {
  const query = () => ({
    data: undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })
  return {
    useExpeditionBookingDetail: () => ({
      data: h.booking,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useBookingBySession: query,
    useBookingByPaypalOrder: query,
  }
})
vi.mock('@/components/shared/OptimizedImage', () => ({ default: () => <img alt="" /> }))
vi.mock('../components/booking/ConfirmationSections', () => ({ default: () => null }))
vi.mock('../components/booking/AddToCalendar', () => ({ default: () => <div>calendar</div> }))

import BookingConfirmationPage from './BookingConfirmationPage'

function booking(overrides: Record<string, unknown> = {}) {
  return {
    id: 'b1',
    bookingNumber: 'TRG-TEST-1',
    status: 'PENDING',
    paymentStatus: 'PENDING',
    paymentTiming: 'later',
    travelDate: '2026-12-21T00:00:00.000Z',
    selectedTime: null,
    travelers: {
      adults: 2,
      children: 0,
      infants: 0,
      phoneNumber: '+14193781584',
      details: [{ name: 'Michael Kuwornu', ageGroup: 'adult' }],
    },
    subtotal: '160',
    discounts: '19.2',
    grossAmount: '140.8',
    currency: 'USD',
    tour: {
      id: 't1',
      title: 'Waterfalls Experience',
      slug: 'waterfalls-experience',
      city: 'Accra',
      country: 'Ghana',
      durationMinutes: 180,
    },
    modify: { allowed: true, pendingPayment: null, deadline: '2026-12-20T00:00:00.000Z' },
    ...overrides,
  }
}

beforeEach(() => {
  h.navigate.mockReset()
  h.user = { email: 'buyer@example.com' }
  h.booking = booking()
})

describe('BookingConfirmationPage modify entry point', () => {
  it('shows Edit trip when the server says the booking is editable', () => {
    render(<BookingConfirmationPage />)

    const button = screen.getByRole('button', { name: 'confirmation.editTrip' })
    fireEvent.click(button)
    expect(h.navigate).toHaveBeenCalledWith('/dashboard/bookings/b1/modify')
  })

  it('shows Review pending change when a top-up is parked', () => {
    h.booking = booking({ modify: { allowed: true, pendingPayment: { changeId: 'change1' } } })
    render(<BookingConfirmationPage />)

    const button = screen.getByRole('button', { name: 'confirmation.reviewPendingChange' })
    fireEvent.click(button)
    expect(h.navigate).toHaveBeenCalledWith('/dashboard/bookings/b1/modify')
  })

  it('hides the entry point for guests and when editing is not allowed', () => {
    h.user = null
    const { unmount } = render(<BookingConfirmationPage />)
    expect(screen.queryByRole('button', { name: /confirmation\.(editTrip|reviewPendingChange)/ })).toBeNull()
    unmount()

    h.user = { email: 'buyer@example.com' }
    h.booking = booking({ modify: { allowed: false } })
    render(<BookingConfirmationPage />)
    expect(screen.queryByRole('button', { name: /confirmation\.(editTrip|reviewPendingChange)/ })).toBeNull()
  })
})
