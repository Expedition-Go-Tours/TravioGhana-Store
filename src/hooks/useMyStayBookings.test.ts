import { describe, expect, it } from 'vitest'
import type { ApiStayBooking } from '../lib/staysApi'
import { countActiveStayBookings } from './useMyStayBookings'

const row = (status: string): ApiStayBooking => ({
  id: `booking-${status}`,
  bookingNumber: `TRG-S-${status}`,
  propertyId: 'prop-1',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  guests: 2,
  amount: 400,
  currency: 'USD',
  status,
  paymentStatus: 'SUCCEEDED',
})

describe('countActiveStayBookings', () => {
  it('counts confirmed, pending and new stay bookings only', () => {
    expect(countActiveStayBookings([
      row('Confirmed'),
      row('pending'),
      row('Cancelled'),
      row('Completed'),
    ])).toBe(2)
    expect(countActiveStayBookings(null)).toBe(0)
  })
})
