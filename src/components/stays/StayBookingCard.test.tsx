import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ApiStayBooking } from '../../lib/staysApi'
import StayBookingCard from './StayBookingCard'

const booking: ApiStayBooking = {
  id: 'booking-1',
  bookingNumber: 'TRG-S-123',
  propertyId: 'prop-1',
  propertyName: 'Test Stay',
  roomName: 'Deluxe Suite',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  guests: 2,
  adults: 2,
  amount: 400,
  currency: 'USD',
  status: 'Confirmed',
  paymentStatus: 'SUCCEEDED',
  paymentTiming: 'now',
  payment: {
    id: 'pay-1',
    provider: 'STRIPE',
    status: 'SUCCEEDED',
    amount: 400,
    currency: 'USD',
  },
}

describe('StayBookingCard', () => {
  it('shows a single paid status for a confirmed paid booking', () => {
    render(
      <MemoryRouter>
        <StayBookingCard booking={booking} />
      </MemoryRouter>,
    )

    expect(screen.getByText('Confirmed')).toBeInTheDocument()
    expect(screen.getAllByText('Paid')).toHaveLength(1)
    expect(screen.getByText('Card (Stripe)')).toBeInTheDocument()
  })

  it('shows one cancelled status without repeating payment cancellation', () => {
    render(
      <MemoryRouter>
        <StayBookingCard
          booking={{ ...booking, status: 'cancelled', paymentStatus: 'CANCELLED' }}
        />
      </MemoryRouter>,
    )

    expect(screen.getAllByText('Cancelled')).toHaveLength(1)
    expect(screen.queryByText('Payment cancelled')).not.toBeInTheDocument()
    expect(screen.queryByText('Payment failed')).not.toBeInTheDocument()
  })

  it('shows a payment failure once on an active booking', () => {
    render(
      <MemoryRouter>
        <StayBookingCard
          booking={{ ...booking, status: 'Pending', paymentStatus: 'FAILED' }}
        />
      </MemoryRouter>,
    )

    expect(screen.getAllByText('Payment failed')).toHaveLength(1)
    expect(screen.getByText('Pending')).toBeInTheDocument()
  })
})
