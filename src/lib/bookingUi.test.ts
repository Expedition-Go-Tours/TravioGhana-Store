import { describe, it, expect } from 'vitest'
import { partyFromTravelers, partyLabel, payLaterPaymentNotice } from './bookingUi'

describe('partyFromTravelers', () => {
  it('counts every numeric category and ignores contact metadata', () => {
    const party = partyFromTravelers({
      adults: 1,
      seniors: 2,
      students: 1,
      phoneNumber: '233201234567',
      location: 'Accra',
      details: [{ name: 'Ama', ageGroup: 'adult' }],
    })

    expect(party).toMatchObject({ adults: 1, seniors: 2, total: 4 })
    expect(party.counts).toEqual({ adults: 1, seniors: 2, students: 1 })
  })

  it('uses named details only when the booking has no counts', () => {
    const party = partyFromTravelers({
      details: [{ ageGroup: 'adult' }, { ageGroup: 'senior' }, { ageGroup: 'senior' }],
    })

    expect(party.total).toBe(3)
    expect(party.adults).toBe(1)
    expect(party.seniors).toBe(2)
  })

  it('handles malformed payloads', () => {
    expect(partyFromTravelers(null).total).toBe(0)
    expect(partyFromTravelers('travelers').total).toBe(0)
    expect(partyFromTravelers([]).total).toBe(0)
  })
})

describe('partyLabel', () => {
  it('renders all categories in a stable order', () => {
    expect(partyLabel({
      adults: 1,
      children: 0,
      infants: 0,
      seniors: 2,
      counts: { students: 1, adults: 1, seniors: 2 },
      total: 4,
    })).toBe('1 Adult · 2 Seniors · 1 Student')
  })

  it('falls back to the legacy fields when counts are absent', () => {
    expect(partyLabel({ adults: 2, children: 1, infants: 0, total: 3 }))
      .toBe('2 Adults · 1 Child')
  })

  it('renders a generic headcount when there are no category counts', () => {
    expect(partyLabel({ adults: 0, children: 0, infants: 0, total: 3 }))
      .toBe('3 People')
    expect(partyLabel(null)).toBe('')
  })
})

describe('payLaterPaymentNotice', () => {
  it('surfaces the real decline reason when payment action is required', () => {
    const notice = payLaterPaymentNotice({
      canPayNow: true,
      requiresAction: true,
      failureReason: 'Your card has insufficient funds. (decline code: insufficient_funds)',
    }, '$448.20')

    expect(notice?.title).toBe('Action needed to keep your spot')
    expect(notice?.description).toContain('for $448.20')
    expect(notice?.description).toContain('insufficient_funds')
    expect(notice?.description).toContain('different card')
    expect(notice?.actionLabel).toBe('Complete payment')
  })

  it('describes an in-flight automatic retry with the reason', () => {
    const notice = payLaterPaymentNotice({
      canPayNow: true,
      requiresAction: false,
      retrying: true,
      failureReason: 'Your card could not be processed right now. (decline code: processing_error)',
      nextRetryAt: '2026-12-27T12:00:00.000Z',
    }, '$100.00')

    expect(notice?.title).toBe('Payment retrying')
    expect(notice?.description).toContain('processing_error')
    expect(notice?.description).toContain('pay now with a different card')
    expect(notice?.actionLabel).toBe('Pay now')
  })

  it('keeps the optional pay-now copy for a healthy reservation', () => {
    const notice = payLaterPaymentNotice({ canPayNow: true, requiresAction: false }, '$100.00')
    expect(notice?.title).toBe('Pay now — optional')
    expect(notice?.description).not.toContain('insufficient')
  })

  it('explains a failure even when the payment window has closed', () => {
    const notice = payLaterPaymentNotice({
      canPayNow: false,
      requiresAction: false,
      sessionWindowOpen: false,
      failureReason: 'Your card was declined. (decline code: card_closed)',
    }, '$100.00')

    expect(notice?.title).toBe('Payment not completed')
    expect(notice?.description).toContain('card_closed')
    expect(notice?.description).toContain('payment window for this reservation has closed')
    expect(notice?.actionLabel).toBeNull()
  })

  it('does not promise a pay-now action once the action window has closed', () => {
    const notice = payLaterPaymentNotice({
      canPayNow: false,
      requiresAction: true,
      sessionWindowOpen: false,
      failureReason: 'Your card has insufficient funds. (decline code: insufficient_funds)',
    }, '$448.20')

    expect(notice?.title).toBe('Payment not completed')
    expect(notice?.description).toContain('insufficient_funds')
    expect(notice?.description).toContain('payment window for this reservation has closed')
    expect(notice?.description).not.toContain('Complete your payment')
    expect(notice?.actionLabel).toBeNull()
  })

  it('drops the pay-now CTA on a retry when online payment is unavailable', () => {
    const notice = payLaterPaymentNotice({
      canPayNow: false,
      requiresAction: false,
      retrying: true,
      failureReason: 'Your card could not be processed right now. (decline code: processing_error)',
    }, '$100.00')

    expect(notice?.title).toBe('Payment retrying')
    expect(notice?.description).not.toContain('pay now with a different card')
    expect(notice?.actionLabel).toBeNull()
  })

  it('renders nothing without a payment state', () => {
    expect(payLaterPaymentNotice(null)).toBeNull()
    expect(payLaterPaymentNotice({ canPayNow: false })).toBeNull()
  })
})
