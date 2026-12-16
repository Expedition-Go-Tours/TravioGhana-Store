import { useId, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BedDouble,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  CreditCard,
  Hash,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  User,
  Users,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import type { ApiStayBooking } from '../../lib/staysApi'
import { cancelStayBooking } from '../../lib/staysApi'
import { getOrCreateConversation } from '../../chat/chatApi'
import { canReviewStayBooking } from '../../lib/stayReviews'
import {
  bookingPaymentBadgeLabel,
  bookingStatusLabel,
  bookingStatusTone,
  formatStayDate,
  formatStayDateRangeCompact,
  formatUsd,
  paymentStatusTone,
  policyDetail,
  policyLabel,
  refundLabel,
} from '../../lib/staysFormat'
import './StayBookingCard.css'

const TONE_CLASS: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-700 ring-amber-200',
  bad: 'bg-rose-50 text-rose-700 ring-rose-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
}

function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${TONE_CLASS[tone] || TONE_CLASS.neutral}`}>
      {children}
    </span>
  )
}

function DetailLabel({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
      <Icon size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
      {children}
    </dt>
  )
}

function SectionHeading({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
        <Icon size={14} aria-hidden="true" />
      </span>
      {children}
    </h3>
  )
}

interface StayBookingCardProps {
  booking: ApiStayBooking
  /** Optional extra action rendered in the expanded action row. */
  extraAction?: ReactNode
  /** Called after a card-level mutation such as cancelling a booking. */
  onRefresh?: () => void
  className?: string
}

export default function StayBookingCard({
  booking,
  extraAction,
  onRefresh,
  className = '',
}: StayBookingCardProps) {
  const navigate = useNavigate()
  const detailsId = useId()
  const [open, setOpen] = useState(false)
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
  const paymentBadge = cancelled || paid ? null : bookingPaymentBadgeLabel(booking.status, booking.paymentStatus)
  const showPaidCheck = paid && !cancelled
  const paymentProvider = String(booking.payment?.provider || '').toUpperCase()
  const paymentProviderLabel = paymentProvider === 'PAYPAL'
    ? 'PayPal'
    : paymentProvider === 'STRIPE'
      ? 'Card (Stripe)'
      : null
  const paymentTimingLabel = booking.paymentTiming === 'later' ? 'Reserve & Pay Later' : 'Pay now'
  const nonRefundable = /non[- ]?refund/i.test(String(booking.cancellationPolicy?.cancellation || booking.cancellationPolicy?.type || ''))
  const roomLabel = booking.roomName || booking.room || 'Room'
  const guestSummary = `${adults} adult${adults === 1 ? '' : 's'}${children > 0 ? `, ${children} child${children === 1 ? '' : 'ren'}` : ''} · ${roomsCount} room${roomsCount === 1 ? '' : 's'}`
  const subtitle = `${roomLabel} · ${guestSummary}`
  const showActions = Boolean(
    extraAction
    || (booking.supplierId && !cancelled)
    || reviewable
    || (booking.paymentLink && !paid && !cancelled)
    || (!paid && !cancelled)
    || canCancel,
  )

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

  const handleCopyPaymentLink = () => {
    const link = booking.paymentLink
    if (!link || !navigator.clipboard) {
      toast.error('Copying is not available in this browser.')
      return
    }
    void navigator.clipboard.writeText(link)
      .then(() => toast.success('Payment link copied.'))
      .catch(() => toast.error('Could not copy the payment link.'))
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
      onRefresh?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel this booking.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <article className={`stay-booking-card ${className}`.trim()}>
      <div className="stay-booking-card__summary">
        <div className="stay-booking-card__media">
          {booking.propertyCoverPhoto ? (
            <img
              src={booking.propertyCoverPhoto}
              alt={`${booking.propertyName || 'Stay'} cover photo`}
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-50 via-slate-50 to-slate-100 text-emerald-700">
              <BedDouble size={24} strokeWidth={1.6} aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="stay-booking-card__header">
          <div className="stay-booking-card__title-row">
            <h2 className="stay-booking-card__title" title={booking.propertyName || 'Stay booking'}>
              {booking.propertyName || 'Stay booking'}
            </h2>
            <div className="stay-booking-card__status">
              <Badge tone={bookingStatusTone(booking.status)}>{statusLabel}</Badge>
              {paymentBadge ? (
                <Badge tone={paymentStatusTone(booking.paymentStatus)}>{paymentBadge}</Badge>
              ) : null}
            </div>
          </div>
          {booking.propertyAddress ? (
            <p className="stay-booking-card__address" title={booking.propertyAddress}>
              <MapPin size={15} aria-hidden="true" />
              <span>{booking.propertyAddress}</span>
            </p>
          ) : null}
        </div>

        <div className="stay-booking-card__stay-info">
          <p className="stay-booking-card__subtitle" title={subtitle}>{subtitle}</p>
          <div className="stay-booking-card__meta">
            <span className="stay-booking-card__meta-group">
              <span className="stay-booking-card__meta-item" title={formatStayDateRangeCompact(booking.checkIn, booking.checkOut)}>
                <CalendarDays size={14} aria-hidden="true" />
                <span>{formatStayDateRangeCompact(booking.checkIn, booking.checkOut)}</span>
              </span>
              <span className="stay-booking-card__meta-dot" aria-hidden="true">·</span>
              <span className="stay-booking-card__meta-item">
                <Users size={14} aria-hidden="true" />
                <span>{adults + children} guest{adults + children === 1 ? '' : 's'}</span>
              </span>
            </span>
            <span className="stay-booking-card__meta-item stay-booking-card__meta-ref" title={booking.bookingNumber}>
              <span className="stay-booking-card__meta-dot" aria-hidden="true">·</span>
              <Hash size={13} aria-hidden="true" />
              <span>{booking.bookingNumber}</span>
            </span>
          </div>
        </div>

        <div className="stay-booking-card__footer">
          <div className="stay-booking-card__price-group">
            <span className="stay-booking-card__price">{formatUsd(total)}</span>
            {showPaidCheck ? (
              <span className="stay-booking-card__paid-check" role="img" aria-label="Paid" title="Paid">
                <Check size={16} strokeWidth={2.8} aria-hidden="true" />
              </span>
            ) : null}
          </div>
          <div className="stay-booking-card__chips">
            <span
              className={`stay-booking-card__chip ${nonRefundable ? 'stay-booking-card__chip--neutral' : 'stay-booking-card__chip--good'}`}
              title={policyLabel(booking.cancellationPolicy)}
            >
              <ShieldCheck size={12} aria-hidden="true" />
              {nonRefundable ? 'Non-refundable' : 'Free cancellation'}
            </span>
          </div>
          <button
            type="button"
            className="stay-booking-card__caret"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls={detailsId}
            aria-label={open ? 'Hide booking details' : 'Show booking details'}
            title={open ? 'Hide booking details' : 'Show booking details'}
          >
            <span className="stay-booking-card__caret-label">
              {open ? 'Hide Details' : 'View Details'}
            </span>
            <ChevronDown size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        id={detailsId}
        className={`stay-booking-card__details-shell${open ? ' is-open' : ''}`}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="stay-booking-card__details-clip">
          <div className="stay-booking-card__details border-t border-slate-100 bg-slate-50/70 p-4 sm:p-6">
            <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <SectionHeading icon={CalendarDays}>Stay details</SectionHeading>
                <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <div>
                    <DetailLabel icon={CalendarDays}>Check-in</DetailLabel>
                    <dd className="mt-1 font-medium text-slate-900">{formatStayDate(booking.checkIn)}</dd>
                  </div>
                  <div>
                    <DetailLabel icon={CalendarDays}>Check-out</DetailLabel>
                    <dd className="mt-1 font-medium text-slate-900">{formatStayDate(booking.checkOut)}</dd>
                  </div>
                  <div>
                    <DetailLabel icon={BedDouble}>Room</DetailLabel>
                    <dd className="mt-1 font-medium text-slate-900">{roomLabel}</dd>
                  </div>
                  <div>
                    <DetailLabel icon={BedDouble}>Rate plan</DetailLabel>
                    <dd className="mt-1 font-medium text-slate-900">{booking.ratePlanName || 'Standard rate'}</dd>
                  </div>
                  <div>
                    <DetailLabel icon={Users}>Guests &amp; rooms</DetailLabel>
                    <dd className="mt-1 font-medium text-slate-900">{guestSummary}</dd>
                    <dd className="mt-0.5 text-xs text-slate-500">
                      {adults + children} guest{adults + children === 1 ? '' : 's'} total
                      {childAges.length > 0
                        ? ` · child age${childAges.length === 1 ? '' : 's'}: ${childAges.map((age) => (age == null ? '—' : age)).join(', ')}`
                        : ''}
                    </dd>
                  </div>
                  <div>
                    <DetailLabel icon={Clock3}>Nights</DetailLabel>
                    <dd className="mt-1 font-medium text-slate-900">{booking.nights} night{booking.nights === 1 ? '' : 's'}</dd>
                  </div>
                  {booking.propertyAddress ? (
                    <div className="sm:col-span-2">
                      <DetailLabel icon={MapPin}>Property address</DetailLabel>
                      <dd className="mt-1 font-medium text-slate-900">{booking.propertyAddress}</dd>
                    </div>
                  ) : null}
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <SectionHeading icon={Users}>Guest details</SectionHeading>
                <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 text-[15px] sm:grid-cols-2">
                  <div className="min-w-0">
                    <DetailLabel icon={User}>Full name</DetailLabel>
                    <dd className="mt-2 break-words font-semibold text-slate-900">{guestFullName}</dd>
                  </div>
                  <div className="min-w-0">
                    <DetailLabel icon={Mail}>Email</DetailLabel>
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
                    <DetailLabel icon={Phone}>Phone</DetailLabel>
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
                    <DetailLabel icon={Hash}>Booking reference</DetailLabel>
                    <dd className="mt-2 break-all font-mono text-base font-bold tracking-tight text-slate-900">
                      {booking.bookingNumber}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <SectionHeading icon={CreditCard}>Price &amp; payment</SectionHeading>
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold tracking-tight text-slate-900">{formatUsd(total)}</span>
                  {booking.payment?.sourceAmountGhs ? (
                    <span className="text-xs text-slate-500">
                      GHS {Number(booking.payment.sourceAmountGhs).toFixed(2)} at {Number(booking.payment.fxRate || 0).toFixed(2)} GHS/USD
                    </span>
                  ) : null}
                </div>
                <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-slate-100 pt-3 text-sm sm:grid-cols-2">
                  <div>
                    <DetailLabel icon={CreditCard}>Payment timing</DetailLabel>
                    <dd className="mt-1 font-medium text-slate-900">{paymentTimingLabel}</dd>
                  </div>
                  {paymentProviderLabel ? (
                    <div>
                      <DetailLabel icon={CreditCard}>Payment method</DetailLabel>
                      <dd className="mt-1 font-medium text-slate-900">{paymentProviderLabel}</dd>
                    </div>
                  ) : null}
                  {booking.payment?.paidAt ? (
                    <div>
                      <DetailLabel icon={Clock3}>Paid on</DetailLabel>
                      <dd className="mt-1 font-medium text-slate-900">
                        {formatStayDate(String(booking.payment.paidAt).slice(0, 10))}
                      </dd>
                    </div>
                  ) : null}
                  {booking.paymentTiming === 'later' && booking.paymentDueAt ? (
                    <div>
                      <DetailLabel icon={Clock3}>Payment due</DetailLabel>
                      <dd className="mt-1 font-medium text-slate-900">
                        {formatStayDate(String(booking.paymentDueAt).slice(0, 10))}
                      </dd>
                    </div>
                  ) : null}
                  {booking.createdAt ? (
                    <div>
                      <DetailLabel icon={CalendarDays}>Booked on</DetailLabel>
                      <dd className="mt-1 font-medium text-slate-900">
                        {new Date(booking.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <SectionHeading icon={MessageCircle}>Special requests</SectionHeading>
                {booking.specialRequests ? (
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{booking.specialRequests}</p>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">No special requests provided.</p>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-2">
                <SectionHeading icon={ShieldCheck}>Cancellation &amp; refunds</SectionHeading>
                <p className="mt-3 text-sm font-semibold text-slate-900">{policyLabel(booking.cancellationPolicy)}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{policyDetail(booking.cancellationPolicy)}</p>

                {refunds.length > 0 ? (
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                    {refunds.map((refund) => (
                      <li key={refund.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-slate-700">{refundLabel(refund)}</span>
                        <span className="text-xs text-slate-500">
                          {refund.completedAt || refund.createdAt
                            ? formatStayDate(String(refund.completedAt || refund.createdAt).slice(0, 10))
                            : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {cancelled ? (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
                    <p className="flex items-center gap-2 font-semibold">
                      <XCircle size={15} aria-hidden="true" /> Cancellation details
                    </p>
                    <p className="mt-1">{booking.reason || 'This reservation is no longer active.'}</p>
                    {booking.refundAmount ? <p className="mt-1">Refund recorded: {formatUsd(booking.refundAmount)}</p> : null}
                    {String(booking.refundStatus || '').toUpperCase() === 'FAILED' ? (
                      <p className="mt-1 font-semibold">The refund could not be started. Our support team will follow up.</p>
                    ) : null}
                  </div>
                ) : null}
              </section>
            </div>

            {showActions ? (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 sm:mt-5 sm:gap-2.5">
                {booking.supplierId && !cancelled ? (
                  <button
                    type="button"
                    onClick={() => void handleMessageProperty()}
                    disabled={chatLoading}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 disabled:opacity-60"
                  >
                    {chatLoading ? <Loader2 size={14} className="animate-spin" /> : <MessageCircle size={14} aria-hidden="true" />}
                    Message property
                  </button>
                ) : null}

                {reviewable ? (
                  <Link
                    to={`/stays/bookings/${encodeURIComponent(booking.id)}/review`}
                    className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    <Star size={14} aria-hidden="true" /> Write a review
                  </Link>
                ) : null}

                {!paid && !cancelled ? (
                  <Link
                    to={`/stays/bookings/${encodeURIComponent(booking.id)}`}
                    className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    <CreditCard size={14} aria-hidden="true" /> Complete payment
                  </Link>
                ) : null}

                {booking.paymentLink && !paid && !cancelled ? (
                  <button
                    type="button"
                    onClick={handleCopyPaymentLink}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400"
                  >
                    <Copy size={14} aria-hidden="true" /> Copy payment link
                  </button>
                ) : null}

                {extraAction}

                {canCancel ? (
                  <button
                    type="button"
                    onClick={() => void handleCancel()}
                    disabled={cancelling}
                    className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 sm:ml-auto"
                  >
                    {cancelling ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} aria-hidden="true" />}
                    Cancel booking
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  )
}
