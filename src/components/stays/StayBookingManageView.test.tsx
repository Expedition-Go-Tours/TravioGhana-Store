import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ApiStayBooking } from '../../lib/staysApi'
import StayBookingManageView from './StayBookingManageView'

const booking: ApiStayBooking = {
  id: 'booking-1',
  bookingNumber: 'TRG-S-123',
  propertyId: 'prop-1',
  propertyName: 'Test Stay',
  propertySlug: 'test-stay',
  propertyAddress: '1 Test Road, Accra',
  propertyCoverPhoto: 'https://cdn.example/cover.jpg',
  guestFirstName: 'Ama',
  guestLastName: 'Mensah',
  guestName: 'Ama Mensah',
  guestEmail: 'ama@example.com',
  guestPhone: '+233 24 123 4567',
  roomId: 'room-1',
  roomName: 'Deluxe Suite',
  ratePlanName: 'Flexible rate',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  guests: 3,
  adults: 2,
  children: 1,
  childAges: [7],
  rooms: 2,
  amount: 400,
  currency: 'USD',
  status: 'Confirmed',
  paymentStatus: 'SUCCEEDED',
  paymentTiming: 'now',
  specialRequests: 'High floor please',
  payment: {
    id: 'pay-1',
    provider: 'STRIPE',
    status: 'SUCCEEDED',
    amount: 400,
    currency: 'USD',
    paidAt: '2026-12-01T10:00:00.000Z',
  },
  createdAt: '2026-12-01T09:00:00.000Z',
}

describe('StayBookingManageView', () => {
  it('renders the booking header with cover photo, complete guest details and stay details', () => {
    const { container } = render(
      <MemoryRouter>
        <StayBookingManageView booking={booking} onRefresh={() => {}} />
      </MemoryRouter>,
    )

    expect(container.querySelector('.stay-account-shell')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Back to stay bookings/ })).toHaveAttribute('href', '/stays/bookings')
    expect(screen.getByRole('img', { name: /Test Stay cover photo/ })).toHaveAttribute(
      'src',
      'https://cdn.example/cover.jpg',
    )
    expect(screen.getByText('1 Test Road, Accra')).toBeInTheDocument()
    expect(screen.getAllByText('Ama Mensah').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'ama@example.com' })).toHaveAttribute(
      'href',
      'mailto:ama@example.com',
    )
    expect(screen.getByRole('link', { name: '+233 24 123 4567' })).toHaveAttribute(
      'href',
      'tel:+233241234567',
    )
    expect(screen.getByText(/2 adults, 1 child · 2 rooms/)).toBeInTheDocument()
    expect(screen.getByText(/child age: 7/)).toBeInTheDocument()
    expect(screen.getByText('High floor please')).toBeInTheDocument()
    expect(screen.getByText('Flexible rate')).toBeInTheDocument()
    expect(screen.getByText('Pay now')).toBeInTheDocument()
    expect(screen.getByText('Card (Stripe)')).toBeInTheDocument()
    expect(screen.getByText('Deluxe Suite · Flexible rate')).toBeInTheDocument()
  })
})
