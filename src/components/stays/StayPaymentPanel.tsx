import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, Loader2, Lock, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import CheckoutElements, { type CheckoutElementsHandle } from '../booking/CheckoutElements'
import PaymentMethodPicker from '../booking/PaymentMethodPicker'
import paypalMark from '../../assets/icons/paypal2.svg'
import type { ApiStayBooking } from '../../lib/staysApi'
import { createStayPaymentIntent, createStayPaypalOrder } from '../../lib/staysApi'
import { ApiError } from '../../lib/api'
import type { PaymentMethod } from '../../lib/paymentSelection'
import { formatUsd, paymentStatusLabel } from '../../lib/staysFormat'
import { useAuthContext } from '../../context/AuthContext'

interface StayPaymentPanelProps {
  booking: ApiStayBooking
  onRefresh?: () => void
  /** Copy shown above the payment options, e.g. a pay-later deadline. */
  note?: string | null
  /** Checkout step layout: auto-open card fields and label the final action. */
  checkout?: boolean
}

/**
 * Payment method selection + provider-specific payment UI for a marketplace
 * stay. Card uses Stripe's Payment Element; PayPal creates a hosted order and
 * returns through /stays/payment/paypal/return.
 */
export default function StayPaymentPanel({
  booking,
  onRefresh,
  note,
  checkout = false,
}: StayPaymentPanelProps) {
  const navigate = useNavigate()
  const { promptSignIn } = useAuthContext()
  const [method, setMethod] = useState<PaymentMethod>('card')
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [publishableKey, setPublishableKey] = useState<string | null>(null)
  const [cardLoading, setCardLoading] = useState(false)
  const [cardReady, setCardReady] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [paypalRedirecting, setPaypalRedirecting] = useState(false)
  const [cardError, setCardError] = useState<string | null>(null)
  const [paypalError, setPaypalError] = useState<string | null>(null)
  const handleRef = useRef<CheckoutElementsHandle | null>(null)
  const cardStartingRef = useRef(false)
  const autoStartedRef = useRef(false)

  const amount = Number(booking.payment?.amount ?? booking.amount) || 0
  const paid = booking.paymentStatus === 'SUCCEEDED'
  const cancelled = String(booking.status || '').toLowerCase() === 'cancelled'

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      promptSignIn()
      return 'Please sign in to continue.'
    }
    return err instanceof Error ? err.message : 'Payment could not be started.'
  }, [promptSignIn])

  const startCard = async () => {
    if (cardStartingRef.current) return
    cardStartingRef.current = true
    setCardError(null)
    setCardLoading(true)
    try {
      const result = await createStayPaymentIntent(booking.id)
      if (result.alreadyPaid) {
        toast.success('This stay is already paid.')
        onRefresh?.()
        return
      }
      if (!result.clientSecret) throw new Error('Stripe did not return a client secret.')
      setClientSecret(result.clientSecret)
      setPublishableKey(result.publishableKey || null)
    } catch (err) {
      setCardError(handleApiError(err))
    } finally {
      cardStartingRef.current = false
      setCardLoading(false)
    }
  }

  const startPaypal = async () => {
    if (paypalRedirecting) return
    setPaypalError(null)
    setPaypalRedirecting(true)
    try {
      const result = await createStayPaypalOrder(booking.id)
      if (result.alreadyPaid) {
        toast.success('This stay is already paid.')
        onRefresh?.()
        setPaypalRedirecting(false)
        return
      }
      if (!result.approvalUrl) throw new Error('PayPal did not return an approval link.')
      window.location.assign(result.approvalUrl)
    } catch (err) {
      setPaypalError(handleApiError(err))
      setPaypalRedirecting(false)
    }
  }

  useEffect(() => {
    if (paid || cancelled || autoStartedRef.current) return
    autoStartedRef.current = true
    void startCard()
    // Card is the default method, so prepare its Payment Element on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleMethodChange = (next: PaymentMethod) => {
    if (next === method || confirming || paypalRedirecting) return
    setMethod(next)
    setCardError(null)
    setPaypalError(null)
    if (next === 'paypal') {
      handleRef.current = null
      setCardReady(false)
    } else if (!clientSecret && !cardStartingRef.current) {
      void startCard()
    }
  }

  const confirmCard = async () => {
    const handle = handleRef.current
    if (!handle) {
      setCardError('Card form is still loading. Please try again.')
      return
    }
    setCardError(null)
    setConfirming(true)
    const result = await handle.confirm()
    if (result.error) {
      setCardError(result.error.message || 'Card payment could not be completed.')
      setConfirming(false)
      return
    }
    navigate(`/stays/bookings/${encodeURIComponent(booking.id)}?payment=processing&provider=stripe`)
  }

  if (paid) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <p className="flex items-center gap-2 font-semibold">
          <Lock size={16} /> {paymentStatusLabel(booking.paymentStatus)}
        </p>
        <p className="mt-1 text-emerald-800">
          {formatUsd(amount)} paid
          {booking.payment?.paidAt ? ` on ${new Date(booking.payment.paidAt).toLocaleDateString('en-GB')}` : ''}.
        </p>
      </div>
    )
  }

  if (cancelled) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
        This booking was cancelled, so online payment is closed.
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {checkout ? 'How do you want to pay?' : 'Pay for your stay'}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {note || (checkout
              ? 'Choose a payment method to complete your reservation. The amount is charged in USD.'
              : 'Pay securely by card or PayPal. The amount is charged in USD.')}
          </p>
        </div>
        <div className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-900">
          {formatUsd(amount)}
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-3 text-sm font-bold tracking-tight text-slate-900">
          Choose payment method
        </p>
        <PaymentMethodPicker
          value={method}
          onChange={handleMethodChange}
          disabled={confirming || paypalRedirecting}
        />
      </div>

      {method === 'card' && (
        <div className="mt-5 space-y-4">
          {clientSecret ? (
            <>
              <CheckoutElements
                clientSecret={clientSecret}
                publishableKey={publishableKey}
                returnUrl={`${window.location.origin}/stays/bookings/${encodeURIComponent(booking.id)}?payment=processing&provider=stripe`}
                email={booking.guestEmail}
                onReady={(handle) => {
                  handleRef.current = handle
                  setCardReady(true)
                }}
              />
              {cardError && (
                <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {cardError}
                </p>
              )}
              <button
                type="button"
                onClick={() => void confirmCard()}
                disabled={!cardReady || confirming}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {confirming ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
                {checkout ? 'Complete booking' : `Pay ${formatUsd(amount)}`}
              </button>
              <p className="text-center text-xs text-slate-500">
                Card details are handled by Stripe. Travio never stores them.
              </p>
            </>
          ) : cardError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p role="alert">{cardError}</p>
              <button
                type="button"
                onClick={() => void startCard()}
                disabled={cardLoading}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100 disabled:opacity-60"
              >
                {cardLoading ? <Loader2 size={14} className="animate-spin" /> : null}
                Try card payment again
              </button>
            </div>
          ) : (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600"
            >
              <Loader2 size={16} className="animate-spin text-emerald-600" />
              Preparing secure card payment…
            </div>
          )}
        </div>
      )}

      {method === 'paypal' && (
        <div className="mt-5 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <div className="flex items-start gap-3">
            <img src={paypalMark} alt="" aria-hidden="true" className="size-9 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">Continue with PayPal</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                You&apos;ll be redirected to PayPal to approve {formatUsd(amount)} securely. Your
                room stays held while you finish, and you&apos;ll return to Travio to confirm the
                payment.
              </p>
            </div>
          </div>
          {paypalError && (
            <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {paypalError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void startPaypal()}
            disabled={paypalRedirecting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {paypalRedirecting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <ExternalLink size={16} />
            )}
            {paypalRedirecting
              ? 'Redirecting to PayPal…'
              : `Pay with PayPal — ${formatUsd(amount)}`}
          </button>
          <p className="text-center text-xs text-slate-500">
            PayPal handles your payment details. Travio never stores them.
          </p>
        </div>
      )}

      <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200/50 bg-emerald-50/60 px-4 py-2.5">
        <ShieldCheck className="size-[18px] shrink-0 text-emerald-600" />
        <p className="text-[13px] font-medium leading-relaxed text-emerald-800">
          Your payment is secure. We use Stripe and PayPal to keep your information safe.
        </p>
      </div>
    </div>
  )
}
