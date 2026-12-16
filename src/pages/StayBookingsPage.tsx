import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Loader2, Lock } from 'lucide-react'
import SEO from '../components/SEO'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { useStaysVersion } from '../hooks/useStays'
import type { ApiStayBooking } from '../lib/staysApi'
import { listMyStayBookings } from '../lib/staysApi'
import { ApiError } from '../lib/api'
import StayBookingCard from '../components/stays/StayBookingCard'
import StaysEmptyState from '../components/dashboard/StaysEmptyState'
import '../styles/StayAccountShell.css'

export default function StayBookingsPage() {
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const liveVersion = useStaysVersion()
  const [bookings, setBookings] = useState<ApiStayBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    if (!user) return
    let active = true
    listMyStayBookings()
      .then((rows) => {
        if (!active) return
        setBookings(rows)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 401) {
          promptSignIn('/stays/bookings')
          return
        }
        setError(err instanceof Error ? err.message : 'Could not load your stay bookings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [user, liveVersion, promptSignIn, refreshTick])

  return (
    <>
      <SEO title="My stay bookings | Travio Ghana" robots="noindex,nofollow" />
      <div className="stay-account-shell">
        <div className="stay-account-shell__inner">
        <Link to="/stays" className="inline-flex min-h-10 items-center gap-2 py-1 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft size={16} /> All stays
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Travio Stays</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">My stay bookings</h1>
            <p className="mt-1 text-sm text-slate-600">Pay, review or cancel a reservation.</p>
          </div>
          <Link to="/stays" className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
            Find another stay
          </Link>
        </div>

        {!user ? (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <Lock size={28} className="mx-auto text-slate-400" />
            <h2 className="mt-3 text-lg font-semibold text-slate-900">Sign in to see your bookings</h2>
            <p className="mt-1 text-sm text-slate-600">
              Bookings, payment links and cancellations are tied to your Travio account.
            </p>
            <button
              type="button"
              onClick={() => promptSignIn('/stays/bookings')}
              className="mt-5 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Sign in
            </button>
          </div>
        ) : loading ? (
          <div className="flex justify-center py-20"><Loader2 size={26} className="animate-spin text-emerald-600" /></div>
        ) : error ? (
          <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{error}</div>
        ) : bookings.length === 0 ? (
          <div className="mt-8">
            <StaysEmptyState context="bookings" />
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {bookings.map((booking) => (
              <StayBookingCard
                key={booking.id}
                booking={booking}
                onRefresh={() => setRefreshTick((value) => value + 1)}
              />
            ))}
          </div>
        )}
        </div>
      </div>
    </>
  )
}
