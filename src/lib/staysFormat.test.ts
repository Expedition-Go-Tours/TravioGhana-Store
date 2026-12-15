import { describe, expect, it } from 'vitest'
import {
  bookingPaymentBadgeLabel,
  bookingStatusLabel,
} from './staysFormat'

describe('stay booking status labels', () => {
  it('normalizes booking status casing', () => {
    expect(bookingStatusLabel('cancelled')).toBe('Cancelled')
    expect(bookingStatusLabel('Confirmed')).toBe('Confirmed')
    expect(bookingStatusLabel('checked in')).toBe('Checked in')
    expect(bookingStatusLabel('no show')).toBe('No show')
    expect(bookingStatusLabel(null)).toBe('Unknown')
  })

  it('suppresses the redundant payment-cancelled badge on cancelled bookings', () => {
    expect(bookingPaymentBadgeLabel('cancelled', 'CANCELLED')).toBeNull()
    expect(bookingPaymentBadgeLabel('Cancelled', 'FAILED')).toBeNull()
  })

  it('keeps one payment status on active bookings', () => {
    expect(bookingPaymentBadgeLabel('Confirmed', 'SUCCEEDED')).toBe('Paid')
    expect(bookingPaymentBadgeLabel('Pending', 'FAILED')).toBe('Payment failed')
    expect(bookingPaymentBadgeLabel('Pending', 'CANCELLED')).toBe('Payment cancelled')
  })
})
