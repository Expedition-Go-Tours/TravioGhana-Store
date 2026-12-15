import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, MapPin, Star } from 'lucide-react'
import type { ApiStayBooking } from '../../lib/staysApi'
import {
  bookingPaymentBadgeLabel,
  bookingStatusLabel,
  bookingStatusTone,
  formatStayDate,
  formatStayDateRange,
  formatUsd,
  paymentStatusTone,
} from '../../lib/staysFormat'
import { canReviewStayBooking } from '../../lib/stayReviews'

const TONE_CLASS: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-700 ring-amber-200',
  bad: 'bg-rose-50 text-rose-700 ring-rose-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
}

function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${TONE_CLASS[tone] || TONE_CLASS.neutral}`}>
      {children}
    </span>
  )
}

interface StayBookingCardProps {
  booking: ApiStayBooking
  /** Optional secondary action rendered next to "Manage booking". */
  extraAction?: ReactNode
  className?: string
}

export default function StayBookingCard({
  booking,
  extraAction,
  className = '',
}: StayBookingCardProps) {
  const reviewable = canReviewStayBooking(booking)
  const cancelled = String(booking.status || '').toLowerCase() === 'cancelled'
  const statusLabel = bookingStatusLabel(booking.status)
  const paymentBadge = bookingPaymentBadgeLabel(booking.status, booking.paymentStatus)
  const paymentProvider = String(booking.payment?.provider || '').toUpperCase()
  const paymentProviderLabel = paymentProvider === 'PAYPAL'
    ? 'PayPal'
    : paymentProvider === 'STRIPE'
      ? 'Card (Stripe)'
      : null
  const paymentSummary = cancelled
    ? '—'
    : booking.paymentTiming === 'later' && booking.paymentDueAt && booking.paymentStatus !== 'SUCCEEDED'
      ? `Due ${formatStayDate(String(booking.paymentDueAt).slice(0, 10))}`
      : booking.paymentStatus === 'SUCCEEDED'
        ? (paymentProviderLabel || 'Completed')
        : booking.paymentTiming === 'later'
          ? 'Pay later'
          : 'Pay now'
  return (
    <article className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md ${className}`.trim()}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{booking.bookingNumber}</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">{booking.propertyName || 'Stay booking'}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
            <MapPin size={14} /> {booking.roomName || booking.room || 'Room'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={bookingStatusTone(booking.status)}>{statusLabel}</Badge>
          {paymentBadge ? (
            <Badge tone={paymentStatusTone(booking.paymentStatus)}>{paymentBadge}</Badge>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-500">Dates</p>
          <p className="font-medium text-slate-900">{formatStayDateRange(booking.checkIn, booking.checkOut)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Total</p>
          <p className="font-medium text-slate-900">{formatUsd(booking.amount)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Payment</p>
          <p className="font-medium text-slate-900">{paymentSummary}</p>
        </div>
      </div>

      {reviewable && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <Star size={13} /> Your stay is complete — share a review to help other travellers.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Booked {booking.createdAt ? new Date(booking.createdAt).toLocaleDateString('en-GB') : ''}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {extraAction}
          {reviewable && (
            <Link
              to={`/stays/bookings/${encodeURIComponent(booking.id)}/review`}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              <Star size={14} /> Write a review
            </Link>
          )}
          <Link
            to={`/stays/bookings/${encodeURIComponent(booking.id)}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Manage booking <ChevronRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  )
}
