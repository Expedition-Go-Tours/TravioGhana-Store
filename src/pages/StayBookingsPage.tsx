import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, ChevronRight, Loader2, Lock, MapPin } from 'lucide-react'
import SEO from '../components/SEO'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { useStaysVersion } from '../hooks/useStays'
import type { ApiStayBooking } from '../lib/staysApi'
import { listMyStayBookings } from '../lib/staysApi'
import { ApiError } from '../lib/api'
import {
  bookingStatusTone,
  formatStayDate,
  formatStayDateRange,
  formatUsd,
  paymentStatusLabel,
  paymentStatusTone,
} from '../lib/staysFormat'

const TONE_CLASS: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-700 ring-amber-200',
  bad: 'bg-rose-50 text-rose-700 ring-rose-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
}

function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${TONE_CLASS[tone] || TONE_CLASS.neutral}`}>
      {children}
    </span>
  )
}

export default function StayBookingsPage() {
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const liveVersion = useStaysVersion()
  const [bookings, setBookings] = useState<ApiStayBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
  }, [user, liveVersion, promptSignIn])

  return (
    <>
      <SEO title="My stay bookings | Travio Ghana" robots="noindex,nofollow" />
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
        <Link to="/stays" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900">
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
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <CalendarDays size={28} className="mx-auto text-slate-400" />
            <h2 className="mt-3 text-lg font-semibold text-slate-900">No stay bookings yet</h2>
            <p className="mt-1 text-sm text-slate-600">When you reserve a room, it will appear here.</p>
            <Link to="/stays" className="mt-5 inline-flex rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700">
              Browse stays
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {bookings.map((booking) => (
              <article key={booking.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{booking.bookingNumber}</p>
                    <h2 className="mt-1 text-lg font-semibold text-slate-900">{booking.propertyName || 'Stay booking'}</h2>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPin size={14} /> {booking.roomName || booking.room || 'Room'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={bookingStatusTone(booking.status)}>{booking.status}</Badge>
                    <Badge tone={paymentStatusTone(booking.paymentStatus)}>{paymentStatusLabel(booking.paymentStatus)}</Badge>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Dates</p>
                    <p className="font-medium text-slate-900">{formatStayDateRange(booking.checkIn, booking.checkOut)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Total</p>
                    <p className="font-medium text-slate-900">{formatUsd(booking.amount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Payment</p>
                    <p className="font-medium text-slate-900">
                      {booking.paymentTiming === 'later' && booking.paymentDueAt && booking.paymentStatus !== 'SUCCEEDED'
                        ? `Due ${formatStayDate(String(booking.paymentDueAt).slice(0, 10))}`
                        : paymentStatusLabel(booking.paymentStatus)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">
                    Booked {booking.createdAt ? new Date(booking.createdAt).toLocaleDateString('en-GB') : ''}
                  </p>
                  <Link
                    to={`/stays/bookings/${booking.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Manage booking <ChevronRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
