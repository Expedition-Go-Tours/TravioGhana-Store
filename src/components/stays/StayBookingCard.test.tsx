import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ApiStayBooking } from '../../lib/staysApi'
import StayBookingCard from './StayBookingCard'

const booking: ApiStayBooking = {
  id: 'booking-1',
  bookingNumber: 'TRG-S-123',
  propertyId: 'prop-1',
  propertyName: 'Test Stay',
  propertyAddress: '1 Test Road, Accra',
  propertyCoverPhoto: 'https://cdn.example/cover.jpg',
  guestName: 'Ama Mensah',
  guestEmail: 'ama@example.com',
  guestPhone: '+233 24 123 4567',
  roomName: 'Deluxe Suite',
  ratePlanName: 'Flexible rate',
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
  specialRequests: 'High floor please',
  cancellationPolicy: { cancellation: 'Free cancellation', freeCancellationHours: 24 },
  createdAt: '2026-12-01T09:00:00.000Z',
  payment: {
    id: 'pay-1',
    provider: 'STRIPE',
    status: 'SUCCEEDED',
    amount: 400,
    currency: 'USD',
    paidAt: '2026-12-01T10:00:00.000Z',
  },
}

function renderCard(overrides: Partial<ApiStayBooking> = {}) {
  return render(
    <MemoryRouter>
      <StayBookingCard booking={{ ...booking, ...overrides }} />
    </MemoryRouter>,
  )
}

describe('StayBookingCard', () => {
  it('shows a confirmed paid booking with a single Paid indicator', () => {
    renderCard()

    expect(screen.getByText('Confirmed')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Paid' })).toBeInTheDocument()
    expect(screen.queryByText('Paid')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Test Stay cover photo' })).toHaveAttribute(
      'src',
      'https://cdn.example/cover.jpg',
    )
    expect(screen.getByText('20–22 Dec 2026')).toBeInTheDocument()
  })

  it('shows one cancelled status without repeating payment cancellation', () => {
    renderCard({ status: 'cancelled', paymentStatus: 'CANCELLED' })

    expect(screen.getAllByText('Cancelled')).toHaveLength(1)
    expect(screen.queryByText('Payment cancelled')).not.toBeInTheDocument()
    expect(screen.queryByText('Payment failed')).not.toBeInTheDocument()
  })

  it('shows a payment failure once on an active booking', () => {
    renderCard({ status: 'Pending', paymentStatus: 'FAILED' })

    expect(screen.getAllByText('Payment failed')).toHaveLength(1)
    expect(screen.getByText('Pending')).toBeInTheDocument()
  })

  it('reveals the whole booking from the caret without a Manage booking button', () => {
    renderCard()

    expect(screen.queryByRole('link', { name: /Manage booking/i })).not.toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: 'Show booking details' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('heading', { name: 'Guest details' })).not.toBeInTheDocument()

    fireEvent.click(toggle)

    expect(screen.getByRole('button', { name: 'Hide booking details' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('heading', { name: 'Stay details' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Guest details' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Price & payment' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Special requests' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cancellation & refunds' })).toBeInTheDocument()
    expect(screen.getByText('High floor please')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ama@example.com' })).toHaveAttribute('href', 'mailto:ama@example.com')
    expect(screen.getByRole('link', { name: '+233 24 123 4567' })).toHaveAttribute('href', 'tel:+233241234567')
    expect(screen.getByText('Card (Stripe)')).toBeInTheDocument()
    expect(screen.getByText('Free cancellation · free until 24h before check-in')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Hide booking details' }))
    expect(screen.queryByRole('heading', { name: 'Guest details' })).not.toBeInTheDocument()
  })

  it('shows cancellation and refund details inside the expanded card', () => {
    renderCard({
      status: 'cancelled',
      paymentStatus: 'CANCELLED',
      reason: 'Payment hold expired',
      refundAmount: 100,
    })

    fireEvent.click(screen.getByRole('button', { name: 'Show booking details' }))

    expect(screen.getAllByText('Cancelled')).toHaveLength(1)
    expect(screen.getByText('Cancellation details')).toBeInTheDocument()
    expect(screen.getByText('Payment hold expired')).toBeInTheDocument()
    expect(screen.getByText('Refund recorded: $100.00')).toBeInTheDocument()
    expect(screen.queryByText('Payment cancelled')).not.toBeInTheDocument()
  })

  it('offers contextual actions for unpaid bookings in the expanded panel', () => {
    renderCard({
      status: 'Pending',
      paymentStatus: 'PENDING',
      paymentTiming: 'later',
      paymentDueAt: '2026-12-18',
      supplierId: 'supplier-1',
      paymentLink: 'https://pay.example/booking-1',
      payment: { ...booking.payment!, status: 'PENDING', paidAt: null },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Show booking details' }))

    expect(screen.getByRole('button', { name: /Message property/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Complete payment/ })).toHaveAttribute(
      'href',
      '/stays/bookings/booking-1',
    )
    expect(screen.getByRole('button', { name: /Copy payment link/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cancel booking/ })).toBeInTheDocument()
  })
})
