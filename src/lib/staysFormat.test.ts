import { describe, expect, it } from 'vitest'
import {
  bookingPaymentBadgeLabel,
  bookingStatusLabel,
  formatStayDateRangeCompact,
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

describe('formatStayDateRangeCompact', () => {
  it('formats same-month, same-year and cross-year stays compactly', () => {
    expect(formatStayDateRangeCompact('2026-12-20', '2026-12-22')).toBe('20–22 Dec 2026')
    expect(formatStayDateRangeCompact('2026-12-30', '2027-01-02')).toBe('30 Dec 2026 – 2 Jan 2027')
    expect(formatStayDateRangeCompact('2027-01-30', '2027-02-02')).toBe('30 Jan – 2 Feb 2027')
  })
})
