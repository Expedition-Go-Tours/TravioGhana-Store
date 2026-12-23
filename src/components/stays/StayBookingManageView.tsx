import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, BedDouble, CalendarDays, CheckCircle2, Clock3, Copy, Hash, Loader2, Mail, MapPin, MessageCircle, Phone, Star, User, Users, XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import type { ApiStayBooking } from '../../lib/staysApi'
import { cancelStayBooking } from '../../lib/staysApi'
import { getOrCreateConversation } from '../../chat/chatApi'
import { canReviewStayBooking } from '../../lib/stayReviews'
import StayPaymentPanel from './StayPaymentPanel'
import '../../styles/StayAccountShell.css'
import {
  bookingPaymentBadgeLabel,
  bookingStatusLabel,
  bookingStatusTone,
  formatStayDate,
  formatStayDateRange,
  formatUsd,
  paymentStatusTone,
  policyDetail,
  policyLabel,
  refundLabel,
} from '../../lib/staysFormat'

const TONE_CLASS: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-700 ring-amber-200',
  bad: 'bg-rose-50 text-rose-700 ring-rose-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
}

function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ${TONE_CLASS[tone] || TONE_CLASS.neutral}`}>
      {children}
    </span>
  )
}

interface StayBookingManageViewProps {
  booking: ApiStayBooking
  onRefresh: () => void
  /** Extra banner, e.g. "confirming payment with Stripe". */
  banner?: ReactNode
  /** Hide payment actions while a provider confirmation is still settling. */
  paymentLocked?: boolean
}

export default function StayBookingManageView({
  booking,
  onRefresh,
  banner,
  paymentLocked = false,
}: StayBookingManageViewProps) {
  const navigate = useNavigate()
  const [cancelling, setCancelling] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const paid = booking.paymentStatus === 'SUCCEEDED'
  const cancelled = String(booking.status || '').toLowerCase() === 'cancelled'
  const canCancel = !cancelled && !['completed', 'checked in', 'no show'].includes(String(booking.status || '').toLowerCase())
  const reviewable = canReviewStayBooking(booking)
  const refunds = booking.refunds || []
  const total = Number(booking.amount) || 0
  const adults = Math.max(1, Number(booking.adults ?? booking.guests) || 1)
  const children = Math.max(0, Number(booking.children) || 0)
  const childAges = Array.isArray(booking.childAges) ? booking.childAges : []
  const roomsCount = Math.max(1, Number(booking.rooms) || 1)
  const guestFullName = booking.guestName
    || [booking.guestFirstName, booking.guestLastName].filter(Boolean).join(' ')
    || booking.guest
    || 'Guest'
  const statusLabel = bookingStatusLabel(booking.status)
  const paymentBadge = bookingPaymentBadgeLabel(booking.status, booking.paymentStatus)
  const paymentTimingLabel = booking.paymentTiming === 'later' ? 'Reserve & Pay Later' : 'Pay now'
  const paymentProvider = String(booking.payment?.provider || '').toUpperCase()
  const paymentProviderLabel = paymentProvider === 'PAYPAL'
    ? 'PayPal'
    : paymentProvider === 'STRIPE'
      ? 'Card (Stripe)'
      : null

  const handleMessageProperty = async () => {
    if (!booking.supplierId || chatLoading) return
    setChatLoading(true)
    try {
      const conversation = await getOrCreateConversation(
        booking.supplierId,
        'SUPPLIER_CUSTOMER',
        {
          domain: 'STAYS',
          stayBookingId: booking.id,
          propertyId: booking.propertyId,
          tourTitle: booking.propertyName || 'Stay',
          bookingNumber: booking.bookingNumber,
        },
      )
      navigate(`/dashboard/chat?conversation=${encodeURIComponent(conversation.id)}&tab=stays`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start a conversation with the property.')
    } finally {
      setChatLoading(false)
    }
  }

  const handleCancel = async () => {
    if (!canCancel) return
    const message = paid
      ? `Cancel booking ${booking.bookingNumber}?\n\n${policyDetail(booking.cancellationPolicy)}\n\nYour refund will be calculated from the policy saved when you booked.`
      : `Release booking ${booking.bookingNumber}?\n\nNo payment has been taken, so there is nothing to refund.`
    if (!window.confirm(message)) return
    setCancelling(true)
    try {
      const result = await cancelStayBooking(booking.id, {
        reason: 'CUSTOMER_REQUEST',
        note: 'Cancelled from the Travio storefront',
      })
      const refund = result.refund
      if (refund?.amount) {
        toast.success(
          String(refund.status).toUpperCase() === 'SUCCEEDED'
            ? `Booking cancelled — ${formatUsd(refund.amount)} refunded.`
            : `Booking cancelled — ${formatUsd(refund.amount)} refund is pending.`,
        )
      } else if (Number(result.refundAmount || 0) > 0) {
        toast.error(
          `Booking cancelled, but the ${formatUsd(Number(result.refundAmount))} refund could not be started. Our team will follow up.`,
        )
      } else {
        toast.success('Booking cancelled. No refund applies under this rate plan.')
      }
      onRefresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel this booking.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="stay-account-shell">
      <div className="stay-account-shell__inner">
      <Link
        to="/stays/bookings"
        className="inline-flex min-h-10 items-center gap-2 py-1 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Back to stay bookings
      </Link>

      {banner}

      <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white md:grid-cols-[240px_minmax(0,1fr)]">
          <div className="relative h-48 w-full overflow-hidden bg-slate-100 md:h-auto md:min-h-[200px]">
            {booking.propertyCoverPhoto ? (
              <img
                src={booking.propertyCoverPhoto}
                alt={`${booking.propertyName || 'Stay'} cover photo`}
                className="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <BedDouble size={36} />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-start justify-between gap-4 p-6">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                {booking.bookingNumber}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">{booking.propertyName || 'Stay booking'}</h1>
              {booking.propertyAddress ? (
                <p className="mt-1 flex items-start gap-2 text-sm text-slate-600">
                  <MapPin size={15} className="mt-0.5 shrink-0" />
                  <span>{booking.propertyAddress}</span>
                </p>
              ) : null}
              <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">
                <BedDouble size={15} /> {booking.roomName || booking.room || 'Room'}
                {booking.ratePlanName ? ` · ${booking.ratePlanName}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone={bookingStatusTone(booking.status)}>{statusLabel}</Badge>
              {paymentBadge ? (
                <Badge tone={paymentStatusTone(booking.paymentStatus)}>{paymentBadge}</Badge>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <CalendarDays size={14} /> Dates
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {formatStayDateRange(booking.checkIn, booking.checkOut)}
                </p>
                <p className="mt-1 text-xs text-slate-500">{booking.nights} night{booking.nights === 1 ? '' : 's'}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Users size={14} /> Guests &amp; rooms
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {adults} adult{adults === 1 ? '' : 's'}
                  {children > 0 ? `, ${children} child${children === 1 ? '' : 'ren'}` : ''}
                  {' · '}{roomsCount} room{roomsCount === 1 ? '' : 's'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {adults + children} guest{adults + children === 1 ? '' : 's'} total
                  {childAges.length > 0
                    ? ` · child age${childAges.length === 1 ? '' : 's'}: ${childAges.map((age) => (age == null ? '—' : age)).join(', ')}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Guest details</p>
              <dl className="mt-4 grid gap-x-8 gap-y-5 text-[15px] sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <User size={13} className="shrink-0" aria-hidden="true" /> Full name
                  </dt>
                  <dd className="mt-2 break-words font-semibold text-slate-900">{guestFullName}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <Mail size={13} className="shrink-0" aria-hidden="true" /> Email
                  </dt>
                  <dd className="mt-2 break-all font-semibold text-slate-900">
                    {booking.guestEmail ? (
                      <a href={`mailto:${booking.guestEmail}`} className="hover:text-emerald-700 hover:underline">
                        {booking.guestEmail}
                      </a>
                    ) : (
                      <span className="font-normal text-slate-400">Not provided</span>
                    )}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <Phone size={13} className="shrink-0" aria-hidden="true" /> Phone
                  </dt>
                  <dd className="mt-2 break-all font-semibold text-slate-900">
                    {booking.guestPhone ? (
                      <a
                        href={`tel:${booking.guestPhone.replace(/[^\d+]/g, '')}`}
                        className="hover:text-emerald-700 hover:underline"
                      >
                        {booking.guestPhone}
                      </a>
                    ) : (
                      <span className="font-normal text-slate-400">Not provided</span>
                    )}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <Hash size={13} className="shrink-0" aria-hidden="true" /> Booking reference
                  </dt>
                  <dd className="mt-2 break-all font-mono text-base font-bold tracking-tight text-slate-900">
                    {booking.bookingNumber}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Price</p>
              <div className="mt-2 flex items-baseline justify-between gap-3">
                <span className="text-2xl font-bold text-slate-900">{formatUsd(total)}</span>
                {booking.payment?.sourceAmountGhs ? (
                  <span className="text-xs text-slate-500">
                    GHS {Number(booking.payment.sourceAmountGhs).toFixed(2)} at {Number(booking.payment.fxRate || 0).toFixed(2)} GHS/USD
                  </span>
                ) : null}
              </div>
              <dl className="mt-3 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
                {booking.ratePlanName ? (
                  <div>
                    <dt>Rate plan</dt>
                    <dd className="mt-0.5 font-medium text-slate-700">{booking.ratePlanName}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Payment timing</dt>
                  <dd className="mt-0.5 font-medium text-slate-700">{paymentTimingLabel}</dd>
                </div>
                {paymentProviderLabel ? (
                  <div>
                    <dt>Payment method</dt>
                    <dd className="mt-0.5 font-medium text-slate-700">{paymentProviderLabel}</dd>
                  </div>
                ) : null}
                {booking.createdAt ? (
                  <div>
                    <dt>Booked on</dt>
                    <dd className="mt-0.5 font-medium text-slate-700">
                      {new Date(booking.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Special requests</p>
              {booking.specialRequests ? (
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{booking.specialRequests}</p>
              ) : (
                <p className="mt-1 text-sm text-slate-500">No special requests provided.</p>
              )}
            </div>

            {refunds.length > 0 && (
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Refunds</p>
                <ul className="mt-2 space-y-2">
                  {refunds.map((refund) => (
                    <li key={refund.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-slate-700">{refundLabel(refund)}</span>
                      <span className="text-xs text-slate-500">
                        {refund.completedAt || refund.createdAt
                          ? formatStayDate(String(refund.completedAt || refund.createdAt).slice(0, 10))
                          : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {cancelled && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                <p className="flex items-center gap-2 font-semibold">
                  <XCircle size={16} /> Cancellation details
                </p>
                <p className="mt-1">{booking.reason || 'This reservation is no longer active.'}</p>
                {booking.refundAmount ? <p className="mt-1">Refund recorded: {formatUsd(booking.refundAmount)}</p> : null}
                {String(booking.refundStatus || '').toUpperCase() === 'FAILED' ? (
                  <p className="mt-1 font-semibold">The refund could not be started. Our support team will follow up.</p>
                ) : null}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {paid ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
                <p className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 size={17} /> Payment received
                </p>
                <p className="mt-1">
                  {formatUsd(total)} paid{booking.payment?.paidAt ? ` on ${formatStayDate(String(booking.payment.paidAt).slice(0, 10))}` : ''}.
                </p>
                <p className="mt-2 text-emerald-800">
                  Your reservation is confirmed. The property has your booking details.
                </p>
              </div>
            ) : paymentLocked ? (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                <Loader2 size={16} className="mt-0.5 shrink-0 animate-spin" />
                <div>
                  <p className="font-semibold">Payment confirmation in progress</p>
                  <p className="mt-1 text-amber-800">
                    Payment options are locked until the provider confirms the result, so you cannot be charged twice.
                  </p>
                </div>
              </div>
            ) : (
              <StayPaymentPanel
                booking={booking}
                onRefresh={onRefresh}
                note={
                  booking.paymentTiming === 'later' && booking.paymentDueAt
                    ? `Reserve & Pay Later — please pay by ${formatStayDate(String(booking.paymentDueAt).slice(0, 10))}.`
                    : booking.holdExpiresAt
                      ? `We are holding this room until ${new Date(booking.holdExpiresAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.`
                      : undefined
                }
              />
            )}

            {booking.supplierId && !cancelled && (
              <button
                type="button"
                onClick={() => void handleMessageProperty()}
                disabled={chatLoading}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400 disabled:opacity-60"
              >
                {chatLoading ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
                Message property
              </button>
            )}

            {reviewable && (
              <Link
                to={`/stays/bookings/${encodeURIComponent(booking.id)}/review`}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                <Star size={16} /> Write a review
              </Link>
            )}

            {booking.paymentLink && !paid && !cancelled ? (
              <button
                type="button"
                onClick={() => {
                  const link = booking.paymentLink
                  if (!link || !navigator.clipboard) {
                    toast.error('Copying is not available in this browser.')
                    return
                  }
                  void navigator.clipboard.writeText(link)
                    .then(() => toast.success('Payment link copied.'))
                    .catch(() => toast.error('Could not copy the payment link.'))
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
              >
                <Copy size={15} /> Copy payment link
              </button>
            ) : null}

            {canCancel ? (
              <button
                type="button"
                onClick={() => void handleCancel()}
                disabled={cancelling}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
              >
                {cancelling ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                Cancel booking
              </button>
            ) : null}

            {!paid && !cancelled && booking.paymentTiming === 'later' ? (
              <p className="flex items-start gap-2 text-xs text-slate-500">
                <Clock3 size={14} className="mt-0.5 shrink-0" />
                Unpaid holds are released automatically when the payment deadline passes.
              </p>
            ) : null}
          </div>
        </div>

        <div className="border-t border-slate-100 p-6">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cancellation terms</p>
            <p className="mt-1 font-semibold text-slate-900">{policyLabel(booking.cancellationPolicy)}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{policyDetail(booking.cancellationPolicy)}</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
