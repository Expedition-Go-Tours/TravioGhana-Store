import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, Loader2, Lock, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import DeferredPaymentElement, {
  type DeferredPaymentElementHandle,
} from '../booking/DeferredPaymentElement'
import PaymentMethodPicker from '../booking/PaymentMethodPicker'
import paypalMark from '../../assets/icons/paypal2.svg'
import type { ApiStayBooking } from '../../lib/staysApi'
import { createStayPaymentIntent, createStayPaypalOrder } from '../../lib/staysApi'
import { ApiError } from '../../lib/api'
import { stripeKeyMode } from '../../lib/stripe'
import {
  isPayPalSandboxApprovalUrl,
  paypalSandboxAvailable,
  resolveStayStripeTestConfig,
} from '../../lib/staysPaymentMode'
import type { PaymentMethod } from '../../lib/paymentSelection'
import { formatUsd, paymentStatusLabel } from '../../lib/staysFormat'
import { useAuthContext } from '../../context/AuthContext'
import { usePaymentCapabilities } from '../../hooks/useExpeditionBookings'

interface StayPaymentPanelProps {
  booking: ApiStayBooking
  onRefresh?: () => void
  /** Copy shown above the payment options, e.g. a pay-later deadline. */
  note?: string | null
  /** Checkout step layout: label the final action. */
  checkout?: boolean
}

