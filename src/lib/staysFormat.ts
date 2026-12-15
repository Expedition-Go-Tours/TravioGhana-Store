import type { ApiStayRefund } from './staysApi'

export const STAYS_DISPLAY_FX_RATE = 15.5

export function formatUsd(value: number | string | null | undefined): string {
  const amount = Number(value)
  return `$${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatGhs(value: number | string | null | undefined): string {
  const amount = Number(value)
  return `GHS ${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatStayDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatStayDateRange(from: string | null | undefined, to: string | null | undefined): string {
  return `${formatStayDate(from)} → ${formatStayDate(to)}`
}

export function policyLabel(policy: Record<string, unknown> | null | undefined): string {
  const type = String(policy?.cancellation || policy?.type || 'Free cancellation')
  if (/non[- ]?refund/i.test(type)) return 'Non-refundable'
  const hours = Number(policy?.freeCancellationHours ?? 24)
  if (Number.isFinite(hours) && hours > 0) {
    return `${type} · free until ${hours}h before check-in`
  }
  return type
}

export function policyBadge(policy: Record<string, unknown> | null | undefined): string {
  const type = String(policy?.cancellation || policy?.type || 'Free cancellation')
  return /non[- ]?refund/i.test(type) ? 'Non-refundable policy' : 'Flexible policy'
}

export function policyDetail(policy: Record<string, unknown> | null | undefined): string {
  const type = String(policy?.cancellation || policy?.type || 'Free cancellation')
  if (/non[- ]?refund/i.test(type)) {
    return 'This rate is non-refundable. Cancelling does not return the amount paid.'
  }
  const hours = Number(policy?.freeCancellationHours ?? 24)
  const penalty = String(policy?.penalty || 'First night').toLowerCase()
  const noShow = String(policy?.noShow || 'Full stay').toLowerCase()
  return `Full refund until ${hours} hours before check-in. After the cutoff, the ${penalty} is retained. No-show: ${noShow} is retained.`
}

export function bookingStatusLabel(status: string | null | undefined): string {
  const value = String(status || '').trim().toLowerCase()
  if (!value) return 'Unknown'
  if (value === 'checked in') return 'Checked in'
  if (value === 'no show') return 'No show'
  return value.replace(/(^|\s)\S/g, (char) => char.toUpperCase())
}

/**
 * Cancelled bookings show one status ("Cancelled"); payment failure/cancellation
 * is part of that state and would otherwise repeat on the card and detail page.
 */
export function bookingPaymentBadgeLabel(
  status: string | null | undefined,
  paymentStatus: string | null | undefined,
): string | null {
  if (String(status || '').toLowerCase() === 'cancelled') return null
  if (!paymentStatus) return null
  return paymentStatusLabel(paymentStatus)
}

export function bookingStatusTone(status: string | null | undefined): 'good' | 'warn' | 'bad' | 'neutral' {
  const value = String(status || '').toLowerCase()
  if (value === 'confirmed' || value === 'completed' || value === 'checked in') return 'good'
  if (value === 'new' || value === 'pending') return 'warn'
  if (value === 'cancelled' || value === 'no show') return 'bad'
  return 'neutral'
}

export function paymentStatusTone(status: string | null | undefined): 'good' | 'warn' | 'bad' | 'neutral' {
  const value = String(status || '').toUpperCase()
  if (value === 'SUCCEEDED' || value === 'REFUNDED') return 'good'
  if (value === 'PENDING' || value === 'REQUIRES_ACTION') return 'warn'
  if (value === 'FAILED' || value === 'CANCELLED') return 'bad'
  return 'neutral'
}

export function paymentStatusLabel(status: string | null | undefined): string {
  const value = String(status || '').toUpperCase()
  if (value === 'SUCCEEDED') return 'Paid'
  if (value === 'REQUIRES_ACTION') return 'Action needed'
  if (value === 'PENDING') return 'Payment pending'
  if (value === 'CANCELLED') return 'Payment cancelled'
  if (value === 'FAILED') return 'Payment failed'
  if (value === 'REFUNDED') return 'Refunded'
  if (value === 'PARTIALLY_REFUNDED') return 'Partially refunded'
  return status || 'Unknown'
}

export function refundLabel(refund: ApiStayRefund | null | undefined): string {
  if (!refund) return ''
  const amount = formatUsd(refund.amount)
  if (String(refund.status).toUpperCase() === 'SUCCEEDED') return `${amount} refunded`
  if (String(refund.status).toUpperCase() === 'FAILED') return `${amount} refund failed`
  return `${amount} refund pending`
}

/** Pay-later is available only while the 7-day pre-check-in deadline is ahead. */
export function payLaterDeadline(checkIn: string | null | undefined): Date | null {
  if (!checkIn) return null
  const date = new Date(`${checkIn.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return null
  date.setDate(date.getDate() - 7)
  return date
}

export function canPayLater(checkIn: string | null | undefined, now = new Date()): boolean {
  const deadline = payLaterDeadline(checkIn)
  return Boolean(deadline && deadline.getTime() > now.getTime())
}

/** Format a Date as YYYY-MM-DD in the browser's local calendar. */
export function localIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
