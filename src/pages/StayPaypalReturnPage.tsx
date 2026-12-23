import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Loader2, Lock, XCircle } from 'lucide-react'
import SEO from '../components/SEO'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { captureStayPaypal, getStayBooking } from '../lib/staysApi'
import { ApiError } from '../lib/api'

type ReturnState = 'working' | 'error'

/**
 * PayPal returns the buyer here from Stays checkout. Capture is only attempted
 * for an explicit sandbox approval return that carries both our booking ref
 * and PayPal's order token/PayerID; a bare URL or cancel return never calls
 * the capture endpoint. The server still verifies approval and idempotency.
 */
export default function StayPaypalReturnPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const bookingId = searchParams.get('bookingId')
  const orderId = searchParams.get('token') || searchParams.get('orderId')
  const payerId = searchParams.get('PayerID') || searchParams.get('payerId')
  const cancelled =
    searchParams.get('cancel') === 'true' ||
    searchParams.get('cancelled') === 'true' ||
    searchParams.get('paypal') === 'cancelled'
  const returnPath = `${window.location.pathname}${window.location.search}`
  const captureKey = bookingId && orderId ? `${bookingId}:${orderId}` : null

  const [state, setState] = useState<ReturnState>('working')
  const [message, setMessage] = useState<string | null>(null)
  const captureStartedRef = useRef<string | null>(null)

  const canCapture = Boolean(
    user && bookingId && orderId && payerId && !cancelled,
  )

  useEffect(() => {
    if (!canCapture || !bookingId || !orderId || !captureKey) return
    if (captureStartedRef.current === captureKey) return
    captureStartedRef.current = captureKey

    const run = async () => {
      try {
        const booking = await getStayBooking(bookingId)

        if (booking.paymentStatus === 'SUCCEEDED') {
          navigate(`/stays/bookings/${encodeURIComponent(booking.id)}`, { replace: true })
          return
        }
        const status = String(booking.status || '').toLowerCase()
        const paymentStatus = String(booking.paymentStatus || '').toUpperCase()
        if (
          status === 'cancelled' ||
          paymentStatus === 'REFUNDED' ||
          paymentStatus === 'PARTIALLY_REFUNDED' ||
          paymentStatus === 'CANCELLED'
        ) {
          setState('error')
          setMessage('This booking is no longer payable, so no PayPal payment was captured.')
          return
        }

        await captureStayPaypal(bookingId, orderId)
        navigate(
          `/stays/bookings/${encodeURIComponent(bookingId)}?payment=processing&provider=paypal`,
          { replace: true },
        )
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          promptSignIn(returnPath)
          return
        }
        setState('error')
        setMessage(err instanceof Error ? err.message : 'PayPal could not confirm this payment.')
      }
    }
    void run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canCapture, bookingId, orderId, payerId, captureKey, navigate, promptSignIn])

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Lock size={28} className="mx-auto text-slate-400" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in to finish this payment</h1>
        <p className="mt-2 text-sm text-slate-600">PayPal approved the payment, but we need your account to attach it.</p>
        <button
          type="button"
          onClick={() => promptSignIn(returnPath)}
          className="mt-5 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Sign in
        </button>
      </div>
    )
  }

  if (!bookingId || !orderId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <XCircle size={30} className="mx-auto text-rose-500" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Missing payment reference</h1>
        <p className="mt-2 text-sm text-slate-600">
          PayPal didn&apos;t return a complete payment reference. Nothing was captured — open your booking to try again.
        </p>
        <Link to="/stays/bookings" className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
          <ArrowLeft size={16} /> My stay bookings
        </Link>
      </div>
    )
  }

  if (cancelled) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <AlertTriangle size={30} className="mx-auto text-amber-500" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">PayPal payment cancelled</h1>
        <p className="mt-2 text-sm text-slate-600">
          No payment was captured. You can return to the booking to try again.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            to={`/stays/bookings/${encodeURIComponent(bookingId)}`}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
          >
            Back to booking
          </Link>
          <Link to="/stays/bookings" className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">
            My stay bookings
          </Link>
        </div>
      </div>
    )
  }

  if (!payerId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <XCircle size={30} className="mx-auto text-rose-500" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">PayPal approval not confirmed</h1>
        <p className="mt-2 text-sm text-slate-600">
          The return link didn&apos;t include PayPal&apos;s approval confirmation, so no capture was attempted.
        </p>
        <Link
          to={`/stays/bookings/${encodeURIComponent(bookingId)}`}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
        >
          <ArrowLeft size={16} /> Back to booking
        </Link>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <XCircle size={30} className="mx-auto text-rose-500" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">PayPal payment not completed</h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            to={`/stays/bookings/${encodeURIComponent(bookingId)}`}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
          >
            Back to booking
          </Link>
          <Link to="/stays/bookings" className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">
            My stay bookings
          </Link>
        </div>
      </div>
    )
  }

  return (
    <>
      <SEO title="Confirming PayPal payment | Travio Ghana" />
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <Loader2 size={30} className="animate-spin text-emerald-600" />
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Confirming your PayPal payment</h1>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          Please keep this page open while we verify and capture the approved sandbox payment.
        </p>
      </div>
    </>
  )
}
