import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { DateRange } from 'react-day-picker'
import { toast } from 'sonner'
import FacilityIcon from '../components/FacilityIcon'
import PhoneNumberField from '../components/PhoneNumberField'
import SEO from '../components/SEO'
import StayDateRangePicker from '../components/StayDateRangePicker'
import StayGuestPicker, {
  guestSummaryLabel,
  type GuestSelection,
} from '../components/StayGuestPicker'
import StayPaymentPanel from '../components/stays/StayPaymentPanel'
import type {
  ApiAvailability,
  ApiAvailabilityRatePlan,
  ApiAvailabilityRoom,
  ApiQuote,
  ApiStay,
  ApiStayBooking,
} from '../lib/staysApi'
import {
  createStayBooking,
  getAvailability,
  getStay,
  getStayBooking,
  quoteStay,
} from '../lib/staysApi'
import { ApiError } from '../lib/api'
import {
  DEFAULT_COUNTRY_CODE,
  splitE164Phone,
  validatePhoneNumber,
} from '../lib/phone'
import { useAuthContext } from '../context/AuthContext'
import { useAuthUser } from '../hooks/useAuthUser'
import useDebouncedValue from '../hooks/useDebouncedValue'
import { useStaysVersion } from '../hooks/useStays'
import { usePaymentCapabilities } from '../hooks/useExpeditionBookings'
import {
  paypalSandboxAvailable,
  resolveStayStripeTestConfig,
} from '../lib/staysPaymentMode'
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
import './StayCheckoutPage.css'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface StaySelection {
  checkIn: string
  checkOut: string
  adults: number
  children: number
  childAges: number[]
  rooms: number
}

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

function selectionFromSearchParams(params: URLSearchParams): StaySelection {
  const checkIn = params.get('checkIn') || tomorrowIso()
  const adults = Math.max(1, Number(params.get('adults') || 2) || 2)
  const rooms = Math.max(1, Math.min(Number(params.get('rooms') || 1) || 1, adults))
  const children = Math.max(0, Number(params.get('children') || 0) || 0)
  return {
    checkIn,
    checkOut: params.get('checkOut') || daysAfterIso(checkIn, 3),
    adults,
    children,
    childAges: parseAges(params.get('childAges')),
    rooms,
  }
}

function selectionKey(selection: StaySelection): string {
  return [
    selection.checkIn,
    selection.checkOut,
    selection.adults,
    selection.children,
    selection.childAges.join(','),
    selection.rooms,
  ].join('|')
}

function dateFromIso(iso: string): Date {
  return new Date(`${iso}T00:00:00`)
}

function dateRangeFromSelection(selection: StaySelection): DateRange | undefined {
  const from = dateFromIso(selection.checkIn)
  const to = dateFromIso(selection.checkOut)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return undefined
  return { from, to }
}

function nightsBetweenIso(checkIn: string, checkOut: string): number {
  const from = dateFromIso(checkIn).getTime()
  const to = dateFromIso(checkOut).getTime()
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return 0
  return Math.round((to - from) / 86_400_000)
}

function splitName(name: string | undefined): { first: string; last: string } {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return { first: parts[0] || '', last: parts.slice(1).join(' ') }
}

function initials(name: string | undefined): string {
  const parts = String(name || 'Guest').trim().split(/\s+/).filter(Boolean).slice(0, 2)
  return parts.map((part) => part[0]?.toUpperCase() || '').join('') || 'G'
}

