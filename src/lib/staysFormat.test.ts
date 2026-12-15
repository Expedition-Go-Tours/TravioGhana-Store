import { describe, expect, it } from 'vitest'
import {
  bookingPaymentBadgeLabel,
  bookingStatusLabel,
  policyBadge,
  policyDetail,
  policyLabel,
} from './staysFormat'

describe('booking status labels', () => {
  it('normalizes raw booking status casing', () => {
    expect(bookingStatusLabel('cancelled')).toBe('Cancelled')
    expect(bookingStatusLabel('Confirmed')).toBe('Confirmed')
    expect(bookingStatusLabel('checked in')).toBe('Checked in')
    expect(bookingStatusLabel('no show')).toBe('No show')
    expect(bookingStatusLabel(null)).toBe('Unknown')
  })

  it('hides redundant payment labels for cancelled bookings', () => {
    expect(bookingPaymentBadgeLabel('cancelled', 'CANCELLED')).toBeNull()
    expect(bookingPaymentBadgeLabel('Cancelled', 'SUCCEEDED')).toBeNull()
  })

  it('keeps payment labels that add information for active bookings', () => {
    expect(bookingPaymentBadgeLabel('Confirmed', 'SUCCEEDED')).toBe('Paid')
    expect(bookingPaymentBadgeLabel('Pending', 'PENDING')).toBe('Payment pending')
    expect(bookingPaymentBadgeLabel('Pending', 'CANCELLED')).toBe('Payment cancelled')
  })
})

describe('cancellation policy formatting', () => {
  it('uses the same free-cancellation fallback when no policy was saved', () => {
    expect(policyBadge(null)).toBe('Flexible policy')
    expect(policyLabel(null)).toBe('Free cancellation · free until 24h before check-in')
    expect(policyDetail(null)).toContain('Full refund until 24 hours before check-in')
  })

  it('formats flexible policies with their free-cancellation window', () => {
    const policy = {
      cancellation: 'Free cancellation',
      freeCancellationHours: 48,
      penalty: '50% of stay',
      noShow: 'Full stay',
    }
    expect(policyBadge(policy)).toBe('Flexible policy')
    expect(policyLabel(policy)).toBe('Free cancellation · free until 48h before check-in')
    expect(policyDetail(policy)).toContain('Full refund until 48 hours before check-in')
    expect(policyDetail(policy)).toContain('No-show: full stay is retained.')
  })

  it('marks non-refundable policies', () => {
    const policy = { cancellation: 'Non-refundable' }
    expect(policyBadge(policy)).toBe('Non-refundable policy')
    expect(policyLabel(policy)).toBe('Non-refundable')
    expect(policyDetail(policy)).toContain('non-refundable')
  })
})
