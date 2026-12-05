import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Lock, XCircle } from 'lucide-react'
import SEO from '../components/SEO'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { captureStayPaypal } from '../lib/staysApi'
import { ApiError } from '../lib/api'

/**
 * PayPal returns the buyer here from the Stays checkout. The capture call is
 * idempotent on the server (the order can only be captured once), and the
 * webhook still settles the booking if this browser never comes back.
 */
export default function StayPaypalReturnPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const bookingId = searchParams.get('bookingId')
  const [state, setState] = useState<'working' | 'error' | 'done'>('working')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!user || !bookingId) return
    let active = true
    captureStayPaypal(bookingId)
      .then(() => {
        if (!active) return
        setState('done')
        navigate(`/stays/bookings/${encodeURIComponent(bookingId)}?payment=processing&provider=paypal`, { replace: true })
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 401) {
          promptSignIn(`/stays/payment/paypal/return?bookingId=${encodeURIComponent(bookingId)}`)
          return
        }
        setState('error')
        setMessage(err instanceof Error ? err.message : 'PayPal could not confirm this payment.')
      })
    return () => { active = false }
  }, [user, bookingId, navigate, promptSignIn])

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Lock size={28} className="mx-auto text-slate-400" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in to finish this payment</h1>
        <p className="mt-2 text-sm text-slate-600">PayPal approved the payment, but we need your account to attach it.</p>
        <button
          type="button"
          onClick={() => promptSignIn(window.location.pathname + window.location.search)}
          className="mt-5 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Sign in
        </button>
      </div>
    )
  }

  if (!bookingId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <XCircle size={30} className="mx-auto text-rose-500" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Missing booking reference</h1>
        <p className="mt-2 text-sm text-slate-600">Return to your bookings and try the payment again.</p>
        <Link to="/stays/bookings" className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
          <ArrowLeft size={16} /> My stay bookings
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
      <SEO title="Confirming PayPal payment | Travio Ghana" robots="noindex,nofollow" />
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <Loader2 size={30} className="animate-spin text-emerald-600" />
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Confirming your PayPal payment</h1>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          Please keep this page open while we capture the approved payment and confirm your room.
        </p>
      </div>
    </>
  )
}
