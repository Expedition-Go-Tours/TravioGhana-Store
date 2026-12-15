import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, BedDouble, CalendarDays, Check, Clock3, Copy, Loader2, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Star, Users, XCircle,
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
  policyBadge,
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
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${TONE_CLASS[tone] || TONE_CLASS.neutral}`}>
      {children}
    </span>
  )
}

interface StayBookingManageViewProps {
  booking: ApiStayBooking
  onRefresh: () => void
  /** Extra banner, e.g. "confirming payment with Stripe". */
  banner?: ReactNode
}

export default function StayBookingManageView({ booking, onRefresh, banner }: StayBookingManageViewProps) {
  const navigate = useNavigate()
  const [cancelling, setCancelling] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [refCopied, setRefCopied] = useState(false)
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
  const policy = booking.cancellationPolicy
  const nonRefundable = /non[- ]?refund/i.test(String(policy?.cancellation || policy?.type || ''))
  const paymentTimingLabel = booking.paymentTiming === 'later' ? 'Reserve & Pay Later' : 'Pay now'
  const paymentProvider = String(booking.payment?.provider || '').toUpperCase()
  const paymentProviderLabel = paymentProvider === 'PAYPAL'
    ? 'PayPal'
    : paymentProvider === 'STRIPE'
      ? 'Card (Stripe)'
      : null
  const hasSecondaryActions = Boolean(
    (booking.supplierId && !cancelled)
    || reviewable
    || (booking.paymentLink && !paid && !cancelled),
  )
  const showPayLaterNote = !paid && !cancelled && booking.paymentTiming === 'later'
  const showActions = hasSecondaryActions || canCancel || showPayLaterNote

  const handleCopyReference = () => {
    const value = booking.bookingNumber
    if (!value) return
    if (!navigator.clipboard) {
      toast.error('Copying is not available in this browser.')
      return
    }
    void navigator.clipboard.writeText(value)
      .then(() => {
        setRefCopied(true)
        window.setTimeout(() => setRefCopied(false), 1800)
      })
      .catch(() => toast.error('Could not copy the booking reference.'))
  }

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
            ? `${formatUsd(refund.amount)} refunded.`
            : `${formatUsd(refund.amount)} refund pending.`,
        )
      } else if (Number(result.refundAmount || 0) > 0) {
        toast.error(
          `The ${formatUsd(Number(result.refundAmount))} refund could not be started. Our team will follow up.`,
        )
      } else {
        toast.success('Cancelled. No refund applies under this rate plan.')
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
      <header className="w-full border-b border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <Link
            to="/stays/bookings"
            className="mb-4 inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
          >
            <ArrowLeft size={16} /> Back to stay bookings
          </Link>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-4 sm:gap-5">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-slate-100 sm:h-28 sm:w-28">
                {booking.propertyCoverPhoto ? (
                  <img
                    src={booking.propertyCoverPhoto}
                    alt={`${booking.propertyName || 'Stay'} cover photo`}
                    className="absolute inset-0 h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <BedDouble size={28} />
                  </div>
                )}
              </div>

              <div className="min-w-0 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-mono text-xs font-medium uppercase tracking-wider text-slate-500">
                    {booking.bookingNumber}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyReference}
                    aria-label="Copy booking reference"
                    className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    {refCopied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                  {refCopied ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600">
                      Copied
                    </span>
                  ) : null}
                </div>

                <h1 className="mt-1.5 text-xl font-bold leading-snug tracking-tight text-slate-900 sm:text-2xl">
                  {booking.propertyName || 'Stay booking'}
                </h1>

                <div className="mt-1.5 flex flex-col gap-1 text-sm text-slate-500">
                  {booking.propertyAddress ? (
                    <p className="flex items-start gap-1.5">
                      <MapPin size={15} className="mt-0.5 shrink-0 text-slate-400" />
                      <span>{booking.propertyAddress}</span>
                    </p>
                  ) : null}
                  <p className="flex items-start gap-1.5">
                    <BedDouble size={15} className="mt-0.5 shrink-0 text-slate-400" />
                    <span>
                      {booking.roomName || booking.room || 'Room'}
                      {booking.ratePlanName ? ` · ${booking.ratePlanName}` : ''}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end sm:pt-0.5">
              <Badge tone={bookingStatusTone(booking.status)}>{statusLabel}</Badge>
              {paymentBadge ? (
                <Badge tone={paymentStatusTone(booking.paymentStatus)}>{paymentBadge}</Badge>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[820px] px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-8">
        {banner ? <div className="mb-4">{banner}</div> : null}

        <div className="space-y-4">
          {cancelled ? (
            <section className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
              <XCircle size={18} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold text-rose-800">
                  {booking.reason || 'This reservation is no longer active.'}
                </p>
                <p className="mt-0.5 text-rose-700/90">Online payment is closed for this booking.</p>
                {booking.refundAmount ? (
                  <p className="mt-1.5 text-rose-700">Refund recorded: {formatUsd(booking.refundAmount)}</p>
                ) : null}
                {String(booking.refundStatus || '').toUpperCase() === 'FAILED' ? (
                  <p className="mt-1.5 font-semibold text-rose-800">
                    The refund could not be started. Our support team will follow up.
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}

          {!paid && !cancelled ? (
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
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <CalendarDays size={14} /> Dates
              </h2>
              <p className="mt-2 text-[15px] font-semibold text-slate-900">
                {formatStayDateRange(booking.checkIn, booking.checkOut)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {booking.nights} night{booking.nights === 1 ? '' : 's'}
              </p>
            </section>

            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Users size={14} /> Guests &amp; rooms
              </h2>
              <p className="mt-2 text-[15px] font-semibold text-slate-900">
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
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Guest details
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-slate-400">Full name</dt>
                <dd className="mt-1 break-words font-semibold text-slate-900">{guestFullName}</dd>
              </div>
              <div className="min-w-0">
                <dt className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Mail size={12} /> Email
                </dt>
                <dd className="mt-1 break-all font-semibold text-slate-900">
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
                <dt className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Phone size={12} /> Phone
                </dt>
                <dd className="mt-1 break-all font-semibold text-slate-900">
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
                <dt className="text-xs text-slate-400">Booking reference</dt>
                <dd className="mt-1 break-all font-mono font-medium text-slate-900">{booking.bookingNumber}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Price
            </h2>
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
                {formatUsd(total)}
              </p>
              {booking.payment?.sourceAmountGhs ? (
                <span className="text-xs text-slate-500">
                  GHS {Number(booking.payment.sourceAmountGhs).toFixed(2)} at {Number(booking.payment.fxRate || 0).toFixed(2)} GHS/USD
                </span>
              ) : null}
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
              {booking.ratePlanName ? (
                <div>
                  <dt className="text-xs text-slate-400">Rate plan</dt>
                  <dd className="mt-1 font-semibold text-slate-900">{booking.ratePlanName}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-slate-400">Payment timing</dt>
                <dd className="mt-1 font-semibold text-slate-900">{paymentTimingLabel}</dd>
              </div>
              {paymentProviderLabel ? (
                <div>
                  <dt className="text-xs text-slate-400">Payment method</dt>
                  <dd className="mt-1 font-semibold text-slate-900">{paymentProviderLabel}</dd>
                </div>
              ) : null}
              {paid && booking.payment?.paidAt ? (
                <div>
                  <dt className="text-xs text-slate-400">Paid on</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {formatStayDate(String(booking.payment.paidAt).slice(0, 10))}
                  </dd>
                </div>
              ) : null}
              {booking.createdAt ? (
                <div>
                  <dt className="text-xs text-slate-400">Booked on</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {new Date(booking.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Cancellation terms
              </h2>
              <Badge tone={nonRefundable ? 'neutral' : 'good'}>
                <ShieldCheck size={12} /> {policyBadge(policy)}
              </Badge>
            </div>
            <p className="mt-2.5 text-sm font-semibold text-slate-900 sm:text-[15px]">
              {policyLabel(policy)}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {policyDetail(policy)}
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Special requests
            </h2>
            {booking.specialRequests ? (
              <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{booking.specialRequests}</p>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No special requests provided.</p>
            )}
          </section>

          {refunds.length > 0 ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Refunds
              </h2>
              <ul className="mt-3 space-y-2">
                {refunds.map((refund) => (
                  <li key={refund.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-700">{refundLabel(refund)}</span>
                    <span className="text-xs text-slate-500">
                      {refund.completedAt || refund.createdAt
                        ? formatStayDate(String(refund.completedAt || refund.createdAt).slice(0, 10))
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {showActions ? (
            <section className="space-y-3 pt-1">
              {hasSecondaryActions ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {booking.supplierId && !cancelled ? (
                    <button
                      type="button"
                      onClick={() => void handleMessageProperty()}
                      disabled={chatLoading}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400 disabled:opacity-60"
                    >
                      {chatLoading ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
                      Message property
                    </button>
                  ) : null}

                  {reviewable ? (
                    <Link
                      to={`/stays/bookings/${encodeURIComponent(booking.id)}/review`}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <Star size={16} /> Write a review
                    </Link>
                  ) : null}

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
                </div>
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

              {showPayLaterNote ? (
                <p className="flex items-start gap-2 text-xs text-slate-500">
                  <Clock3 size={14} className="mt-0.5 shrink-0" />
                  Unpaid holds are released automatically when the payment deadline passes.
                </p>
              ) : null}
            </section>
          ) : null}
        </div>
      </main>
    </div>
  )
}
