import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Lock } from 'lucide-react'
import SEO from '../components/SEO'
import StayBookingManageView from '../components/stays/StayBookingManageView'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { useStaysVersion } from '../hooks/useStays'
import type { ApiStayBooking } from '../lib/staysApi'
import { getStayPaymentLink } from '../lib/staysApi'
import { ApiError } from '../lib/api'
import '../styles/StayAccountShell.css'

export default function StayPaymentLinkPage() {
  const { token } = useParams<{ token: string }>()
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const liveVersion = useStaysVersion()
  const [booking, setBooking] = useState<ApiStayBooking | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!user || !token) return
    let active = true
    getStayPaymentLink(token)
      .then((result) => {
        if (!active) return
        setBooking(result.booking)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 401) {
          promptSignIn(`/stays/payment/${token}`)
          return
        }
        setError(err instanceof Error ? err.message : 'This payment link is not available.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [user, token, refreshKey, liveVersion, promptSignIn])

  if (!user) {
    return (
      <div className="stay-account-shell">
        <div className="stay-account-shell__inner">
          <div className="mx-auto max-w-xl py-12 text-center">
            <Lock size={28} className="mx-auto text-slate-400" />
            <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in to use this payment link</h1>
            <p className="mt-2 text-sm text-slate-600">
              Payment links are private to the guest who made the reservation.
            </p>
            <button
              type="button"
              onClick={() => promptSignIn(window.location.pathname + window.location.search)}
              className="mt-5 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Sign in
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (loading && !booking) {
    return (
      <div className="stay-account-shell">
        <div className="stay-account-shell__inner flex min-h-[50vh] items-center justify-center">
          <Loader2 size={28} className="animate-spin text-emerald-600" />
        </div>
      </div>
    )
  }

  if (error || !booking) {
    return (
      <div className="stay-account-shell">
        <div className="stay-account-shell__inner">
          <div className="mx-auto max-w-xl py-12 text-center">
            <h1 className="text-2xl font-bold text-slate-900">Payment link unavailable</h1>
            <p className="mt-2 text-sm text-slate-600">{error || 'This link may have expired or been paid already.'}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link to="/stays/bookings" className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
                <ArrowLeft size={16} /> My stay bookings
              </Link>
              <button
                type="button"
                onClick={() => { setLoading(true); setRefreshKey((value) => value + 1) }}
                className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <SEO title={`Pay for ${booking.bookingNumber} | Travio Ghana`} robots="noindex,nofollow" />
      <StayBookingManageView
        booking={booking}
        onRefresh={() => setRefreshKey((value) => value + 1)}
        banner={
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-semibold">Reserve &amp; Pay Later</p>
            <p className="mt-0.5 text-emerald-800">
              Pay securely below. The payment deadline is saved on this booking; unpaid holds are released automatically.
            </p>
          </div>
        }
      />
    </>
  )
}
