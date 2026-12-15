import type { ApiStayBooking } from './staysApi'

function todayKey(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Whether a signed-in guest may write a review for this stay booking. */
export function canReviewStayBooking(booking: ApiStayBooking | null | undefined): boolean {
  if (!booking || booking.review) return false
  if (booking.paymentStatus !== 'SUCCEEDED') return false
  const status = String(booking.status || '').toLowerCase()
  if (status === 'cancelled' || status === 'no show' || status === 'no_show') return false
  if (status === 'completed') return true
  const checkOut = String(booking.checkOut || '').slice(0, 10)
  if (!checkOut) return false
  return checkOut <= todayKey()
}
