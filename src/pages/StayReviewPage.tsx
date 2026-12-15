import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BedDouble, Loader2, Lock, Star } from 'lucide-react'
import { toast } from 'sonner'
import SEO from '../components/SEO'
import { StarRatingInput } from '../components/StarRating'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { useQueryClient } from '@tanstack/react-query'
import type { ApiStayBooking } from '../lib/staysApi'
import { createStayReview, getStayBooking } from '../lib/staysApi'
import { ApiError } from '../lib/api'
import { formatStayDateRange } from '../lib/staysFormat'
import { canReviewStayBooking } from '../lib/stayReviews'
import '../styles/StayAccountShell.css'

export default function StayReviewPage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const [booking, setBooking] = useState<ApiStayBooking | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
          promptSignIn(`/stays/bookings/${id}/review`)
          return
        }
        setError(err instanceof Error ? err.message : 'Could not load this stay booking.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id, user, promptSignIn])

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!booking) return
    if (!rating) {
      toast.error('Choose a star rating first.')
      return
    }
    setSubmitting(true)
    try {
      await createStayReview(booking.id, { rating, text: text.trim() || undefined })
      await queryClient.invalidateQueries({ queryKey: ['stays', 'my-reviews'] })
      toast.success('Thanks — your stay review has been posted.')
      navigate('/dashboard/reviews?tab=stays', { replace: true })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit your review.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Lock size={28} className="mx-auto text-slate-400" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in to review your stay</h1>
        <p className="mt-2 text-sm text-slate-600">Stay reviews are linked to your booking and account.</p>
        <button
          type="button"
          onClick={() => promptSignIn(`/stays/bookings/${id}/review`)}
          className="mt-5 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Sign in
        </button>
      </div>
    )
  }

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 size={28} className="animate-spin text-emerald-600" /></div>
  }

  if (error || !booking) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Could not load this booking</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'Please return to your stay bookings and try again.'}</p>
        <Link to="/stays/bookings" className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
          <ArrowLeft size={16} /> My stay bookings
        </Link>
      </div>
    )
  }

  const eligible = canReviewStayBooking(booking)

  return (
    <>
      <SEO title={`Review ${booking.propertyName || 'your stay'} | Travio Ghana`} robots="noindex,nofollow" />
      <div className="stay-account-shell">
        <div className="stay-account-shell__inner">
        <div className="mx-auto w-full max-w-2xl">
        <Link
          to={`/stays/bookings/${encodeURIComponent(booking.id)}`}
          className="inline-flex min-h-10 items-center gap-2 py-1 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={16} /> Back to booking
        </Link>

        <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
              <BedDouble size={24} />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Stay review</p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">{booking.propertyName || 'Your stay'}</h1>
              <p className="mt-1 text-sm text-slate-600">
                {[booking.roomName || booking.room, booking.bookingNumber, formatStayDateRange(booking.checkIn, booking.checkOut)]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          {!eligible ? (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {booking.review
                ? 'You have already reviewed this stay.'
                : booking.paymentStatus !== 'SUCCEEDED'
                  ? 'You can leave a review once your stay payment is complete.'
                  : 'You can leave a review after you check out.'}
              <div className="mt-3">
                <Link
                  to={`/stays/bookings/${encodeURIComponent(booking.id)}`}
                  className="inline-flex rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900"
                >
                  Back to booking
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={(event) => void onSubmit(event)} className="mt-6 space-y-6">
              <div>
                <StarRatingInput
                  value={rating}
                  onChange={setRating}
                  label="How was your stay?"
                  name="stay-rating"
                />
              </div>
              <label className="block">
                <span className="text-sm font-semibold text-slate-800">Your review</span>
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value.slice(0, 2000))}
                  rows={6}
                  placeholder="Tell other travellers about the room, location, service and anything else useful."
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <span className="mt-1 block text-right text-xs text-slate-400">{text.length} / 2000</span>
              </label>
              <button
                type="submit"
                disabled={submitting || !rating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Star size={16} />}
                {submitting ? 'Posting review…' : 'Post review'}
              </button>
            </form>
          )}
        </div>
        </div>
        </div>
      </div>
    </>
  )
}
