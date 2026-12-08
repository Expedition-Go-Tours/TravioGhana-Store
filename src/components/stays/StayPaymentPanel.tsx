import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CreditCard, Loader2, Lock, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import CheckoutElements, { type CheckoutElementsHandle } from '../booking/CheckoutElements'
import type { ApiStayBooking } from '../../lib/staysApi'
import { createStayPaymentIntent, createStayPaypalOrder } from '../../lib/staysApi'
import { ApiError } from '../../lib/api'
import { formatUsd, paymentStatusLabel } from '../../lib/staysFormat'
import { useAuthContext } from '../../context/AuthContext'

type PayState = 'idle' | 'card' | 'paypal' | 'confirming'

interface StayPaymentPanelProps {
  booking: ApiStayBooking
  onRefresh?: () => void
  /** Copy shown above the payment options, e.g. a pay-later deadline. */
  note?: string | null
  /** Checkout step layout: auto-open card fields and label the final action. */
  checkout?: boolean
}

/**
 * Provider choice + Stripe Payment Element for a marketplace stay.
 *
 * The booking and its StayPayment row are created by the checkout page; this
 * panel only turns the existing row into a charge. PayPal leaves the app for
 * approval and returns through /stays/payment/paypal/return.
 */
export default function StayPaymentPanel({
  booking,
  onRefresh,
  note,
  checkout = false,
}: StayPaymentPanelProps) {
  const navigate = useNavigate()
  const { promptSignIn } = useAuthContext()
  const [provider, setProvider] = useState<'STRIPE' | 'PAYPAL'>('STRIPE')
  const [state, setState] = useState<PayState>('idle')
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const handleRef = useRef<CheckoutElementsHandle | null>(null)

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
    setError(null)
    setState('card')
    try {
      const result = await createStayPaymentIntent(booking.id)
      if (result.alreadyPaid) {
        toast.success('This stay is already paid.')
        onRefresh?.()
        return
      }
      if (!result.clientSecret) throw new Error('Stripe did not return a client secret.')
      setClientSecret(result.clientSecret)
      setState('idle')
    } catch (err) {
      setError(handleApiError(err))
      setState('idle')
    }
  }

  const startPaypal = async () => {
    setError(null)
    setState('paypal')
    try {
      const result = await createStayPaypalOrder(booking.id)
      if (result.alreadyPaid) {
        toast.success('This stay is already paid.')
        onRefresh?.()
        return
      }
      if (!result.approvalUrl) throw new Error('PayPal did not return an approval link.')
      window.location.assign(result.approvalUrl)
    } catch (err) {
      setError(handleApiError(err))
      setState('idle')
    }
  }

  const autoStartedRef = useRef(false)
  useEffect(() => {
    if (!checkout || autoStartedRef.current) return
    autoStartedRef.current = true
    void startCard()
    // The auto-open is a one-shot for the checkout step; provider changes are
    // user-driven from here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkout])

  const confirmCard = async () => {
    const handle = handleRef.current
    if (!handle) return
    setError(null)
    setState('confirming')
    const result = await handle.confirm()
    if (result.error) {
      setError(result.error.message || 'Card payment could not be completed.')
      setState('idle')
      return
    }
    navigate(`/stays/bookings/${encodeURIComponent(booking.id)}?payment=processing&provider=stripe`)
  }

  if (paid) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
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
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
        This booking was cancelled, so online payment is closed.
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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

      {(!clientSecret || checkout) && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => { setProvider('STRIPE'); if (!clientSecret) void startCard() }}
            disabled={state !== 'idle'}
            className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
              provider === 'STRIPE' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
            } disabled:opacity-60`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CreditCard size={18} /> Card
            </span>
            {state === 'card' ? <Loader2 size={16} className="animate-spin" /> : <span className="text-xs text-slate-500">Stripe</span>}
          </button>
          <button
            type="button"
            onClick={() => { setProvider('PAYPAL'); void startPaypal() }}
            disabled={state !== 'idle'}
            className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
              provider === 'PAYPAL' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
            } disabled:opacity-60`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Wallet size={18} /> PayPal
            </span>
            {state === 'paypal' ? <Loader2 size={16} className="animate-spin" /> : <span className="text-xs text-slate-500">PayPal</span>}
          </button>
        </div>
      )}

      {clientSecret && (
        <div className="mt-5 space-y-4">
          <CheckoutElements
            clientSecret={clientSecret}
            returnUrl={`${window.location.origin}/stays/bookings/${encodeURIComponent(booking.id)}?payment=processing&provider=stripe`}
            email={booking.guestEmail}
            onReady={(handle) => {
              handleRef.current = handle
              setReady(true)
            }}
          />
          <button
            type="button"
            onClick={() => void confirmCard()}
            disabled={!ready || state === 'confirming'}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state === 'confirming' ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
            {checkout ? 'Complete booking' : `Pay ${formatUsd(amount)}`}
          </button>
          <p className="text-center text-xs text-slate-500">
            Card details are handled by Stripe. Travio never stores them.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  )
}
