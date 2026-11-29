import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useAuthUser } from '../hooks/useAuthUser'
import { setAuthReturnTo } from '../lib/auth'
import { useCaptureModifyPaypal } from '../hooks/useExpeditionBookings'

/**
 * PayPal return for a booking-change top-up.
 *
 * PayPal sends the browser to `/booking/:id/modify/paypal/return?token=<orderId>`.
 * The server captures the delta and applies the parked change; this page then
 * hands over to the normal modify page with `redirect_status=succeeded`, which
 * already polls until the change is visible. Capture is idempotent, so a
 * refresh, a late webhook or a signed-out return are all safe.
 */
export default function BookingModifyPaypalReturn() {
  const { bookingId } = useParams<{ bookingId: string }>()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthUser()
  const orderId = searchParams.get('token') || searchParams.get('orderId')
  const capture = useCaptureModifyPaypal()
  const firedRef = useRef(false)

  useEffect(() => {
    if (user) return
    setAuthReturnTo(`${location.pathname}${location.search}`)
    navigate('/login', { replace: true })
  }, [user, location.pathname, location.search, navigate])

  useEffect(() => {
    if (!user || !bookingId || !orderId || firedRef.current) return
    firedRef.current = true
    capture.mutate({ id: bookingId, orderId })
  }, [user, bookingId, orderId, capture])

  useEffect(() => {
    if (!capture.isSuccess || !bookingId) return
    navigate(
      `/dashboard/bookings/${encodeURIComponent(bookingId)}/modify?redirect_status=succeeded`,
      { replace: true },
    )
  }, [capture.isSuccess, bookingId, navigate])

  if (!bookingId || !orderId) {
    return (
      <Shell
        icon={<AlertTriangle className="h-8 w-8 text-amber-500" />}
        title="We couldn't find that payment"
        body="PayPal didn't include a payment reference. Nothing was charged — open the booking and try the change again."
        action={() => navigate('/dashboard/bookings', { replace: true })}
        actionLabel="Back to bookings"
      />
    )
  }

  if (capture.isError) {
    const message =
      capture.error instanceof Error ? capture.error.message : 'PayPal could not confirm this payment.'
    return (
      <Shell
        icon={<AlertTriangle className="h-8 w-8 text-amber-500" />}
        title="The change wasn't completed"
        body={message}
        note="You have not been charged twice. If money left your account, the extra payment is refunded automatically."
        action={() =>
          navigate(`/dashboard/bookings/${encodeURIComponent(bookingId)}/modify`, { replace: true })
        }
        actionLabel="Back to the booking"
      />
    )
  }

  return (
    <Shell
      icon={<Loader2 className="h-8 w-8 animate-spin text-emerald-700" />}
      title="Confirming your payment"
      body="PayPal is confirming the extra payment. Keep this page open — we'll take you back to the booking as soon as it's done."
    />
  )
}

function Shell({
  icon,
  title,
  body,
  note,
  action,
  actionLabel,
}: {
  icon: ReactNode
  title: string
  body: string
  note?: string
  action?: () => void
  actionLabel?: string
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="flex justify-center">{icon}</div>
        <h1 className="mt-3 text-lg font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{body}</p>
        {note && <p className="mt-2 text-xs text-slate-500">{note}</p>}
        {action && actionLabel && (
          <button
            type="button"
            onClick={action}
            className="mt-5 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-800"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}
