import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, CalendarDays, Check, ChevronRight, Loader2, Lock, ShieldCheck, Sparkles, Users,
} from 'lucide-react'
import { toast } from 'sonner'
import SEO from '../components/SEO'
import type { ApiAvailability, ApiQuote, ApiStay } from '../lib/staysApi'
import { createStayBooking, getAvailability, getStay, quoteStay } from '../lib/staysApi'
import { ApiError } from '../lib/api'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { useStaysVersion } from '../hooks/useStays'
import {
  canPayLater,
  formatGhs,
  formatStayDate,
  formatUsd,
  localIsoDate,
  payLaterDeadline,
  policyDetail,
  policyLabel,
} from '../lib/staysFormat'

function parseAges(raw: string | null): number[] {
  return String(raw || '')
    .split(',')
    .filter((value) => value.trim() !== '')
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value >= 0)
}

function tomorrowIso(): string {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return date.toISOString().slice(0, 10)
}

function daysAfterIso(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

export default function StayCheckoutPage() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  // Re-runs the live availability + quote when the supplier edits a rate or
  // closes inventory while the guest is on checkout.
  const liveVersion = useStaysVersion()

  const checkIn = searchParams.get('checkIn') || tomorrowIso()
  const checkOut = searchParams.get('checkOut') || daysAfterIso(checkIn, 3)
  const adults = Math.max(1, Number(searchParams.get('adults') || 2) || 2)
  const children = Math.max(0, Number(searchParams.get('children') || 0) || 0)
  const childAgesKey = searchParams.get('childAges') || ''
  const rooms = Math.max(1, Number(searchParams.get('rooms') || 1) || 1)
  const preferredRoom = searchParams.get('room') || ''

  const [stay, setStay] = useState<ApiStay | null>(null)
  const [availability, setAvailability] = useState<ApiAvailability | null>(null)
  const [selectedRoomId, setSelectedRoomId] = useState('')
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [quote, setQuote] = useState<ApiQuote | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [paymentTiming, setPaymentTiming] = useState<'now' | 'later'>('now')
  const [provider, setProvider] = useState<'STRIPE' | 'PAYPAL'>('STRIPE')
  const [specialRequests, setSpecialRequests] = useState('')
  const [guestFirstName, setGuestFirstName] = useState('')
  const [guestLastName, setGuestLastName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const prefilledGuest = useRef(false)

  useEffect(() => {
    if (!user || prefilledGuest.current) return
    const timeoutId = window.setTimeout(() => {
      if (prefilledGuest.current) return
      prefilledGuest.current = true
      const parts = String(user.name || '').trim().split(/\s+/).filter(Boolean)
      setGuestFirstName((current) => current || parts[0] || '')
      setGuestLastName((current) => current || parts.slice(1).join(' ') || '')
      setGuestEmail((current) => current || user.email || '')
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [user])

  useEffect(() => {
    if (!slug) return
    let active = true
    Promise.all([
      getStay(slug),
      getAvailability(slug, {
        checkIn,
        checkOut,
        adults,
        children,
        childAges: parseAges(childAgesKey),
        rooms,
      }),
    ])
      .then(([stayData, availabilityData]) => {
        if (!active) return
        setStay(stayData)
        setAvailability(availabilityData)
        setError(null)
        setQuote(null)
        setQuoteError(null)
        setSelectedRoomId((current) => {
          const preferred = preferredRoom && !current
            ? availabilityData.rooms.find((room) => (
              room.available && room.name.toLowerCase() === preferredRoom.toLowerCase()
            ))
            : null
          const chosen = preferred
            || availabilityData.rooms.find((room) => room.id === current && room.available)
          return chosen?.id || availabilityData.rooms.find((room) => room.available)?.id || ''
        })
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Could not load live availability.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [slug, checkIn, checkOut, adults, children, childAgesKey, rooms, preferredRoom, liveVersion])

  const selectedRoom = useMemo(
    () => availability?.rooms.find((room) => room.id === selectedRoomId) || null,
    [availability, selectedRoomId],
  )

  const effectivePlanId = selectedRoom
    ? (selectedRoom.ratePlans.find((row) => row.ratePlanId === selectedPlanId && row.available)
      || selectedRoom.ratePlans.find((row) => row.available))?.ratePlanId || ''
    : ''

  useEffect(() => {
    if (!stay?.id || !selectedRoomId) return
    let active = true
    quoteStay({
      propertyId: stay.id,
      roomId: selectedRoomId,
      ratePlanId: effectivePlanId || undefined,
      checkIn,
      checkOut,
      adults,
      children,
      childAges: parseAges(childAgesKey),
      rooms,
      valueAddIds: [],
    })
      .then((next) => {
        if (!active) return
        setQuote(next)
        setQuoteError(null)
      })
      .catch((err) => {
        if (!active) return
        setQuote(null)
        setQuoteError(err instanceof Error ? err.message : 'Those dates are no longer available.')
      })
    return () => { active = false }
  }, [stay?.id, selectedRoomId, effectivePlanId, checkIn, checkOut, adults, children, childAgesKey, rooms, liveVersion])

  const selectedPlan = selectedRoom?.ratePlans.find((row) => row.ratePlanId === effectivePlanId) || null
  const loadingQuote = Boolean(selectedRoomId) && !quote && !quoteError
  const payLaterOk = canPayLater(checkIn)
  const payLaterDate = payLaterDeadline(checkIn)
  const policy = quote?.cancellationPolicy || selectedPlan?.cancellationPolicy || null
  const amount = Number(quote?.amount || 0)
  const sourceAmount = Number(quote?.sourceAmount || 0)
  const fxRate = Number(quote?.fxRate || 15.5)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!stay || !selectedRoomId || !quote) {
      toast.error('Choose an available room and dates first.')
      return
    }
    const first = guestFirstName.trim()
    const last = guestLastName.trim()
    const email = guestEmail.trim()
    if (!first || !last) {
      toast.error('Enter the guest first and last name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Enter a valid email address.')
      return
    }
    if (!user) {
      promptSignIn(`${window.location.pathname}${window.location.search}`)
      return
    }
    setSubmitting(true)
    try {
      const result = await createStayBooking({
        propertyId: stay.id,
        roomId: selectedRoomId,
        ratePlanId: effectivePlanId || undefined,
        checkIn,
        checkOut,
        adults,
        children,
        childAges: parseAges(childAgesKey),
        rooms,
        valueAddIds: [],
        paymentTiming,
        paymentProvider: paymentTiming === 'now' ? provider : 'STRIPE',
        guestFirstName: first,
        guestLastName: last,
        guestEmail: email,
        guestPhone: guestPhone.trim() || undefined,
        specialRequests: specialRequests.trim() || undefined,
      })
      toast.success('Room held — complete payment to confirm your stay.')
      navigate(
        `/stays/bookings/${encodeURIComponent(result.booking.id)}?payment=${paymentTiming === 'now' ? 'start' : 'later'}`,
        { replace: true },
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        promptSignIn()
      } else {
        toast.error(err instanceof Error ? err.message : 'Could not start this booking.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 size={28} className="animate-spin text-emerald-600" />
      </div>
    )
  }

  if (error || !stay || !availability) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">We couldn&apos;t open this checkout</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'The property is not available for these dates.'}</p>
        <Link
          to={slug ? `/stays/${slug}` : '/stays'}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
        >
          <ArrowLeft size={16} /> Back to the stay
        </Link>
      </div>
    )
  }

  return (
    <>
      <SEO
        title={`Book ${stay.name} | Travio Ghana`}
        description={`Book ${stay.name} in ${stay.city || 'Ghana'} with live availability and secure USD payment.`}
        robots="noindex,nofollow"
      />
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <Link
          to={`/stays/${stay.slug}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft size={16} /> Back to {stay.name}
        </Link>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="space-y-5">
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 bg-gradient-to-r from-emerald-50 to-white p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Live availability</p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900">{stay.name}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                  <span className="flex items-center gap-1.5"><CalendarDays size={15} /> {formatStayDate(checkIn)} → {formatStayDate(checkOut)}</span>
                  <span className="flex items-center gap-1.5"><Users size={15} /> {adults} adult{adults === 1 ? '' : 's'}{children ? `, ${children} child${children === 1 ? '' : 'ren'}` : ''}</span>
                </p>
              </div>

              <div className="p-6">
                <h2 className="text-lg font-semibold text-slate-900">Choose a room and rate</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Supplier edits are live. Prices are shown in USD; the GHS amount is converted at the rate locked when you book.
                </p>

                <div className="mt-5 space-y-4">
                  {availability.rooms.map((room) => (
                    <div key={room.id} className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-900">{room.name}</h3>
                          <p className="text-xs text-slate-500">
                            Sleeps up to {Number(room.adults || 1) + Number(room.children || 0)} guests
                          </p>
                        </div>
                        {!room.available && (
                          <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">Unavailable</span>
                        )}
                      </div>

                      <div className="mt-3 space-y-2">
                        {room.ratePlans.map((plan) => {
                          const active = selectedRoomId === room.id && effectivePlanId === (plan.ratePlanId || '')
                          return (
                            <button
                              key={`${room.id}:${plan.ratePlanId || 'default'}`}
                              type="button"
                              disabled={!plan.available}
                              onClick={() => {
                                setQuote(null)
                                setQuoteError(null)
                                setSelectedRoomId(room.id)
                                setSelectedPlanId(plan.ratePlanId || '')
                              }}
                              className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                                active ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
                              } disabled:cursor-not-allowed disabled:opacity-50`}
                            >
                              <span className="min-w-0">
                                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                  {active ? <Check size={15} className="text-emerald-600" /> : null}
                                  {plan.ratePlanName || 'Standard rate'}
                                </span>
                                <span className="mt-0.5 block text-xs text-slate-600">
                                  {policyLabel(plan.cancellationPolicy)}
                                </span>
                                {!plan.available && plan.reason ? (
                                  <span className="mt-1 block text-xs text-rose-600">{plan.reason}</span>
                                ) : null}
                              </span>
                              <span className="text-right">
                                {plan.available ? (
                                  <>
                                    <span className="block text-base font-bold text-slate-900">{formatUsd(plan.amount)}</span>
                                    <span className="block text-[11px] text-slate-500">
                                      {String(plan.sourceCurrency || '').toUpperCase() === 'USD'
                                        ? 'Charged in USD'
                                        : `${formatGhs(plan.sourceAmount)} total`}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-xs font-semibold text-slate-500">Not bookable</span>
                                )}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {availability.rooms.every((room) => !room.available) ? (
                  <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
                    No rooms are available for these dates. Try different dates or another stay.
                  </div>
                ) : null}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">Guest details</h2>
              <p className="mt-1 text-sm text-slate-600">
                We&apos;ll use these details for your reservation and confirmation.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">First name *</span>
                  <input
                    value={guestFirstName}
                    onChange={(event) => setGuestFirstName(event.target.value)}
                    autoComplete="given-name"
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">Last name *</span>
                  <input
                    value={guestLastName}
                    onChange={(event) => setGuestLastName(event.target.value)}
                    autoComplete="family-name"
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-sm font-semibold text-slate-800">Email address *</span>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(event) => setGuestEmail(event.target.value)}
                    autoComplete="email"
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">Payment timing</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentTiming('now')}
                  className={`rounded-2xl border p-4 text-left transition ${
                    paymentTiming === 'now' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Lock size={16} /> Pay now
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-600">
                    Pay by card or PayPal and get instant confirmation. Your room is held while you pay.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => payLaterOk && setPaymentTiming('later')}
                  disabled={!payLaterOk}
                  className={`rounded-2xl border p-4 text-left transition ${
                    paymentTiming === 'later' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Sparkles size={16} /> Reserve &amp; Pay Later
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-600">
                    {payLaterOk && payLaterDate
                      ? `Hold the room now and pay by ${formatStayDate(localIsoDate(payLaterDate))}.`
                      : 'Unavailable within 7 days of check-in. Choose Pay now.'}
                  </span>
                </button>
              </div>

              {paymentTiming === 'now' && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setProvider('STRIPE')}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      provider === 'STRIPE' ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Card (Stripe)
                  </button>
                  <button
                    type="button"
                    onClick={() => setProvider('PAYPAL')}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      provider === 'PAYPAL' ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    PayPal
                  </button>
                </div>
              )}

              <label className="mt-5 block">
                <span className="text-sm font-semibold text-slate-800">Contact phone number (optional)</span>
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(event) => setGuestPhone(event.target.value)}
                  maxLength={40}
                  placeholder="+233 …"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </label>

              <label className="mt-4 block">
                <span className="text-sm font-semibold text-slate-800">Special requests (optional)</span>
                <textarea
                  value={specialRequests}
                  onChange={(event) => setSpecialRequests(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Late arrival, dietary needs, room preference…"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
            </section>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <form onSubmit={(event) => void handleSubmit(event)} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg">
              <h2 className="text-lg font-semibold text-slate-900">Your stay</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Dates</dt>
                  <dd className="text-right font-medium text-slate-900">{formatStayDate(checkIn)} → {formatStayDate(checkOut)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Room</dt>
                  <dd className="text-right font-medium text-slate-900">{selectedRoom?.name || 'Choose a room'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Rate</dt>
                  <dd className="text-right font-medium text-slate-900">{selectedPlan?.ratePlanName || 'Standard rate'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Guests</dt>
                  <dd className="text-right font-medium text-slate-900">{adults + children}</dd>
                </div>
              </dl>

              <div className="mt-5 border-t border-slate-100 pt-4">
                {loadingQuote ? (
                  <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 size={15} className="animate-spin" /> Calculating total…</p>
                ) : quote ? (
                  <>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm text-slate-600">Total</span>
                      <span className="text-2xl font-bold text-slate-900">{formatUsd(amount)}</span>
                    </div>
                    <p className="mt-1 text-right text-xs text-slate-500">
                      {String(quote.sourceCurrency || '').toUpperCase() === 'USD'
                        ? 'Charged in USD'
                        : `${formatGhs(sourceAmount)} at ${fxRate.toFixed(2)} GHS/USD`}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-rose-600">{quoteError || 'Choose an available room to see the total.'}</p>
                )}
              </div>

              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-800">{policyLabel(policy)}</p>
                <p className="mt-1">{policyDetail(policy)}</p>
              </div>

              <button
                type="submit"
                disabled={!quote || submitting || !selectedRoomId}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />}
                {paymentTiming === 'now' ? 'Hold room & continue to payment' : 'Reserve with Pay Later'}
              </button>

              {!user && (
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
                  <Lock size={12} /> You&apos;ll be asked to sign in before booking.
                </p>
              )}

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <p className="flex items-center gap-2"><ShieldCheck size={13} /> Live supplier availability</p>
                <p className="flex items-center gap-2"><Lock size={13} /> Secure Stripe / PayPal payment</p>
                <p className="flex items-center gap-2"><Check size={13} /> Instant confirmation when paid</p>
              </div>
            </form>
          </aside>
        </div>
      </div>
    </>
  )
}