function createAttemptKey(bookingId: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `stay-${bookingId}-${crypto.randomUUID()}`
  }
  return `stay-${bookingId}-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/**
 * Payment method selection + provider-specific payment UI for a marketplace
 * stay. Runs in test mode only for now:
 *  - Stripe uses a deferred Payment Element. Card fields render from a test
 *    publishable key without touching the API; the PaymentIntent is created
 *    only after the card form is complete and the customer clicks Pay.
 *  - PayPal creates a sandbox order only on an explicit Pay click and returns
 *    through /stays/payment/paypal/return.
 */
export default function StayPaymentPanel({
  booking,
  onRefresh,
  note,
  checkout = false,
}: StayPaymentPanelProps) {
  const navigate = useNavigate()
  const { promptSignIn } = useAuthContext()
  const capabilitiesQuery = usePaymentCapabilities('USD', 'now')
  const stripeTest = resolveStayStripeTestConfig(capabilitiesQuery.data)
  const paypalTestReady = paypalSandboxAvailable(capabilitiesQuery.data)

  const [method, setMethod] = useState<PaymentMethod>('card')
  const [cardState, setCardState] = useState({ ready: false, complete: false })
  const [confirming, setConfirming] = useState(false)
  const [paypalRedirecting, setPaypalRedirecting] = useState(false)
  const [cardError, setCardError] = useState<string | null>(null)
  const [paypalError, setPaypalError] = useState<string | null>(null)
  const [renderedAt] = useState(() => Date.now())
  const handleRef = useRef<DeferredPaymentElementHandle | null>(null)
  const confirmingRef = useRef(false)
  const paypalStartingRef = useRef(false)
  const intentRef = useRef<{ clientSecret: string } | null>(null)
  const [attemptKey] = useState(() => createAttemptKey(booking.id))

  const amount = Number(booking.payment?.amount ?? booking.amount) || 0
  const amountCents = Math.round(amount * 100)
  const currency = String(booking.payment?.currency || booking.currency || 'USD').toUpperCase()
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase()
  const paid = paymentStatus === 'SUCCEEDED'
  const refunded = paymentStatus === 'REFUNDED' || paymentStatus === 'PARTIALLY_REFUNDED'
  const cancelled = String(booking.status || '').toLowerCase() === 'cancelled'
  const holdExpiry = booking.holdExpiresAt
    ? new Date(booking.holdExpiresAt).getTime()
    : null
  const holdExpired = holdExpiry !== null && Number.isFinite(holdExpiry) && holdExpiry <= renderedAt

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      promptSignIn()
      return 'Please sign in to continue.'
    }
    return err instanceof Error ? err.message : 'Payment could not be started.'
  }, [promptSignIn])

  const handleCardReady = useCallback((handle: DeferredPaymentElementHandle) => {
    handleRef.current = handle
  }, [])

  const handleCardState = useCallback((state: { ready: boolean; complete: boolean }) => {
    setCardState(state)
  }, [])

  const handleMethodChange = (next: PaymentMethod) => {
    if (next === method || confirming || paypalRedirecting) return
    setMethod(next)
    setCardError(null)
    setPaypalError(null)
    if (next !== 'card') {
      handleRef.current = null
      setCardState({ ready: false, complete: false })
    }
  }

  const confirmCard = async () => {
    if (confirmingRef.current || paypalStartingRef.current) return
    if (!stripeTest.available || !stripeTest.publishableKey) {
      setCardError(stripeTest.reason || 'Card payments are available in test mode only.')
      return
    }
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      setCardError('This booking does not have a payable amount.')
      return
    }
    const handle = handleRef.current
    if (!handle) {
      setCardError('Card form is still loading. Please try again.')
      return
    }
    if (!cardState.ready || !cardState.complete) {
      setCardError('Enter your card details before paying.')
      return
    }

    const stripeKey = stripeTest.publishableKey
    confirmingRef.current = true
    setCardError(null)
    setConfirming(true)
    let keepLocked = false
    try {
      // Validate/collect the Payment Element data before creating anything
      // server-side. This never charges the card.
      const submitted = await handle.submit()
      if (submitted.error) {
        setCardError(submitted.error.message || 'Card details could not be validated.')
        return
      }

      let intent = intentRef.current
      if (!intent) {
        const result = await createStayPaymentIntent(booking.id, `${attemptKey}:intent`)
        if (result.alreadyPaid) {
          toast.success('This stay is already paid.')
          onRefresh?.()
          return
        }
        if (!result.clientSecret) throw new Error('Stripe did not return a client secret.')
        const returnedMode = stripeKeyMode(result.publishableKey)
        if (returnedMode === 'live') {
          throw new Error('Test mode only: Stripe returned a live key, so the payment was not confirmed.')
        }
        if (returnedMode !== 'test') {
          throw new Error('Stripe did not return a test publishable key, so the payment was not confirmed.')
        }
        if (result.publishableKey && result.publishableKey !== stripeKey) {
          throw new Error('Stripe test key mismatch, so the payment was not confirmed.')
        }
        intent = { clientSecret: result.clientSecret }
        intentRef.current = intent
      }

      const confirmed = await handle.confirm(intent.clientSecret)
      if (confirmed.error) {
        setCardError(confirmed.error.message || 'Card payment could not be completed.')
        return
      }
      keepLocked = true
      navigate(`/stays/bookings/${encodeURIComponent(booking.id)}?payment=processing&provider=stripe`)
    } catch (err) {
      setCardError(handleApiError(err))
    } finally {
      confirmingRef.current = false
      if (!keepLocked) setConfirming(false)
    }
  }

  const startPaypal = async () => {
    if (paypalStartingRef.current || confirmingRef.current) return
    if (!paypalTestReady) {
      setPaypalError('PayPal is available in test mode only.')
      return
    }
    paypalStartingRef.current = true
    setPaypalError(null)
    setPaypalRedirecting(true)
    try {
      const result = await createStayPaypalOrder(booking.id, `${attemptKey}:paypal`)
      if (result.alreadyPaid) {
        toast.success('This stay is already paid.')
        onRefresh?.()
        paypalStartingRef.current = false
        setPaypalRedirecting(false)
        return
      }
      const approvalUrl = String(result.approvalUrl || '').trim()
      if (!approvalUrl) throw new Error('PayPal did not return an approval link.')
      if (!isPayPalSandboxApprovalUrl(approvalUrl)) {
        throw new Error('PayPal returned a non-sandbox approval link, so the payment was not started.')
      }
      window.location.assign(approvalUrl)
    } catch (err) {
      setPaypalError(handleApiError(err))
      paypalStartingRef.current = false
      setPaypalRedirecting(false)
    }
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

  if (refunded) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
        This booking has been refunded, so online payment is closed.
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

  if (holdExpired) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        This room hold has expired, so online payment is closed. Start a new booking to continue.
      </div>
    )
  }

  const anyTestMethod = stripeTest.available || paypalTestReady
  const activeMethod: PaymentMethod =
    method === 'paypal' && paypalTestReady
      ? 'paypal'
      : method === 'card' && stripeTest.available
        ? 'card'
        : paypalTestReady
          ? 'paypal'
          : 'card'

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

      {anyTestMethod ? (
        <div className="mt-4">
          <p className="mb-3 text-sm font-bold tracking-tight text-slate-900">
            Choose payment method
          </p>
          <PaymentMethodPicker
            value={activeMethod}
            onChange={handleMethodChange}
            cardAvailable={stripeTest.available}
            paypalAvailable={paypalTestReady}
            disabled={confirming || paypalRedirecting}
          />
        </div>
      ) : (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-semibold">Test-mode payments are not available right now.</p>
          <p className="mt-1">
            {stripeTest.reason || 'Please try again shortly or choose another payment method.'}
          </p>
          {capabilitiesQuery.isError && (
            <button
              type="button"
              onClick={() => void capabilitiesQuery.refetch()}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200"
            >
              Check payment options again
            </button>
          )}
        </div>
      )}

      {activeMethod === 'card' && stripeTest.available && stripeTest.publishableKey && (
        <div className="mt-5 space-y-4">
          <DeferredPaymentElement
            publishableKey={stripeTest.publishableKey}
            amountCents={amountCents}
            currency={currency}
            returnUrl={`${window.location.origin}/stays/bookings/${encodeURIComponent(booking.id)}?payment=processing&provider=stripe`}
            email={booking.guestEmail}
            onReady={handleCardReady}
            onStateChange={handleCardState}
          />
          {cardError && (
            <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {cardError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void confirmCard()}
            disabled={!cardState.ready || !cardState.complete || confirming || paypalRedirecting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {confirming ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
            {checkout ? 'Complete booking' : `Pay ${formatUsd(amount)}`}
          </button>
          <p className="text-center text-xs text-slate-500">
            Card details are handled by Stripe in test mode. Travio never stores them.
          </p>
        </div>
      )}

      {activeMethod === 'paypal' && paypalTestReady && (
        <div className="mt-5 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <div className="flex items-start gap-3">
            <img src={paypalMark} alt="" aria-hidden="true" className="size-9 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">Continue with PayPal</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                You&apos;ll be redirected to PayPal sandbox to approve {formatUsd(amount)}. Your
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
            disabled={paypalRedirecting || confirming}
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
            PayPal sandbox handles your test payment details. Travio never stores them.
          </p>
        </div>
      )}

      <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200/50 bg-emerald-50/60 px-4 py-2.5">
        <ShieldCheck className="size-[18px] shrink-0 text-emerald-600" />
        <p className="text-[13px] font-medium leading-relaxed text-emerald-800">
          Payments are running in test mode only. We use Stripe and PayPal sandbox to test safely.
        </p>
      </div>
    </div>
  )
}
