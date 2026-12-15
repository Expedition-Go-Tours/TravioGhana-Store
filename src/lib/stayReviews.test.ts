import { describe, expect, it } from 'vitest'
import type { ApiStayBooking } from './staysApi'
import { canReviewStayBooking } from './stayReviews'

function booking(overrides: Partial<ApiStayBooking> = {}): ApiStayBooking {
  return {
    id: 'booking-1',
    bookingNumber: 'TRG-S-1',
    propertyId: 'prop-1',
    checkIn: '2020-01-01',
    checkOut: '2020-01-03',
    nights: 2,
    guests: 2,
    amount: 200,
    currency: 'USD',
    status: 'Confirmed',
    paymentStatus: 'SUCCEEDED',
    ...overrides,
  }
}

describe('canReviewStayBooking', () => {
  it('allows a paid completed or past stay without an existing review', () => {
    expect(canReviewStayBooking(booking())).toBe(true)
    expect(canReviewStayBooking(booking({ status: 'Completed', checkOut: '2099-01-01' }))).toBe(true)
  })

  it('rejects unpaid, cancelled, future or already-reviewed bookings', () => {
    expect(canReviewStayBooking(booking({ paymentStatus: 'PENDING' }))).toBe(false)
    expect(canReviewStayBooking(booking({ status: 'Cancelled' }))).toBe(false)
    expect(canReviewStayBooking(booking({ checkOut: '2099-01-03' }))).toBe(false)
    expect(canReviewStayBooking(booking({ review: { id: 'r1', rating: 5, text: 'ok', status: 'APPROVED' } }))).toBe(false)
    expect(canReviewStayBooking(null)).toBe(false)
  })
})
