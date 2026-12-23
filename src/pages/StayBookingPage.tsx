import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Lock } from 'lucide-react'
import SEO from '../components/SEO'
import StayBookingManageView from '../components/stays/StayBookingManageView'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { useStaysVersion } from '../hooks/useStays'
import type { ApiStayBooking } from '../lib/staysApi'
import { getStayBooking } from '../lib/staysApi'
import { ApiError } from '../lib/api'
import '../styles/StayAccountShell.css'

export default function StayBookingPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const paymentParam = searchParams.get('payment')
  const redirectFailed = searchParams.get('redirect_status') === 'failed'
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const liveVersion = useStaysVersion()

  const [booking, setBooking] = useState<ApiStayBooking | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [pollingStopped, setPollingStopped] = useState(false)

  useEffect(() => {
    if (!user || !id) return
    let active = true
    getStayBooking(id)
      .then((next) => {
        if (!active) return
        setBooking(next)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 401) {
          promptSignIn(`/stays/bookings/${id}`)
          return
        }
        setError(err instanceof Error ? err.message : 'Could not load this booking.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [user, id, refreshKey, liveVersion, promptSignIn])

  const bookingReady = Boolean(booking)
  const paymentSettled = booking?.paymentStatus === 'SUCCEEDED'
  const bookingCancelled = String(booking?.status || '').toLowerCase() === 'cancelled'

  // Stripe redirects back here after confirmation. The webhook is the source
  // of truth, so poll the booking briefly instead of trusting the query string.
  useEffect(() => {
    if (paymentParam !== 'processing' || redirectFailed || !id || !user) return
    if (!bookingReady || paymentSettled || bookingCancelled || pollingStopped) return

    let cancelled = false
    let attempts = 0
    let timer: number | undefined

    const tick = async () => {
      if (cancelled) return
      attempts += 1
      try {
        const next = await getStayBooking(id)
        if (cancelled) return
        setBooking(next)
        if (
          next.paymentStatus === 'SUCCEEDED'
          || String(next.status || '').toLowerCase() === 'cancelled'
          || attempts >= 10
        ) {
          if (attempts >= 10 && next.paymentStatus !== 'SUCCEEDED') setPollingStopped(true)
          return
        }
      } catch {
        if (attempts >= 10) {
          setPollingStopped(true)
          return
        }
      }
      timer = window.setTimeout(() => { void tick() }, 1500)
    }

    timer = window.setTimeout(() => { void tick() }, 1200)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [paymentParam, redirectFailed, id, user, bookingReady, paymentSettled, bookingCancelled, pollingStopped])

  if (!user) {
    return (
      <div className="stay-account-shell">
        <div className="stay-account-shell__inner">
          <div className="mx-auto max-w-xl py-12 text-center">
            <Lock size={28} className="mx-auto text-slate-400" />
            <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in to manage this booking</h1>
            <p className="mt-2 text-sm text-slate-600">Your payment link and cancellation options are tied to your account.</p>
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

  if (error && !booking) {
    return (
      <div className="stay-account-shell">
        <div className="stay-account-shell__inner">
          <div className="mx-auto max-w-xl py-12 text-center">
            <h1 className="text-2xl font-bold text-slate-900">Booking not available</h1>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <Link to="/stays/bookings" className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
              <ArrowLeft size={16} /> My stay bookings
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!booking) return null

  const confirming = paymentParam === 'processing'
    && !redirectFailed
    && booking.paymentStatus !== 'SUCCEEDED'
    && String(booking.status || '').toLowerCase() !== 'cancelled'
    && !pollingStopped
  const confirmationDelayed = paymentParam === 'processing'
    && !redirectFailed
    && pollingStopped
    && booking.paymentStatus !== 'SUCCEEDED'
    && String(booking.status || '').toLowerCase() !== 'cancelled'

  return (
    <>
      <SEO title={`Booking ${booking.bookingNumber} | Travio Ghana`} />
      <StayBookingManageView
        booking={booking}
        onRefresh={() => { setLoading(true); setRefreshKey((value) => value + 1) }}
        paymentLocked={confirming || confirmationDelayed}
        banner={confirming ? (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <Loader2 size={17} className="mt-0.5 shrink-0 animate-spin" />
            <div>
              <p className="font-semibold">Confirming your payment</p>
              <p className="mt-0.5 text-amber-800">This usually takes a few seconds. Keep this page open.</p>
            </div>
          </div>
        ) : redirectFailed ? (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <p className="font-semibold">Payment was not completed</p>
            <p className="mt-0.5 text-rose-800">No charge was confirmed. You can try the payment again below.</p>
          </div>
        ) : confirmationDelayed ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">We haven&apos;t received confirmation yet</p>
            <p className="mt-0.5 text-amber-800">
              The provider may still be processing this payment. Refresh in a moment before trying again.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { setPollingStopped(false); setRefreshKey((value) => value + 1) }}
                className="rounded-full bg-amber-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Refresh status
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams)
                  next.delete('payment')
                  next.delete('provider')
                  next.delete('redirect_status')
                  setPollingStopped(false)
                  setSearchParams(next, { replace: true })
                }}
                className="rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900"
              >
                Try payment again
              </button>
            </div>
          </div>
        ) : paymentParam === 'start' ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-semibold">Your room is held</p>
            <p className="mt-0.5 text-emerald-800">Complete payment below to confirm the reservation.</p>
          </div>
        ) : null}
      />
    </>
  )
}