function CheckoutSteps({ step }: { step: 'details' | 'payment' }) {
  const activeIndex = step === 'details' ? 1 : 2
  const steps = [
    { short: 'Selection', full: 'Your selection' },
    { short: 'Details', full: 'Enter your details' },
    { short: 'Payment', full: 'Confirm your reservation' },
  ]

  return (
    <ol className="flex items-center gap-2 py-2 sm:gap-3" aria-label="Checkout progress">
      {steps.map((label, index) => {
        const complete = index < activeIndex
        const active = index === activeIndex
        return (
          <li key={label.full} className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-bold ${
                complete
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : active
                    ? 'border-emerald-600 bg-white text-emerald-700'
                    : 'border-slate-300 bg-white text-slate-400'
              }`}
              aria-current={active ? 'step' : undefined}
            >
              {complete ? <Check size={15} /> : index + 1}
            </span>
            <span
              className={`min-w-0 truncate text-[11px] font-semibold sm:text-xs ${
                complete || active ? 'text-slate-800' : 'text-slate-400'
              }`}
            >
              <span className="sm:hidden">{label.short}</span>
              <span className="hidden sm:inline">{label.full}</span>
            </span>
            {index < steps.length - 1 && (
              <span className={`h-px flex-1 ${complete ? 'bg-emerald-500' : 'bg-slate-200'}`} />
            )}
          </li>
        )
      })}
    </ol>
  )
}

function CheckoutSummary({
  stay,
  room,
  plan,
  quote,
  bookingAmount,
  bookingNights,
  bookingRoomName,
  checkIn,
  checkOut,
  adults,
  children,
  rooms,
  policy,
  editable = false,
  onEditStay,
}: {
  stay: ApiStay
  room: ApiAvailabilityRoom | null
  plan: ApiAvailabilityRatePlan | null
  quote: ApiQuote | null
  bookingAmount?: number
  bookingNights?: number
  bookingRoomName?: string | null
  checkIn: string
  checkOut: string
  adults: number
  children: number
  rooms: number
  policy: Record<string, unknown> | null
  editable?: boolean
  onEditStay?: () => void
}) {
  const image = stay.coverPhoto || stay.photos?.[0] || ''
  const address = stay.address || [stay.area, stay.city].filter(Boolean).join(', ')
  const features = (stay.features || []).slice(0, 4)
  const total = Number(quote?.amount || bookingAmount || 0)
  const sourceAmount = Number(quote?.sourceAmount || 0)
  const fxRate = Number(quote?.fxRate || 15.5)
  const nights = Number(quote?.nights || bookingNights || 0)

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {image && (
          <img
            src={image}
            alt={stay.name}
            className="h-44 w-full object-cover"
            loading="lazy"
          />
        )}
        <div className="p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">
            Your stay
          </p>
          <h2 className="mt-1 text-lg font-bold leading-snug text-slate-900">{stay.name}</h2>
          <p className="mt-1 text-xs text-slate-500">{address || stay.city || 'Ghana'}</p>
          <p className="mt-1 text-xs text-slate-500">
            {stay.type || 'Stay'}
            {stay.city ? ` · ${stay.city}` : ''}
          </p>
          {features.length > 0 && (
            <ul className="mt-3 grid gap-1.5 text-xs text-slate-600">
              {features.map((feature) => (
                <li key={feature} className="flex items-start gap-1.5">
                  <FacilityIcon
                    label={feature}
                    size={14}
                    className="mt-0.5 shrink-0 text-emerald-600"
                  />
                  <span className="min-w-0 break-words">{feature}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">Your booking details</h3>
          {editable && onEditStay && (
            <button
              type="button"
              onClick={onEditStay}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Edit dates &amp; guests
            </button>
          )}
        </div>
        <dl className="mt-3 space-y-2.5 text-xs">
          <div>
            <dt className="text-slate-500">Check-in</dt>
            <dd className="font-semibold text-slate-900">{formatStayDate(checkIn)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Check-out</dt>
            <dd className="font-semibold text-slate-900">{formatStayDate(checkOut)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Total length of stay</dt>
            <dd className="font-semibold text-slate-900">
              {nights > 0 ? `${nights} ${nights === 1 ? 'night' : 'nights'}` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Guests</dt>
            <dd className="font-semibold text-slate-900">
              {adults + children} guest{adults + children === 1 ? '' : 's'} · {rooms}{' '}
              {rooms === 1 ? 'room' : 'rooms'}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900">Your price summary</h3>
        <div className="mt-3 flex justify-between gap-3 text-xs text-slate-600">
          <span>{room?.name || bookingRoomName || 'Room'}</span>
          <span className="font-semibold text-slate-900">
            {total > 0 ? formatUsd(total) : '—'}
          </span>
        </div>
        {plan && (
          <p className="mt-1 text-[11px] text-slate-500">{plan.ratePlanName || 'Standard rate'}</p>
        )}
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-bold text-slate-900">Price</span>
            <span className="text-2xl font-bold text-slate-900 tabular-nums sm:text-xl">
              {total > 0 ? formatUsd(total) : '—'}
            </span>
          </div>
          <p className="mt-1 text-right text-[11px] text-slate-500">Includes taxes and fees</p>
          {sourceAmount > 0 && String(quote?.sourceCurrency || '').toUpperCase() !== 'USD' && (
            <p className="mt-1 text-right text-[11px] text-slate-500">
              {formatGhs(sourceAmount)} at {fxRate.toFixed(2)} GHS/USD
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900">How much will it cost to cancel?</h3>
        <p className="mt-2 text-xs font-semibold text-emerald-700">{policyLabel(policy)}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{policyDetail(policy)}</p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900">Travio booking conditions</h3>
        <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-600">
          <li className="flex items-start gap-1.5">
            <Check size={13} className="mt-0.5 shrink-0 text-emerald-600" />
            Secure payment by card or PayPal.
          </li>
          <li className="flex items-start gap-1.5">
            <Check size={13} className="mt-0.5 shrink-0 text-emerald-600" />
            The property confirms the room and final rate before payment.
          </li>
          <li className="flex items-start gap-1.5">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-emerald-600" />
            Your booking is protected by the cancellation policy above.
          </li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-emerald-700">
          <Link to="/refund-policy" className="hover:underline">Cancellation policy</Link>
          <Link to="/terms-and-conditions" className="hover:underline">Terms</Link>
          <Link to="/privacy-policy" className="hover:underline">Privacy</Link>
        </div>
      </section>
    </div>
  )
}

export default function StayCheckoutPage() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { promptSignIn } = useAuthContext()
  const user = useAuthUser()
  const liveVersion = useStaysVersion()
  const reduceMotion = useReducedMotion() ?? false
  const capabilitiesQuery = usePaymentCapabilities('USD', 'now')
  const stripeTest = resolveStayStripeTestConfig(capabilitiesQuery.data)
  const paypalTestReady = paypalSandboxAvailable(capabilitiesQuery.data)

  const bookingIdParam = searchParams.get('bookingId') || ''
  const stepParam = searchParams.get('step') || ''
  const preferredRoomRef = useRef({
    id: searchParams.get('roomId') || '',
    name: searchParams.get('room') || '',
  })

  const [step, setStep] = useState<'details' | 'payment'>(
    bookingIdParam || stepParam === 'payment' ? 'payment' : 'details',
  )
  const [selection, setSelection] = useState<StaySelection>(() => selectionFromSearchParams(searchParams))
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => dateRangeFromSelection(selection))
  const { checkIn, checkOut, adults, children, childAges, rooms } = selection
  const debouncedSelection = useDebouncedValue(selection, 300)
  const selectionPending = selectionKey(selection) !== selectionKey(debouncedSelection)
  const queryKey = `${slug || ''}|${selectionKey(debouncedSelection)}`
  const todayDate = useMemo(() => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    return date
  }, [])

  const [stay, setStay] = useState<ApiStay | null>(null)
  const [availability, setAvailability] = useState<ApiAvailability | null>(null)
  const [availableForKey, setAvailableForKey] = useState<string | null>(null)
  const [selectedRoomId, setSelectedRoomId] = useState(() => searchParams.get('roomId') || '')
  const [selectedPlanId, setSelectedPlanId] = useState(() => searchParams.get('ratePlanId') || '')
  const [roomPickerOpen, setRoomPickerOpen] = useState(false)
  const [quote, setQuote] = useState<ApiQuote | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [resuming, setResuming] = useState(Boolean(bookingIdParam))
  const [booking, setBooking] = useState<ApiStayBooking | null>(null)
  const [paymentLink, setPaymentLink] = useState<string | null>(null)
  const [paymentTiming, setPaymentTiming] = useState<'now' | 'later'>('now')
  const [provider, setProvider] = useState<'STRIPE' | 'PAYPAL'>('STRIPE')
  const effectiveProvider: 'STRIPE' | 'PAYPAL' =
    provider === 'STRIPE' && stripeTest.available
      ? 'STRIPE'
      : provider === 'PAYPAL' && paypalTestReady
        ? 'PAYPAL'
        : stripeTest.available
          ? 'STRIPE'
          : paypalTestReady
            ? 'PAYPAL'
            : provider
  const [specialRequests, setSpecialRequests] = useState('')
  const [guestFirstName, setGuestFirstName] = useState('')
  const [guestLastName, setGuestLastName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhoneCountryCode, setGuestPhoneCountryCode] = useState(DEFAULT_COUNTRY_CODE)
  const [guestPhone, setGuestPhone] = useState('')
  const [guestPhoneTouched, setGuestPhoneTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const prefilledGuest = useRef(false)

  useEffect(() => {
    if (!user || prefilledGuest.current) return
    const timeoutId = window.setTimeout(() => {
      if (prefilledGuest.current) return
      prefilledGuest.current = true
      const { first, last } = splitName(user.name)
      setGuestFirstName((current) => current || first)
      setGuestLastName((current) => current || last)
      setGuestEmail((current) => current || user.email || '')
      const profilePhone = (user as { phone?: string | null }).phone
      if (profilePhone) {
        const split = splitE164Phone(profilePhone)
        if (split) {
          setGuestPhoneCountryCode(split.countryCode)
          setGuestPhone(split.nationalNumber)
        } else {
          setGuestPhone(profilePhone)
        }
      }
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [user])

  useEffect(() => {
    if (!slug) return
    let active = true
    const requestKey = `${slug}|${selectionKey(debouncedSelection)}`
    Promise.all([
      getStay(slug),
      getAvailability(slug, {
        checkIn: debouncedSelection.checkIn,
        checkOut: debouncedSelection.checkOut,
        adults: debouncedSelection.adults,
        children: debouncedSelection.children,
        childAges: debouncedSelection.childAges,
        rooms: debouncedSelection.rooms,
      }),
    ])
      .then(([stayData, availabilityData]) => {
        if (!active) return
        setStay(stayData)
        setAvailability(availabilityData)
        setAvailableForKey(requestKey)
        setError(null)
        setQuote(null)
        setQuoteError(null)
        setSelectedRoomId((current) => {
          const currentRoom = availabilityData.rooms.find(
            (room) => room.id === current && room.available,
          )
          const preferred = preferredRoomRef.current
          const byId = preferred.id
            ? availabilityData.rooms.find(
              (room) => room.id === preferred.id && room.available,
            )
            : null
          const byName = preferred.name
            ? availabilityData.rooms.find(
              (room) => room.available
                && room.name.toLowerCase() === preferred.name.toLowerCase(),
            )
            : null
          return (
            currentRoom
            || byId
            || byName
            || availabilityData.rooms.find((room) => room.available)
          )?.id || ''
        })
      })
      .catch((err) => {
        if (!active) return
        setAvailableForKey(null)
        setError(err instanceof Error ? err.message : 'Could not load live availability.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [slug, debouncedSelection, liveVersion])

  const availabilityLoading = !loading && !error && (
    selectionPending || availableForKey !== queryKey
  )

  const selectedRoom = useMemo(
    () => availability?.rooms.find((room) => room.id === selectedRoomId) || null,
    [availability, selectedRoomId],
  )

  const effectivePlanId = selectedRoom
    ? (
      selectedRoom.ratePlans.find(
        (row) => row.ratePlanId === selectedPlanId && row.available,
      )
      || selectedRoom.ratePlans.find((row) => row.available)
    )?.ratePlanId || ''
    : ''

  const availabilityReady = availableForKey === queryKey && !selectionPending

  useEffect(() => {
    if (!stay?.id || !selectedRoomId || !availabilityReady) return
    let active = true
    quoteStay({
      propertyId: stay.id,
      roomId: selectedRoomId,
      ratePlanId: effectivePlanId || undefined,
      checkIn: debouncedSelection.checkIn,
      checkOut: debouncedSelection.checkOut,
      adults: debouncedSelection.adults,
      children: debouncedSelection.children,
      childAges: debouncedSelection.childAges,
      rooms: debouncedSelection.rooms,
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
  }, [
    stay?.id,
    selectedRoomId,
    effectivePlanId,
    availabilityReady,
    debouncedSelection,
    liveVersion,
  ])

  useEffect(() => {
    if (!bookingIdParam || !user) return
    let active = true
    getStayBooking(bookingIdParam)
      .then((next) => {
        if (!active) return
        setBooking(next)
        setStep('payment')
        setPaymentTiming(next.paymentTiming === 'later' ? 'later' : 'now')
        setPaymentLink(next.paymentLink || null)
        if (next.roomId) setSelectedRoomId(next.roomId)
        if (next.ratePlanId) setSelectedPlanId(next.ratePlanId)
      })
      .catch((err) => {
        if (!active) return
        toast.error(err instanceof Error ? err.message : 'Could not resume this reservation.')
      })
      .finally(() => {
        if (active) setResuming(false)
      })
    return () => { active = false }
  }, [bookingIdParam, user])

  const selectedPlan = selectedRoom?.ratePlans.find(
    (row) => row.ratePlanId === effectivePlanId,
  ) || null
  const loadingQuote = Boolean(selectedRoomId) && !quote && !quoteError
  const payLaterOk = canPayLater(checkIn)
  const payLaterDate = payLaterDeadline(checkIn)
  const policy = quote?.cancellationPolicy
    || selectedPlan?.cancellationPolicy
    || booking?.cancellationPolicy
    || null
  const totalGuests = adults + children
  // A resumed reservation carries its authoritative dates/guest count on the
  // booking; the URL only needs to be trusted while creating it.
  const summaryCheckIn = booking?.checkIn || checkIn
  const summaryCheckOut = booking?.checkOut || checkOut
  const summaryAdults = booking ? booking.guests : adults
  const summaryChildren = booking ? 0 : children
  const quoteAmount = Number(quote?.amount || 0)
  const sourceAmount = Number(quote?.sourceAmount || 0)
  const fxRate = Number(quote?.fxRate || 15.5)

  const refreshBooking = () => {
    if (!booking) return
    getStayBooking(booking.id)
      .then((next) => {
        setBooking(next)
        setPaymentLink(next.paymentLink || null)
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : 'Could not refresh this reservation.')
      })
  }

  const guestSelectionValue: GuestSelection = useMemo(
    () => ({ adults, children, childAges, rooms }),
    [adults, children, childAges, rooms],
  )

  const handleDateRangeChange = (range: DateRange | undefined) => {
    setDateRange(range)
    if (!range?.from || !range?.to) return
    if (range.to.getTime() <= range.from.getTime()) return
    const nextCheckIn = localIsoDate(range.from)
    const nextCheckOut = localIsoDate(range.to)
    if (nextCheckIn === selection.checkIn && nextCheckOut === selection.checkOut) return
    setQuote(null)
    setQuoteError(null)
    setRoomPickerOpen(false)
    if (paymentTiming === 'later' && !canPayLater(nextCheckIn)) {
      setPaymentTiming('now')
    }
    setSelection((current) => ({
      ...current,
      checkIn: nextCheckIn,
      checkOut: nextCheckOut,
    }))
  }

  const handleGuestsChange = (value: GuestSelection) => {
    const nextAdults = Math.max(1, value.adults)
    const nextChildren = Math.max(0, value.children)
    const nextRooms = Math.max(1, Math.min(value.rooms, nextAdults))
    const nextChildAges = value.childAges.slice(0, nextChildren)
    if (
      nextAdults === selection.adults
      && nextChildren === selection.children
      && nextRooms === selection.rooms
      && nextChildAges.join(',') === selection.childAges.join(',')
    ) {
      return
    }
    setQuote(null)
    setQuoteError(null)
    setRoomPickerOpen(false)
    setSelection((current) => ({
      ...current,
      adults: nextAdults,
      children: nextChildren,
      childAges: nextChildAges,
      rooms: nextRooms,
    }))
  }

  const handleSelectRoomPlan = (roomId: string, planId: string) => {
    setQuote(null)
    setQuoteError(null)
    setSelectedRoomId(roomId)
    setSelectedPlanId(planId)
    setRoomPickerOpen(false)
  }

  const handleEditStay = () => {
    const section = document.getElementById('checkout-stay-details')
    section?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => {
      section?.querySelector<HTMLButtonElement>('.td-book-picker-trigger')?.focus({
        preventScroll: true,
      })
    }, 300)
  }

  useEffect(() => {
    if (!slug || bookingIdParam || step !== 'details') return
    const next = new URLSearchParams(searchParams)
    next.set('checkIn', selection.checkIn)
    next.set('checkOut', selection.checkOut)
    next.set('adults', String(selection.adults))
    next.set('children', String(selection.children))
    next.set('rooms', String(selection.rooms))
    if (selection.childAges.length) next.set('childAges', selection.childAges.join(','))
    else next.delete('childAges')
    if (selectedRoomId) {
      next.set('roomId', selectedRoomId)
      if (selectedRoom?.name) next.set('room', selectedRoom.name)
    } else {
      next.delete('roomId')
      next.delete('room')
    }
    if (effectivePlanId) next.set('ratePlanId', effectivePlanId)
    else next.delete('ratePlanId')
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true })
    }
  }, [
    slug,
    bookingIdParam,
    step,
    selection,
    selectedRoomId,
    selectedRoom?.name,
    effectivePlanId,
    searchParams,
    setSearchParams,
  ])

  const guestPhoneValidation = validatePhoneNumber(guestPhoneCountryCode, guestPhone)
  const guestPhoneError = guestPhoneTouched
    && guestPhone.trim().length > 0
    && !guestPhoneValidation.valid
    ? guestPhoneValidation.message
    : null

  const handleDetailsNext = async (event: FormEvent) => {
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
    if (!EMAIL_RE.test(email)) {
      toast.error('Enter a valid email address.')
      return
    }
    if (guestPhone.trim().length > 0 && !guestPhoneValidation.valid) {
      setGuestPhoneTouched(true)
      toast.error(guestPhoneValidation.message || 'Enter a valid phone number.')
      return
    }
    if (!user) {
      promptSignIn(`${window.location.pathname}${window.location.search}`)
      return
    }
    if (paymentTiming === 'now' && !stripeTest.available && !paypalTestReady) {
      toast.error('Test-mode payments are not available right now. Choose Reserve & Pay Later or try again shortly.')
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
        childAges,
        rooms,
        valueAddIds: [],
        paymentTiming,
        paymentProvider: paymentTiming === 'now' ? effectiveProvider : 'STRIPE',
        guestFirstName: first,
        guestLastName: last,
        guestEmail: email,
        guestPhone: guestPhone.trim().length > 0
          ? (guestPhoneValidation.e164 ?? undefined)
          : undefined,
        specialRequests: specialRequests.trim() || undefined,
      })
      setBooking(result.booking)
      setPaymentLink(result.paymentLink || null)
      setStep('payment')
      const next = new URLSearchParams({
        checkIn,
        checkOut,
        adults: String(adults),
        children: String(children),
        rooms: String(rooms),
        step: 'payment',
        bookingId: result.booking.id,
      })
      if (childAges.length) next.set('childAges', childAges.join(','))
      if (selectedRoomId) next.set('roomId', selectedRoomId)
      if (selectedRoom?.name) next.set('room', selectedRoom.name)
      if (effectivePlanId) next.set('ratePlanId', effectivePlanId)
      navigate(`/stays/${slug}/book?${next.toString()}`, { replace: true })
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

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Lock size={30} className="mx-auto text-slate-400" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in to continue</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your reservation, guest details and payment are tied to your Travio Ghana account.
        </p>
        <button
          type="button"
          onClick={() => promptSignIn(`${window.location.pathname}${window.location.search}`)}
          className="mt-5 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Sign in
        </button>
        <p className="mt-4">
          <Link to={`/stays/${slug}`} className="text-sm font-semibold text-emerald-700 hover:underline">
            Back to {stay?.name || 'the property'}
          </Link>
        </p>
      </div>
    )
  }

  if (loading || resuming) {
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
        <p className="mt-2 text-sm text-slate-600">
          {error || 'The property is not available for these dates.'}
        </p>
        <Link
          to={slug ? `/stays/${slug}` : '/stays'}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
        >
          <ArrowLeft size={16} /> Back to the stay
        </Link>
      </div>
    )
  }

  if (step === 'payment' && !booking) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Reservation not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          We couldn&apos;t load the reservation for this checkout. Start again from the property.
        </p>
        <Link
          to={`/stays/${slug}`}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
        >
          <ArrowLeft size={16} /> Back to the stay
        </Link>
      </div>
    )
  }

  const availableRooms = availability.rooms.filter(
    (room) => room.available && room.ratePlans.some((plan) => plan.available),
  )
  const selectedPlanAmount = quote ? quoteAmount : Number(selectedPlan?.amount || 0)
  const stayNights = Number(quote?.nights || nightsBetweenIso(checkIn, checkOut))

  return (
    <>
      <SEO
        title={`Book ${stay.name} | Travio Ghana`}
        description={`Book ${stay.name} in ${stay.city || 'Ghana'} with live availability and secure USD payment.`}
      />
      <div className="stay-checkout-shell mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:pb-12">
        <Link
          to={`/stays/${stay.slug}`}
          title={`Back to ${stay.name}`}
          className="inline-flex max-w-full min-w-0 items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft size={16} className="shrink-0" />
          <span className="truncate">Back to {stay.name}</span>
        </Link>

        <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-center text-sm font-semibold text-emerald-900">
          {step === 'details'
            ? 'Great choice! You’re almost done.'
            : 'Almost there — complete your payment to confirm the reservation.'}
        </div>

        <div className="mt-4">
          <CheckoutSteps step={step} />
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[0.72fr_1.28fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <CheckoutSummary
              stay={stay}
              room={selectedRoom}
              plan={selectedPlan}
              quote={quote}
              bookingAmount={booking?.amount}
              bookingNights={booking?.nights}
              bookingRoomName={booking?.roomName}
              checkIn={summaryCheckIn}
              checkOut={summaryCheckOut}
              adults={summaryAdults}
              children={summaryChildren}
              rooms={rooms}
              policy={policy}
              editable={step === 'details' && !bookingIdParam}
              onEditStay={handleEditStay}
            />
          </aside>

          <div className="space-y-5">
            {step === 'details' ? (
              <form onSubmit={(event) => void handleDetailsNext(event)} className="space-y-5">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
                        Step 2
                      </p>
                      <h1 className="mt-1 text-2xl font-bold text-slate-900">Enter your details</h1>
                    </div>
                    <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                      <Users size={14} /> {totalGuests} guest{totalGuests === 1 ? '' : 's'} · {rooms} room{rooms === 1 ? '' : 's'}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                      {initials(user.name || user.email)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                        You are signed in
                      </p>
                      <p className="truncate text-sm font-bold text-slate-900">
                        {user.name || 'Travio guest'}
                      </p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>

                  <p className="mt-5 rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-900">
                    Almost done! Just fill in the required info.
                  </p>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <label className="block" htmlFor="stay-checkout-first-name">
                      <span className="text-sm font-semibold text-slate-800">First name *</span>
                      <input
                        id="stay-checkout-first-name"
                        value={guestFirstName}
                        onChange={(event) => setGuestFirstName(event.target.value)}
                        autoComplete="given-name"
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                      />
                    </label>
                    <label className="block" htmlFor="stay-checkout-last-name">
                      <span className="text-sm font-semibold text-slate-800">Last name *</span>
                      <input
                        id="stay-checkout-last-name"
                        value={guestLastName}
                        onChange={(event) => setGuestLastName(event.target.value)}
                        autoComplete="family-name"
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                      />
                    </label>
                    <label className="block sm:col-span-2" htmlFor="stay-checkout-email">
                      <span className="text-sm font-semibold text-slate-800">Email address *</span>
                      <input
                        id="stay-checkout-email"
                        type="email"
                        value={guestEmail}
                        onChange={(event) => setGuestEmail(event.target.value)}
                        autoComplete="email"
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                      />
                    </label>
                    <PhoneNumberField
                      id="stay-checkout-phone"
                      label="Telephone (mobile preferred)"
                      countryCode={guestPhoneCountryCode}
                      nationalNumber={guestPhone}
                      onCountryCodeChange={(value) => {
                        setGuestPhoneCountryCode(value)
                        setGuestPhoneTouched(true)
                      }}
                      onNationalNumberChange={(value) => setGuestPhone(value)}
                      onBlur={() => setGuestPhoneTouched(true)}
                      error={guestPhoneError}
                      helperText="Optional. Pick a country code or paste a full international number."
                      allowEmpty
                      autoComplete="tel"
                      className="sm:col-span-2"
                    />
                  </div>
                </section>

                <section
                  id="checkout-stay-details"
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Your stay</h2>
                      <p className="mt-1 text-sm text-slate-600">
                        Change dates, guests, room or rate before you continue.
                      </p>
                    </div>
                    {selectedRoom && (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        {selectedRoom.name}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-slate-800">
                        Check-in and check-out
                      </span>
                      <div className="mt-2">
                        <StayDateRangePicker
                          variant="booking"
                          range={dateRange}
                          onChange={handleDateRangeChange}
                          minDate={todayDate}
                        />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-slate-800">
                        Rooms &amp; guests
                      </span>
                      <div className="mt-2">
                        <StayGuestPicker
                          variant="booking"
                          value={guestSelectionValue}
                          onChange={handleGuestsChange}
                          summary={guestSummaryLabel(guestSelectionValue)}
                        />
                      </div>
                    </div>
                  </div>

                  {availabilityLoading ? (
                    <div
                      className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600"
                      role="status"
                    >
                      <Loader2 size={16} className="animate-spin text-emerald-600" />
                      Checking live availability for your new dates…
                    </div>
                  ) : selectedRoom ? (
                    <>
                      <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">
                              Selected room
                            </p>
                            <h3 className="mt-1 text-base font-bold text-slate-900">
                              {selectedRoom.name}
                            </h3>
                            <p className="mt-1 text-xs text-slate-600">
                              Sleeps up to {Number(selectedRoom.adults || 1) + Number(selectedRoom.children || 0)} guests
                              {selectedRoom.kind ? ` · ${selectedRoom.kind}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-expanded={roomPickerOpen}
                            aria-controls="checkout-room-picker"
                            onClick={() => setRoomPickerOpen((open) => !open)}
                            className="inline-flex min-w-[10.5rem] items-center justify-center gap-1.5 rounded-full border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                          >
                            {roomPickerOpen ? 'Close room list' : 'Change room or rate'}
                            <ChevronDown
                              size={14}
                              aria-hidden="true"
                              className={`shrink-0 transition-transform duration-200 ${
                                roomPickerOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        </div>

                        {selectedPlan && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-100 bg-white px-3 py-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">
                                {selectedPlan.ratePlanName || 'Standard rate'}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-600">
                                {policyLabel(selectedPlan.cancellationPolicy)}
                              </p>
                            </div>
                            <p className="text-right">
                              <span className="block text-lg font-bold text-slate-900">
                                {selectedPlanAmount > 0 ? formatUsd(selectedPlanAmount) : '—'}
                              </span>
                              <span className="block text-[11px] text-slate-500">
                                {stayNights > 0
                                  ? `${stayNights} ${stayNights === 1 ? 'night' : 'nights'} total`
                                  : 'total'}
                              </span>
                            </p>
                          </div>
                        )}
                      </div>

                      <AnimatePresence>
                        {roomPickerOpen && (
                          <motion.div
                            key="checkout-room-picker"
                            id="checkout-room-picker"
                            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                            animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                            transition={
                              reduceMotion
                                ? { duration: 0 }
                                : {
                                    height: {
                                      duration: 0.28,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                    opacity: { duration: 0.2, ease: 'easeOut' },
                                  }
                            }
                            className="overflow-hidden"
                          >
                            <div className="pt-4">
                              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                                <div className="flex items-center justify-between gap-3">
                                  <h3 className="text-sm font-bold text-slate-900">
                                    Available rooms
                                  </h3>
                                  <button
                                    type="button"
                                    onClick={() => setRoomPickerOpen(false)}
                                    className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                                  >
                                    Keep current room
                                  </button>
                                </div>
                                {availableRooms.map((room, index) => (
                                  <motion.div
                                    key={room.id}
                                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={
                                      reduceMotion
                                        ? { duration: 0 }
                                        : {
                                            duration: 0.22,
                                            delay: Math.min(index, 5) * 0.04,
                                            ease: 'easeOut',
                                          }
                                    }
                                    className="rounded-xl border border-slate-200 bg-white p-4"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div>
                                        <h4 className="font-semibold text-slate-900">{room.name}</h4>
                                        <p className="text-xs text-slate-500">
                                          Sleeps up to {Number(room.adults || 1) + Number(room.children || 0)} guests
                                        </p>
                                      </div>
                                      {selectedRoomId === room.id && (
                                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                          Current room
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      {room.ratePlans.map((plan) => {
                                        const active = selectedRoomId === room.id
                                          && effectivePlanId === (plan.ratePlanId || '')
                                        return (
                                          <button
                                            key={`${room.id}:${plan.ratePlanId || 'default'}`}
                                            type="button"
                                            disabled={!plan.available}
                                            onClick={() => handleSelectRoomPlan(room.id, plan.ratePlanId || '')}
                                            className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-left transition ${
                                              active
                                                ? 'border-emerald-500 bg-emerald-50'
                                                : 'border-slate-200 hover:border-slate-300'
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
                                                  <span className="block text-base font-bold text-slate-900">
                                                    {formatUsd(plan.amount)}
                                                  </span>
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
                                  </motion.div>
                                ))}
                                {availableRooms.length === 0 && (
                                  <p className="text-sm text-slate-500">
                                    No rooms are available for these dates.
                                  </p>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </>
                  ) : (
                    <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                      No rooms are available for these dates. Try different dates or another stay.
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-bold text-slate-900">Payment timing</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPaymentTiming('now')}
                      className={`rounded-xl border p-4 text-left transition ${
                        paymentTiming === 'now'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-200 hover:border-slate-300'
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
                      className={`rounded-xl border p-4 text-left transition ${
                        paymentTiming === 'later'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-200 hover:border-slate-300'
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
                    stripeTest.available || paypalTestReady ? (
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {stripeTest.available && (
                          <button
                            type="button"
                            onClick={() => setProvider('STRIPE')}
                            className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                              effectiveProvider === 'STRIPE' ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700'
                            }`}
                          >
                            Card (Stripe)
                          </button>
                        )}
                        {paypalTestReady && (
                          <button
                            type="button"
                            onClick={() => setProvider('PAYPAL')}
                            className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                              effectiveProvider === 'PAYPAL' ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700'
                            }`}
                          >
                            PayPal
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
                        Test-mode online payments are unavailable right now. Choose Reserve &amp; Pay Later or try again shortly.
                      </p>
                    )
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Special requests</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Requests aren&apos;t guaranteed and are subject to availability at the property.
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">{specialRequests.length} / 1000</span>
                  </div>
                  <textarea
                    value={specialRequests}
                    onChange={(event) => setSpecialRequests(event.target.value.slice(0, 1000))}
                    rows={4}
                    maxLength={1000}
                    placeholder="Please write your requests in English."
                    className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </section>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 sm:border-0 sm:bg-transparent sm:p-0">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div className="min-w-0" aria-live="polite" data-testid="checkout-total">
                      {loadingQuote ? (
                        <span className="flex items-center gap-2 text-sm text-slate-600">
                          <Loader2 size={16} className="animate-spin text-emerald-600" /> Calculating total…
                        </span>
                      ) : quote ? (
                        <>
                          <span className="block text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 sm:hidden">
                            Total price
                          </span>
                          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 sm:mt-0 sm:inline">
                            <span className="hidden text-xs text-slate-500 sm:inline">Total</span>
                            <b className="text-3xl font-extrabold leading-none tracking-tight text-slate-900 tabular-nums sm:text-sm sm:font-bold sm:leading-normal sm:tracking-normal">
                              {formatUsd(quoteAmount)}
                            </b>
                            {sourceAmount > 0 && String(quote.sourceCurrency || '').toUpperCase() !== 'USD' && (
                              <span className="block w-full text-xs text-slate-500 sm:inline sm:w-auto">
                                {formatGhs(sourceAmount)} at {fxRate.toFixed(2)} GHS/USD
                              </span>
                            )}
                          </div>
                          <span className="mt-1 block text-[11px] text-slate-500 sm:hidden">
                            Includes taxes and fees
                          </span>
                        </>
                      ) : (
                        <span className="text-sm text-rose-600">{quoteError || 'Choose a room to see the total.'}</span>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={!quote || submitting || !selectedRoomId}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3.5 text-base font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:py-3 sm:text-sm"
                    >
                      {submitting ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />}
                      Next: Final details
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="space-y-5">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
                    Step 3
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-slate-900">Confirm your reservation</h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {paymentTiming === 'later'
                      ? 'Your room is held. Complete payment before the deadline below.'
                      : 'Choose a payment method and complete your booking securely.'}
                  </p>
                  <div className="mt-4 grid gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">Guest</span>
                      <p className="font-semibold text-slate-900">{booking?.guestName}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Email</span>
                      <p className="truncate font-semibold text-slate-900">{booking?.guestEmail}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Room</span>
                      <p className="font-semibold text-slate-900">{booking?.roomName || selectedRoom?.name}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Total</span>
                      <p className="text-lg font-bold text-slate-900 tabular-nums">
                        {formatUsd(Number(booking?.amount || quoteAmount || 0))}
                      </p>
                    </div>
                  </div>
                </section>

                {paymentTiming === 'later' ? (
                  <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
                    <div className="flex items-start gap-3">
                      <Sparkles size={20} className="mt-0.5 shrink-0 text-emerald-700" />
                      <div>
                        <h2 className="text-lg font-bold text-emerald-950">Reserve now, pay later</h2>
                        <p className="mt-1 text-sm leading-relaxed text-emerald-900">
                          Your room is held until{' '}
                          <b>
                            {payLaterDate
                              ? formatStayDate(localIsoDate(payLaterDate))
                              : 'the payment deadline'}
                          </b>
                          . Use the secure payment link from your reservation email to finish payment.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                          {paymentLink && (
                            <a
                              href={paymentLink}
                              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                            >
                              <Lock size={15} /> Pay now
                            </a>
                          )}
                          {booking && (
                            <Link
                              to={`/stays/bookings/${encodeURIComponent(booking.id)}`}
                              className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                            >
                              View reservation <ChevronRight size={15} />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </section>
                ) : booking ? (
                  <StayPaymentPanel
                    booking={booking}
                    checkout
                    onRefresh={refreshBooking}
                    note="Your room is held while you pay. The amount is charged in USD."
                  />
                ) : null}

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-900">Before you confirm</h2>
                  <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                    <li className="flex items-start gap-2">
                      <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                      Your reservation is confirmed as soon as payment succeeds.
                    </li>
                    <li className="flex items-start gap-2">
                      <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                      The property confirms the room and final rate shown in your summary.
                    </li>
                    <li className="flex items-start gap-2">
                      <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                      Card details are handled by Stripe. Travio never stores them.
                    </li>
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-emerald-700">
                    <Link to="/refund-policy" className="hover:underline">Cancellation policy</Link>
                    <Link to="/terms-and-conditions" className="hover:underline">Terms</Link>
                    <Link to="/privacy-policy" className="hover:underline">Privacy</Link>
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
