import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import Footer from '../../components/Footer'
import SEO from '../../components/SEO'
import CheckoutElements, { type CheckoutElementsHandle } from '../../components/booking/CheckoutElements'
import LocationPicker from '../../components/booking/LocationPicker'
import { CalendarPicker } from '../../components/ui/apple-calendar-picker'
import ComboCheckoutSkeleton from './ComboCheckoutSkeleton'
import { useAuthUser } from '../../hooks/useAuthUser'
import { useExpeditionTour, type TourDetailData } from '../../hooks/useExpeditionTours'
import { usePaymentCapabilities, useTourAvailability } from '../../hooks/useExpeditionBookings'
import { useTravelerSelection } from '../../hooks/useTravelerSelection'
import {
  useCaptureComboPaypal,
  useComboGroup,
  useComboPaypalApproval,
  useComboQuote,
  useConfirmCombo,
  useCreateComboPaymentIntent,
  useDecemberDealsConfig,
  useReleaseComboGroup,
  type ComboCalculateResult,
  type ComboCheckoutItemInput,
} from '../../hooks/useDecemberDeals'
import {
  COMBO_DUPLICATE_DATE_ERROR,
  HERO_TOUR_LABELS,
  classifyComboSelection,
  findDuplicateComboDate,
  formatUsd,
  isCampaignLive,
  localDateKey,
  type ComboClassification,
  type DecemberDealsConfig,
} from '../../lib/decemberDeals'
import { setGuestToken } from '../../lib/guestSession'
import PhoneNumberField from '../../components/booking/PhoneNumberField'
import OptimizedImage from '../../components/shared/OptimizedImage'
import { buildE164Phone, isValidPhoneInput } from '../../lib/phone'
import { distanceMeters, pickupZoneStatus } from '../../lib/pickupZone'
import { pickupSearchOriginFor } from '../../lib/pickupSearchOrigin'
import { resolveMethod } from '../../lib/paymentSelection'
import paypalMark from '../../assets/icons/paypal2.svg'
import paypalWordmark from '../../assets/payments/paypal-wordmark.svg'
import visaLogo from '../../assets/payments/visa-mark.svg'
import mastercardLogo from '../../assets/payments/mastercard-mark.svg'
import amexLogo from '../../assets/payments/amex-mark.svg'
import discoverLogo from '../../assets/payments/discover-mark.svg'
import type { DayAvailability } from '../../lib/tourAvailability'
import type { TourOption } from '../../lib/tourTypes'
import {
  areAllComboGuestsValid,
  buildComboConfirmItems,
  buildComboQuoteItems,
  formatGuestCount,
  guestCountFromTravelers,
  type ComboTourGuestSnapshot,
} from './comboCheckoutGuests'
import './ComboCheckoutPage.css'

function formatDateLabel(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Calendar-day bounds of the December Deals travel window, derived from the
 * campaign start/end ISO instants (UTC date keys) so the picker and server
 * validation agree on the same first/last travel dates.
 */
function campaignDateBounds(config: DecemberDealsConfig) {
  const parseKey = (iso: string): Date => {
    const key = new Date(iso).toISOString().slice(0, 10)
    const [year, month, day] = key.split('-').map(Number)
    return new Date(year, month - 1, day)
  }
  const minDate = parseKey(config.campaign.startDate)
  const maxDate = parseKey(config.campaign.endDate)
  const format = (date: Date) => date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return {
    minDate,
    maxDate,
    minKey: localDateKey(minDate),
    maxKey: localDateKey(maxDate),
    minLabel: format(minDate),
    maxLabel: format(maxDate),
  }
}

function selectableOptions(tour: TourDetailData): TourOption[] {
  return (Array.isArray(tour.options) ? tour.options : []).filter((option) => !option.isPrivate)
}

function pickupRequiredForTour(tour: TourDetailData): boolean {
  if (tour.meetingMode === 'meeting_point' || tour.meetingMode === 'none') return false
  return (
    tour.meetingMode === 'pickup' ||
    tour.pickupIncluded === true ||
    (tour.pickupAreas?.length ?? 0) > 0 ||
    (tour.pickupLocations?.length ?? 0) > 0 ||
    tour.pickupType != null
  )
}

type SharedPickupStatus = 'in_area' | 'outside' | 'excluded' | 'no_coords'

function sharedPickupStatus(
  tour: TourDetailData,
  address: string,
  coords: { lat: number; lng: number } | null,
): SharedPickupStatus {
  if (!coords) return 'no_coords'
  const areas = tour.pickupAreas || []
  if (areas.length > 0) {
    const status = pickupZoneStatus({ name: address, lat: coords.lat, lng: coords.lng }, areas)
    if (status === 'in_area' || status === 'outside' || status === 'excluded') return status
    return 'outside'
  }
  const locations = tour.pickupLocations || []
  if (locations.length > 0) {
    const match = locations.some((loc) => {
      const lat = loc.lat
      const lng = loc.lng
      if (lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)) {
        return distanceMeters(coords.lat, coords.lng, lat, lng) <= 200
      }
      return !!loc.name && address.toLowerCase().includes(loc.name.toLowerCase())
    })
    return match ? 'in_area' : 'outside'
  }
  return 'outside'
}

function useHoldExpired(expiresAt?: string | null): boolean {
  const [expiredKey, setExpiredKey] = useState<string | null>(null)
  useEffect(() => {
    if (!expiresAt) return
    const ms = Math.max(0, new Date(expiresAt).getTime() - Date.now())
    const timer = window.setTimeout(() => setExpiredKey(expiresAt), ms)
    return () => window.clearTimeout(timer)
  }, [expiresAt])
  return !!expiresAt && expiredKey === expiresAt
}

function useHoldCountdown(expiresAt?: string | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!expiresAt) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [expiresAt])
  if (!expiresAt) return { minutes: 0, seconds: 0, expired: false }
  const ms = Math.max(0, new Date(expiresAt).getTime() - now)
  return { minutes: Math.floor(ms / 60000), seconds: Math.floor((ms % 60000) / 1000), expired: ms <= 0 }
}

/* ────────────────────────────────────────────────────────────── */
/* Per-tour date picker with live availability                     */
/* ────────────────────────────────────────────────────────────── */

function ComboDatePicker({
  tour,
  value,
  onChange,
  disabled,
  bounds,
}: {
  tour: TourDetailData
  value?: string
  onChange: (dateISO: string) => void
  disabled?: boolean
  bounds: ReturnType<typeof campaignDateBounds>
}) {
  const [open, setOpen] = useState(false)
  const clampMonthToBounds = useCallback((date: Date) => {
    const monthStart = new Date(date.getFullYear(), date.getMonth(), 1)
    const minMonth = new Date(bounds.minDate.getFullYear(), bounds.minDate.getMonth(), 1)
    const maxMonth = new Date(bounds.maxDate.getFullYear(), bounds.maxDate.getMonth(), 1)
    if (monthStart < minMonth) return minMonth
    if (monthStart > maxMonth) return maxMonth
    return monthStart
  }, [bounds])
  const [month, setMonth] = useState(() => {
    const base = value ? new Date(`${value}T00:00:00`) : new Date()
    const clamped = clampMonthToBounds(base)
    return { year: clamped.getFullYear(), month: clamped.getMonth() }
  })
  const start = `${month.year}-${String(month.month + 1).padStart(2, '0')}-01`
  const end = localDateKey(new Date(month.year, month.month + 1, 0))
  const { data: calendar = [], isLoading } = useTourAvailability(tour.id, start, end)
  const availabilityMap = useMemo(() => {
    const map = new Map<string, DayAvailability>()
    for (const day of calendar) map.set(day.date, day.status)
    return map
  }, [calendar])
  const selectedDate = value ? new Date(`${value}T00:00:00`) : null
  const outOfRangeMessage = `December Deals travel dates are ${bounds.minLabel} – ${bounds.maxLabel}`
  const rangeNote = `December Deals travel dates: ${bounds.minLabel} – ${bounds.maxLabel}`

  return (
    <div className="dc-date">
      <button
        type="button"
        className={`dc-date-btn${value ? ' has-value' : ''}`}
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        disabled={disabled}
      >
        <CalendarDays size={16} aria-hidden="true" />
        <span>{value ? formatDateLabel(value) : 'Choose a date'}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <CalendarPicker
          isOpen={open}
          onClose={() => setOpen(false)}
          selectedDate={selectedDate}
          onDateSelect={(date) => {
            const key = localDateKey(date)
            if (key < bounds.minKey || key > bounds.maxKey) return
            onChange(key)
            setOpen(false)
          }}
          getAvailability={(date) => {
            const key = localDateKey(date)
            if (key < bounds.minKey || key > bounds.maxKey) return 'blocked'
            return availabilityMap.get(key) ?? (isLoading ? 'blocked' : 'available')
          }}
          minDate={bounds.minDate}
          maxDate={bounds.maxDate}
          outOfRangeMessage={outOfRangeMessage}
          footer={<p className="dc-date-range-note">{rangeNote}</p>}
          loading={isLoading}
          onMonthChange={(year, nextMonth) => setMonth({ year, month: nextMonth })}
        />
      )}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────── */
/* Per-tour card with its own guest selector                       */
/* ────────────────────────────────────────────────────────────── */

function ComboTourCard({
  tour,
  index,
  isExtra,
  discountPct,
  image,
  date,
  onDateChange,
  options,
  chosenOption,
  onOptionChange,
  disabled,
  bounds,
  onGuestsChange,
}: {
  tour: TourDetailData
  index: number
  isExtra: boolean
  discountPct?: number
  image: string
  date?: string
  onDateChange: (dateISO: string) => void
  options: TourOption[]
  chosenOption?: string
  onOptionChange: (optionId: string) => void
  disabled: boolean
  bounds: ReturnType<typeof campaignDateBounds>
  onGuestsChange: (tourId: string, snapshot: ComboTourGuestSnapshot) => void
}) {
  const {
    travelerOptions,
    increment,
    decrement,
    canIncrementCount,
    canDecrementCount,
    travelersPayload,
    totalTravelers,
    mixIssues,
  } = useTravelerSelection(tour, { defaultAdultCount: 1 })
  const guestsValid = totalTravelers >= 1 && mixIssues.length === 0

  useEffect(() => {
    onGuestsChange(tour.id, {
      travelersPayload,
      totalTravelers,
      valid: guestsValid,
    })
  }, [tour.id, travelersPayload, totalTravelers, guestsValid, onGuestsChange])

  return (
    <article className="dc-tour-card">
      <div className="dc-tour-head">
        <div className="dc-tour-thumb">
          {image ? (
            <OptimizedImage
              src={image}
              alt=""
              width={72}
              height={72}
              widths={[72, 144]}
              crop="limit"
              sizes="72px"
              loading="lazy"
            />
          ) : null}
        </div>
        <div className="dc-tour-info">
          <p className="dc-tour-kicker">
            {isExtra
              ? `Fourth tour · ${discountPct}% off`
              : HERO_TOUR_LABELS[tour.id] || `Hero tour ${index + 1}`}
          </p>
          <h3 className="dc-tour-title">{tour.title}</h3>
          <p className="dc-tour-meta">
            {[tour.location, tour.duration, tour.category].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      <div className="dc-tour-fields">
        <div className="dc-field">
          <span className="dc-field-label">Date</span>
          <ComboDatePicker
            tour={tour}
            value={date}
            onChange={onDateChange}
            disabled={disabled}
            bounds={bounds}
          />
        </div>
        {options.length > 1 && (
          <label className="dc-field dc-field-select">
            <span className="dc-field-label">Option</span>
            <select
              value={chosenOption || ''}
              onChange={(event) => onOptionChange(event.target.value)}
              disabled={disabled}
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>{option.title}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="dc-tour-guests">
        <div className="dc-tour-guests-head">
          <span className="dc-field-label">Guests for this tour</span>
          <span className="dc-tour-guests-total">{formatGuestCount(totalTravelers)}</span>
        </div>
        <div className="dc-travelers">
          {travelerOptions.map((option) => (
            <div className="dc-traveler-row" key={option.key}>
              <div className="dc-traveler-copy">
                <p className="dc-traveler-label">{option.label}</p>
                <p className="dc-traveler-age">
                  {[option.age, option.price].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="dc-stepper">
                <button
                  type="button"
                  onClick={() => decrement(option.key)}
                  disabled={!canDecrementCount(option.key) || disabled}
                  aria-label={`Remove ${option.label} for ${tour.title}`}
                >
                  <Minus size={15} />
                </button>
                <span aria-live="polite">{option.count}</span>
                <button
                  type="button"
                  onClick={() => increment(option.key)}
                  disabled={!canIncrementCount(option.key) || disabled}
                  aria-label={`Add ${option.label} for ${tour.title}`}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
        {mixIssues.length > 0 && (
          <p className="dc-inline-warning" role="alert">
            <AlertCircle size={15} aria-hidden="true" /> {mixIssues[0].message}
          </p>
        )}
      </div>
      {isExtra && discountPct != null && (
        <p className="dc-tour-note">
          Your TravioGhana Special discount of {discountPct}% applies to this tour only.
        </p>
      )}
    </article>
  )
}

/* ────────────────────────────────────────────────────────────── */
/* Route entry + state gates                                       */
/* ────────────────────────────────────────────────────────────── */

export default function ComboCheckoutPage() {
  const [searchParams] = useSearchParams()
  const groupIdParam = searchParams.get('group')
  const { config } = useDecemberDealsConfig()
  const live = isCampaignLive(config)

  if (groupIdParam && searchParams.get('paypal') === 'cancelled') {
    return <ComboPaypalCancelled groupId={groupIdParam} tours={searchParams.get('tours')} />
  }
  if (groupIdParam) {
    return <ComboPaymentStep groupId={groupIdParam} />
  }
  if (!config.checkoutEnabled || !live) {
    return (
      <CheckoutMessage
        title="Combo checkout is not available"
        body="The Massive December Deals combo checkout is not open right now. Browse the December deals to see the current offers."
        backTo="/december-deals"
        backLabel="Back to December Deals"
      />
    )
  }
  return (
    <ComboCheckoutBuilder config={config} />
  )
}

function CheckoutMessage({
  title,
  body,
  backTo,
  backLabel,
}: {
  title: string
  body: string
  backTo: string
  backLabel: string
}) {
  return (
    <div className="dc-page dc-message-page">
      <SEO title="December Deals checkout" robots="noindex, nofollow" />
      <div className="dc-message-card">
        <span className="dc-message-icon" aria-hidden="true">
          <AlertCircle size={24} />
        </span>
        <h1>{title}</h1>
        <p>{body}</p>
        <Link to={backTo} className="dc-btn dc-btn-primary">
          {backLabel}
        </Link>
      </div>
      <Footer />
    </div>
  )
}

function ComboCheckoutBuilder({ config }: { config: DecemberDealsConfig }) {
  const [searchParams] = useSearchParams()
  const tourIds = useMemo(
    () =>
      (searchParams.get('tours') || '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    [searchParams],
  )
  const classification = useMemo(() => classifyComboSelection(tourIds, config), [tourIds, config])

  // Fixed four calls (max combo size) — undefined ids stay disabled.
  const q0 = useExpeditionTour(tourIds[0])
  const q1 = useExpeditionTour(tourIds[1])
  const q2 = useExpeditionTour(tourIds[2])
  const q3 = useExpeditionTour(tourIds[3])
  const queryList = [q0, q1, q2, q3]
  const tours = tourIds
    .map((_id, index) => queryList[index]?.data)
    .filter((tour): tour is TourDetailData => Boolean(tour))
  const loading = tourIds.slice(0, 4).some((_id, index) => queryList[index]?.isLoading)
  const errored = tourIds.slice(0, 4).some((_id, index) => queryList[index]?.isError)

  if (tourIds.length === 0 || !classification.ok) {
    return (
      <CheckoutMessage
        title="This combo needs a little adjusting"
        body={classification.reason || 'Choose 2 hero tours for the Combo Deal, 3 hero tours for TravioGhana Special (with an optional 4th tour for 1.5% off it), or all 4 hero tours to unlock TravioGhana Super Sale’s next-tour 3% reward.'}
        backTo="/december-deals"
        backLabel="Build your combo"
      />
    )
  }
  if (loading || tours.length < tourIds.length) {
    if (errored) {
      return (
        <CheckoutMessage
          title="We couldn’t load one of your tours"
          body="One of the selected tours is unavailable right now. Please try again or build your combo again."
          backTo="/december-deals"
          backLabel="Back to December Deals"
        />
      )
    }
    return (
      <>
        <SEO title="December Deals checkout" robots="noindex, nofollow" />
        <ComboCheckoutSkeleton tourCount={tourIds.length} />
      </>
    )
  }
  return <ComboCheckoutForm tours={tours} classification={classification} config={config} />
}

/* ────────────────────────────────────────────────────────────── */
/* Checkout form: per-tour dates + guests, pickup, pay             */
/* ────────────────────────────────────────────────────────────── */

function ComboCheckoutForm({
  tours,
  classification,
  config,
}: {
  tours: TourDetailData[]
  classification: ComboClassification
  config: DecemberDealsConfig
}) {
  const navigate = useNavigate()
  const user = useAuthUser()
  const campaignBounds = useMemo(() => campaignDateBounds(config), [config])

  const [dates, setDates] = useState<Record<string, string>>({})
  const [optionIds, setOptionIds] = useState<Record<string, string>>({})
  const [fullName, setFullName] = useState(() => user?.name || '')
  const [email, setEmail] = useState(() => user?.email || '')
  const [phoneCode, setPhoneCode] = useState('+233')
  const [phone, setPhone] = useState('')
  const [pickupChoice, setPickupChoice] = useState<'now' | 'later'>('now')
  const [pickupAddress, setPickupAddress] = useState('')
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const submitLockRef = useRef(false)
  const confirmCombo = useConfirmCombo()
  const capabilities = usePaymentCapabilities('USD', 'now')
  const paypalAvailable = Boolean(capabilities.data?.paypal.available)
  const [paymentMethodChoice, setPaymentMethodChoice] = useState<'card' | 'paypal'>('card')
  const paymentMethod = resolveMethod(paymentMethodChoice, paypalAvailable)
  const [travelersByTour, setTravelersByTour] = useState<Record<string, ComboTourGuestSnapshot>>({})
  const handleTourGuestsChange = useCallback((tourId: string, snapshot: ComboTourGuestSnapshot) => {
    setTravelersByTour((prev) => {
      const current = prev[tourId]
      if (
        current &&
        current.totalTravelers === snapshot.totalTravelers &&
        current.valid === snapshot.valid &&
        JSON.stringify(current.travelersPayload) === JSON.stringify(snapshot.travelersPayload)
      ) {
        return prev
      }
      return { ...prev, [tourId]: snapshot }
    })
  }, [])

  const pickupTours = useMemo(() => tours.filter(pickupRequiredForTour), [tours])
  const pickupSearchOrigin = useMemo(() => pickupSearchOriginFor(pickupTours), [pickupTours])
  const pickupStatuses = useMemo(() => {
    const statuses: Record<string, SharedPickupStatus> = {}
    for (const tour of pickupTours) {
      statuses[tour.id] = sharedPickupStatus(tour, pickupAddress, pickupCoords)
    }
    return statuses
  }, [pickupTours, pickupAddress, pickupCoords])

  const excludedTours = pickupTours.filter((tour) => pickupStatuses[tour.id] === 'excluded')
  const outsideTours = pickupTours.filter((tour) => pickupStatuses[tour.id] === 'outside')
  const hasConfirmedPickup = pickupAddress.trim().length >= 3 && pickupCoords != null
  const pickupExcluded = excludedTours.length > 0
  // No confirmed address (choice "later", or leaving "choose now" empty/partial)
  // defers pickup until after booking so payment is never blocked.
  const pickupDeferred = pickupTours.length > 0 && (pickupChoice === 'later' || !hasConfirmedPickup)
  const pickupReady = pickupTours.length === 0 || !pickupExcluded

  const optionIdFor = useCallback((tour: TourDetailData): string | undefined => {
    const options = selectableOptions(tour)
    if (options.length === 0) return undefined
    const stored = optionIds[tour.id]
    if (stored && options.some((option) => option.id === stored)) return stored
    if (tour.defaultOptionId && options.some((option) => option.id === tour.defaultOptionId)) return tour.defaultOptionId
    return options[0]?.id
  }, [optionIds])

  const allDatesChosen = tours.every((tour) => Boolean(dates[tour.id]))
  const datesWithinCampaign = tours.every((tour) => {
    const dateISO = dates[tour.id]
    return Boolean(dateISO) && dateISO >= campaignBounds.minKey && dateISO <= campaignBounds.maxKey
  })
  const tourIds = useMemo(() => tours.map((tour) => tour.id), [tours])
  const duplicateDate = useMemo(
    () => findDuplicateComboDate(tourIds, dates),
    [tourIds, dates],
  )
  const datesDistinct = duplicateDate == null
  const datesValid = allDatesChosen && datesWithinCampaign && datesDistinct
  const travelersOk = areAllComboGuestsValid(tours, travelersByTour)

  const quoteItems = useMemo<ComboCheckoutItemInput[]>(
    () => buildComboQuoteItems(tours, dates, travelersByTour, optionIdFor),
    [tours, dates, travelersByTour, optionIdFor],
  )

  const quoteEnabled = datesValid && travelersOk
  const quote = useComboQuote(quoteItems, quoteEnabled)
  const quoteData: ComboCalculateResult | undefined = quoteEnabled ? quote.data : undefined
  const quoteLoading = quoteEnabled && quote.isFetching
  const quoteError = !quoteEnabled
    ? null
    : quote.error instanceof Error
      ? quote.error.message
      : quote.error
        ? 'Could not price this combo. Please try again.'
        : null

  const nameValid = fullName.trim().length > 1
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const phoneValid = phone.trim().length > 0 && isValidPhoneInput(phoneCode, phone)
  const contactReady = nameValid && emailValid && phoneValid
  const phoneE164 = phoneValid ? buildE164Phone(phoneCode, phone) : null

  const canPay =
    quoteEnabled &&
    Boolean(quoteData) &&
    !quoteLoading &&
    !quoteError &&
    contactReady &&
    pickupReady &&
    !confirmCombo.isPending

  const pickupPayload = pickupTours.length === 0
    ? undefined
    : pickupDeferred
      ? { pickupLater: true }
      : pickupCoords
        ? {
            address: {
              name: pickupAddress.trim(),
              address: pickupAddress.trim(),
              lat: pickupCoords.lat,
              lng: pickupCoords.lng,
            },
            ...(outsideTours.length > 0 || pickupTours.some((t) => pickupStatuses[t.id] !== 'in_area')
              ? { skipValidation: true }
              : {}),
          }
        : undefined

  const handleContinue = async () => {
    if (!canPay || !quoteData || !phoneE164 || confirmCombo.isPending || submitLockRef.current) return
    submitLockRef.current = true
    setSubmitError(null)
    const sharedTravelerFields = {
      phoneNumber: phoneE164,
      ...(!pickupDeferred && pickupAddress.trim() ? { location: pickupAddress.trim() } : {}),
      details: [{ name: fullName.trim(), ageGroup: 'adult' }],
    }
    try {
      const result = await confirmCombo.mutateAsync({
        items: buildComboConfirmItems(
          tours,
          dates,
          travelersByTour,
          optionIdFor,
          sharedTravelerFields,
        ),
        ...(pickupPayload ? { pickup: pickupPayload } : {}),
        paymentProvider: paymentMethod === 'paypal' ? 'paypal' : 'stripe',
        leadTraveler: {
          name: fullName.trim(),
          email: email.trim(),
          phone: phoneE164,
        },
        specialRequests: '',
      })
      if (result.payment?.guestToken) setGuestToken(result.payment.guestToken)

      // The two payment paths are separate: never silently slide a PayPal
      // attempt into the Stripe card form.
      if (paymentMethod === 'paypal') {
        if (result.payment?.provider !== 'paypal' || !result.payment.approvalUrl) {
          throw new Error('PayPal could not be started. Please try again or choose Stripe.')
        }
        window.location.assign(result.payment.approvalUrl)
        return
      }
      if (result.payment?.provider === 'paypal') {
        throw new Error('Stripe payment could not be started. Please try again.')
      }
      if (result.payment?.groupId) {
        navigate(`/december-deals/checkout?group=${encodeURIComponent(result.payment.groupId)}`, { replace: true })
      }
    } catch (error) {
      submitLockRef.current = false
      setSubmitError(error instanceof Error ? error.message : 'Could not start payment. Please try again.')
    }
  }

  const tierName = classification.tier?.name || 'Combo Deal'

  return (
    <div className="dc-page">
      <SEO title="December Deals checkout" robots="noindex, nofollow" />
      <header className="dc-topbar">
        <div className="dc-topbar-inner">
          <Link
            to="/december-deals"
            className="dc-back-link"
            aria-label="Back to December Deals"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back</span>
          </Link>
          <span className="dc-topbar-title">{tierName}</span>
          <span className="dc-topbar-step">
            <ShieldCheck size={15} aria-hidden="true" /> Secure checkout
          </span>
        </div>
      </header>

      <main className="dc-shell">
        <div className="dc-head">
          <p className="dc-eyebrow">Massive December Deals</p>
          <h1 className="dc-title">Plan your December combo</h1>
          <p className="dc-lead">
            Pick a date and guests for each tour, confirm your pickup (now or later), then pay
            once for the whole combo. Combo savings are applied on top of each tour’s existing
            December Sale price.
          </p>
        </div>

        <div className="dc-layout">
          <div className="dc-main">
            {/* Tours + dates + per-tour guests */}
            <section className="dc-block" aria-labelledby="dc-dates-title">
              <h2 className="dc-block-title" id="dc-dates-title">
                <span>1</span> Pick dates &amp; guests
              </h2>
              <p className="dc-block-sub">
                Each experience must be on a different day. Choose a date and guest count for every
                tour in your {tierName}; guests can differ per tour. Travel dates must fall between{' '}
                {campaignBounds.minLabel} and {campaignBounds.maxLabel}.
              </p>
              {duplicateDate && (
                <p className="dc-inline-warning" role="alert">
                  <AlertCircle size={15} aria-hidden="true" /> {COMBO_DUPLICATE_DATE_ERROR}
                </p>
              )}
              <div className="dc-tour-list">
                {tours.map((tour, index) => {
                  const isExtra = classification.tier?.key === 'SPECIAL' && tour.id === classification.extraTourId
                  const img = tour.coverPhoto || tour.images?.[0] || ''
                  return (
                    <ComboTourCard
                      key={tour.id}
                      tour={tour}
                      index={index}
                      isExtra={isExtra}
                      discountPct={isExtra ? classification.tier?.discountPct : undefined}
                      image={img}
                      date={dates[tour.id]}
                      onDateChange={(dateISO) => {
                        setDates((prev) => ({ ...prev, [tour.id]: dateISO }))
                        setSubmitError(null)
                      }}
                      options={selectableOptions(tour)}
                      chosenOption={optionIdFor(tour)}
                      onOptionChange={(optionId) => {
                        setOptionIds((prev) => ({ ...prev, [tour.id]: optionId }))
                      }}
                      disabled={confirmCombo.isPending}
                      bounds={campaignBounds}
                      onGuestsChange={handleTourGuestsChange}
                    />
                  )
                })}
              </div>
            </section>

            {/* Shared pickup */}
            {pickupTours.length > 0 && (
              <section className="dc-block dc-pickup-block" aria-labelledby="dc-pickup-title">
                <h2 className="dc-block-title" id="dc-pickup-title">
                  <span>2</span> Pickup location
                </h2>
                <p className="dc-block-sub">
                  Choose one pickup location for the whole combo now, or choose later and add it
                  before your tour. We check a chosen address against the pickup area of every
                  pickup-enabled tour in your selection.
                </p>
                <div className="dc-pickup-options" role="radiogroup" aria-label="Pickup timing">
                  <label className={`dc-pickup-option${pickupChoice === 'now' ? ' is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="dc-pickup-choice"
                      className="pickup-radio shrink-0"
                      checked={pickupChoice === 'now'}
                      onChange={() => {
                        setPickupChoice('now')
                        setSubmitError(null)
                      }}
                      disabled={confirmCombo.isPending}
                    />
                    <span className="dc-pickup-option-copy">
                      <strong>Choose now</strong>
                      <span>Find your hotel or pickup address and check it against every pickup-enabled tour.</span>
                    </span>
                  </label>
                  <label className={`dc-pickup-option${pickupChoice === 'later' ? ' is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="dc-pickup-choice"
                      className="pickup-radio shrink-0"
                      checked={pickupChoice === 'later'}
                      onChange={() => {
                        setPickupChoice('later')
                        setPickupAddress('')
                        setPickupCoords(null)
                        setSubmitError(null)
                      }}
                      disabled={confirmCombo.isPending}
                    />
                    <span className="dc-pickup-option-copy">
                      <strong>Choose later</strong>
                      <span>Add your pickup location before your tour from your booking.</span>
                    </span>
                  </label>
                </div>
                {pickupChoice === 'now' ? (
                  <>
                    <div className="dc-pickup-field">
                      <p className="dc-field-label dc-pickup-field-label">Pickup address</p>
                      <div className="dc-pickup-picker">
                        <LocationPicker
                          value={pickupAddress}
                          onChange={(value) => {
                            setPickupAddress(value)
                            if (!value.trim()) setPickupCoords(null)
                          }}
                          onCoordsChange={(lat, lng) => {
                            setPickupCoords(lat != null && lng != null ? { lat, lng } : null)
                          }}
                          placeholder="Search your hotel or pickup address"
                          valid={hasConfirmedPickup && !pickupExcluded && outsideTours.length === 0}
                          outOfZone={outsideTours.length > 0}
                          error={
                            pickupExcluded
                              ? 'This address is in an excluded pickup area for one of your tours. Please choose another pickup location.'
                              : undefined
                          }
                          confirmed={pickupTours.every((tour) => pickupStatuses[tour.id] === 'in_area')}
                          searchOrigin={pickupSearchOrigin}
                          alwaysShowGoogleSearch
                        />
                      </div>
                      <p className="dc-pickup-tip">
                        Can’t find your hotel or landmark? Type at least 3 characters, then choose{' '}
                        <strong>Search Google Maps</strong> in the suggestion list.
                      </p>
                      {!hasConfirmedPickup && (
                        <p className="dc-pickup-tip dc-pickup-tip-optional">
                          No pickup location selected yet — you can still pay now and add it from
                          your booking later.
                        </p>
                      )}
                    </div>
                    <ul className="dc-pickup-status-list">
                      {pickupTours.map((tour) => {
                        const status = pickupStatuses[tour.id]
                        const label = status === 'in_area'
                          ? 'Address is inside the pickup area'
                          : status === 'outside'
                            ? 'Outside the usual pickup area — your confirmed address will be shared with the operator'
                            : status === 'excluded'
                              ? 'This address is excluded from pickup for this tour'
                              : 'No pickup address selected yet — you can add it after booking'
                        return (
                          <li key={tour.id} className={`dc-pickup-status is-${status}`}>
                            <span className="dc-pickup-status-icon" aria-hidden="true">
                              {status === 'in_area' ? <Check size={13} strokeWidth={3} /> : <MapPin size={13} />}
                            </span>
                            <span className="dc-pickup-status-copy">
                              <span className="dc-pickup-status-tour">{tour.title}</span>
                              <span className="dc-pickup-status-text">{label}</span>
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                ) : (
                  <p className="dc-pickup-later-note" role="status">
                    <Clock size={15} aria-hidden="true" />
                    <span>
                      Add your pickup location 24 hours before your activity (ideally sooner) so each
                      operator can accommodate you. You can add it from your booking after payment.
                    </span>
                  </p>
                )}
              </section>
            )}

            {/* Contact */}
            <section className="dc-block" aria-labelledby="dc-contact-title">
              <h2 className="dc-block-title" id="dc-contact-title">
                <span>{pickupTours.length > 0 ? '3' : '2'}</span> Lead traveler details
              </h2>
              <p className="dc-block-sub">
                We’ll send all booking confirmations to this contact. Your phone number is shared
                with the operator for pickup coordination.
              </p>
              <div className="dc-contact-grid">
                <label className="dc-field">
                  <span className="dc-field-label">Full name</span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Your full name"
                    autoComplete="name"
                    required
                  />
                </label>
                <label className="dc-field">
                  <span className="dc-field-label">Email address</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </label>
                <div className="dc-field dc-phone-field">
                  <span className="dc-field-label">Phone (WhatsApp)</span>
                  <PhoneNumberField
                    size="compact"
                    countryCode={phoneCode}
                    phone={phone}
                    onChange={({ countryCode, phone: nextPhone }) => {
                      setPhoneCode(countryCode)
                      setPhone(nextPhone)
                    }}
                    placeholder="24 123 4567"
                    autoComplete="tel-national"
                    ariaLabel="Phone (WhatsApp)"
                  />
                </div>
              </div>
            </section>

            {/* Payment method */}
            <section className="dc-block" aria-labelledby="dc-payment-title">
              <h2 className="dc-block-title" id="dc-payment-title">
                <span>{pickupTours.length > 0 ? '4' : '3'}</span> Payment method
              </h2>
              <p className="dc-block-sub">
                Choose how you’d like to pay for your December combo. Stripe and PayPal are handled
                as separate secure payment methods.
              </p>
              <div className="dc-payment-options" role="radiogroup" aria-label="Payment method">
                <label className={`dc-payment-option${paymentMethod === 'card' ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="dc-payment-method"
                    className="pickup-radio shrink-0"
                    checked={paymentMethod === 'card'}
                    onChange={() => {
                      setPaymentMethodChoice('card')
                      setSubmitError(null)
                    }}
                    disabled={confirmCombo.isPending}
                  />
                  <CreditCard
                    className={`dc-payment-option-icon${paymentMethod === 'card' ? ' is-active' : ''}`}
                    size={24}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <span className="dc-payment-option-copy">
                    <strong>Credit or Debit Card</strong>
                    <span>Powered by Stripe</span>
                  </span>
                  <span className="dc-payment-card-brands" aria-hidden="true">
                    <img src={visaLogo} alt="Visa" />
                    <img src={mastercardLogo} alt="Mastercard" />
                    <img src={amexLogo} alt="American Express" />
                    <img src={discoverLogo} alt="Discover" />
                  </span>
                </label>
                {paypalAvailable && (
                  <label className={`dc-payment-option${paymentMethod === 'paypal' ? ' is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="dc-payment-method"
                      className="pickup-radio shrink-0"
                      checked={paymentMethod === 'paypal'}
                      onChange={() => {
                        setPaymentMethodChoice('paypal')
                        setSubmitError(null)
                      }}
                      disabled={confirmCombo.isPending}
                    />
                    <img src={paypalMark} alt="" aria-hidden="true" className="dc-payment-paypal-mark" />
                    <span className="dc-payment-option-copy">
                      <strong>PayPal</strong>
                      <span>Pay securely with your PayPal account</span>
                    </span>
                    <img src={paypalWordmark} alt="PayPal" className="dc-payment-paypal-wordmark" />
                  </label>
                )}
              </div>
            </section>
          </div>

          {/* Summary */}
          <aside className="dc-summary" aria-live="polite">
            <div className="dc-summary-head">
              <p className="dc-summary-kicker">{tierName}</p>
              <h2 className="dc-summary-title">Your combo</h2>
            </div>

            <ul className="dc-summary-tours">
              {tours.map((tour) => {
                const item = quoteData?.items.find((entry) => entry.tourId === tour.id)
                const isExtra = classification.tier?.key === 'SPECIAL' && tour.id === classification.extraTourId
                const guestState = travelersByTour[tour.id]
                return (
                  <li key={tour.id} className="dc-summary-tour">
                    <span className="dc-summary-tour-name">
                      {tour.title}
                      {isExtra ? <em> · 4th tour</em> : null}
                    </span>
                    <span className="dc-summary-tour-meta">
                      {[
                        dates[tour.id] ? formatDateLabel(dates[tour.id]) : 'Date not chosen',
                        guestState ? formatGuestCount(guestState.totalTravelers) : '',
                      ].filter(Boolean).join(' · ')}
                    </span>
                    {item && (
                      <span className="dc-summary-tour-price">
                        {item.pricing.comboDiscount > 0 && (
                          <span className="dc-summary-tag">−{formatUsd(item.pricing.comboDiscount)}</span>
                        )}
                        {formatUsd(item.pricing.total)}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>

            <div className="dc-summary-lines">
              {!allDatesChosen && (
                <p className="dc-summary-hint">Choose a date for each tour to see your live price.</p>
              )}
              {allDatesChosen && !datesWithinCampaign && (
                <p className="dc-summary-hint">
                  Dates must be within the December Deals window: {campaignBounds.minLabel} –{' '}
                  {campaignBounds.maxLabel}.
                </p>
              )}
              {allDatesChosen && datesWithinCampaign && !datesDistinct && (
                <p className="dc-summary-hint">Choose a different date for each tour to see your live price.</p>
              )}
              {datesValid && !travelersOk && (
                <p className="dc-summary-hint">Fix the guest selection for each tour to continue.</p>
              )}
              {quoteLoading && quoteEnabled && (
                <p className="dc-summary-hint dc-summary-loading">
                  <Loader2 size={14} className="dc-spin" aria-hidden="true" /> Updating live price…
                </p>
              )}
              {quoteEnabled && !pickupReady && (
                <p className="dc-summary-hint">
                  Choose another pickup address or select “Choose later” to continue.
                </p>
              )}
              {quoteError && (
                <p className="dc-inline-warning" role="alert">
                  <AlertCircle size={15} aria-hidden="true" /> {quoteError}
                </p>
              )}
              {quoteData && (
                <>
                  <div className="dc-summary-line">
                    <span>Subtotal before offers</span>
                    <span>{formatUsd(quoteData.totals.subtotal)}</span>
                  </div>
                  {quoteData.totals.saleDiscount > 0 && (
                    <div className="dc-summary-line dc-summary-line-save">
                      <span>December Sale savings</span>
                      <span>−{formatUsd(quoteData.totals.saleDiscount)}</span>
                    </div>
                  )}
                  {quoteData.totals.comboDiscount > 0 && (
                    <div className="dc-summary-line dc-summary-line-save">
                      <span>{quoteData.tier.name} discount</span>
                      <span>−{formatUsd(quoteData.totals.comboDiscount)}</span>
                    </div>
                  )}
                  <div className="dc-summary-total">
                    <span>Total due today</span>
                    <strong>{formatUsd(quoteData.totals.total)}</strong>
                  </div>
                </>
              )}
            </div>

            {classification.tier?.key === 'SUPER_SALE' && (
              <p className="dc-summary-unlock">
                <Sparkles size={14} aria-hidden="true" />
                After payment, unlock a one-time 3% reward on your next other tour operated by
                Expedition-Go Tours using the same signed-in email. Valid until 10 January 2027.
              </p>
            )}

            {submitError && (
              <p className="dc-submit-error" role="alert">
                <AlertCircle size={15} aria-hidden="true" /> {submitError}
              </p>
            )}

            <button
              type="button"
              className="dc-btn dc-btn-primary dc-pay-btn"
              disabled={!canPay}
              onClick={handleContinue}
              aria-busy={confirmCombo.isPending}
            >
              {confirmCombo.isPending ? (
                <>
                  <Loader2 size={17} className="dc-spin" aria-hidden="true" />{' '}
                  {paymentMethod === 'paypal' ? 'Redirecting to PayPal…' : 'Preparing secure payment…'}
                </>
              ) : (
                <>
                  {paymentMethod === 'paypal' ? 'Continue with PayPal' : 'Continue to payment'}
                  {quoteData ? ` · ${formatUsd(quoteData.totals.total)}` : ''}
                </>
              )}
            </button>

            <p className="dc-summary-note">
              <ShieldCheck size={14} aria-hidden="true" />{' '}
              {paymentMethod === 'paypal'
                ? 'You’ll pay once securely with PayPal.'
                : 'You’ll pay once on the next step with Stripe.'}{' '}
              Each tour gets its own booking reference. Offer ends{' '}
              {new Date(config.campaign.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.
            </p>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  )
}

/* ────────────────────────────────────────────────────────────── */
/* PayPal cancel return: release the group and restore the builder */
/* ────────────────────────────────────────────────────────────── */

function ComboPaypalCancelled({ groupId, tours }: { groupId: string; tours: string | null }) {
  const navigate = useNavigate()
  const release = useReleaseComboGroup()
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    void release
      .mutateAsync(groupId)
      .catch(() => {})
      .finally(() => {
        toast.info('PayPal payment cancelled — nothing was charged.')
        const target = tours
          ? `/december-deals/checkout?tours=${encodeURIComponent(tours)}`
          : '/december-deals'
        navigate(target, { replace: true })
      })
    // Only fire once for this cancel return.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, tours])

  return (
    <div className="dc-page dc-loading-page" role="status" aria-live="polite">
      <SEO title="December Deals checkout" robots="noindex, nofollow" />
      <Loader2 size={26} className="dc-spin" aria-hidden="true" />
      <p>Cancelling PayPal payment…</p>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────── */
/* Payment step (group exists, awaiting card/PayPal + settle)      */
/* ────────────────────────────────────────────────────────────── */

function ComboPaymentStep({ groupId }: { groupId: string }) {
  const navigate = useNavigate()
  const { data: group, isLoading, isError, error } = useComboGroup(groupId, { poll: true })
  const release = useReleaseComboGroup()
  const { mutateAsync: createComboPaymentIntent } = useCreateComboPaymentIntent()
  const holdExpired = useHoldExpired(group?.expiresAt)
  const holdTimer = useHoldCountdown(group?.status === 'HOLDING' ? group?.expiresAt : null)

  const [elementsState, setElementsState] = useState({ ready: false, complete: false })
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const handleRef = useRef<CheckoutElementsHandle | null>(null)

  const status = group?.status
  useEffect(() => {
    if (status === 'PAID') {
      navigate(`/december-deals/confirmation?group=${encodeURIComponent(groupId)}`, { replace: true })
    }
  }, [status, groupId, navigate])

  const isPaypalGroup = group?.paymentProvider === 'PAYPAL' || group?.payment?.provider === 'paypal'
  const paypalOrderId = group?.payment?.paypalOrderId || null
  const approval = useComboPaypalApproval(isPaypalGroup && group?.status === 'HOLDING' ? groupId : null)
  const captureComboPaypal = useCaptureComboPaypal()
  const paypalCapturedRef = useRef(false)
  const paypalOrderStatus = approval.data?.orderStatus ?? null
  const paypalShouldCapture = Boolean(
    isPaypalGroup &&
      group?.status === 'HOLDING' &&
      paypalOrderId &&
      (paypalOrderStatus === 'APPROVED' || paypalOrderStatus === 'COMPLETED'),
  )

  useEffect(() => {
    if (!paypalShouldCapture || !paypalOrderId || paypalCapturedRef.current) return
    paypalCapturedRef.current = true
    captureComboPaypal.mutate({ orderId: paypalOrderId, groupId })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paypalShouldCapture, paypalOrderId, groupId])

  const returnUrl = useMemo(
    () => `${window.location.origin}/december-deals/confirmation?group=${encodeURIComponent(groupId)}`,
    [groupId],
  )
  const requestPaymentClientSecret = useCallback(async () => {
    const result = await createComboPaymentIntent(groupId)
    if (!result.clientSecret) {
      throw new Error('Payment could not be started. Please try again.')
    }
    return result.clientSecret
  }, [createComboPaymentIntent, groupId])

  const handleElementsReady = useCallback((handle: CheckoutElementsHandle) => {
    handleRef.current = handle
  }, [])
  const handleElementsState = useCallback((state: { ready: boolean; complete: boolean }) => {
    setElementsState(state)
  }, [])
  const handleElementsError = useCallback((message: string) => {
    setPaymentError(message)
  }, [])

  const handlePay = useCallback(async () => {
    if (!handleRef.current || processing || holdExpired || !group || group.status !== 'HOLDING') return
    setProcessing(true)
    setPaymentError(null)
    const result = await handleRef.current.confirm()
    if (result.error) {
      setPaymentError(result.error.message || 'Payment could not be completed. Please try again.')
      setProcessing(false)
      return
    }
    navigate(`/december-deals/confirmation?group=${encodeURIComponent(groupId)}`)
  }, [processing, holdExpired, group, groupId, navigate])

  const handleCancel = useCallback(async () => {
    if (group?.status === 'HOLDING') {
      const result = await release.mutateAsync(groupId).catch(() => null)
      const releaseStatus = result && typeof result === 'object' && 'status' in result
        ? String((result as { status?: unknown }).status || '')
        : ''
      if (releaseStatus === 'PAID' || releaseStatus === 'REFUNDED') {
        navigate(`/december-deals/confirmation?group=${encodeURIComponent(groupId)}`, { replace: true })
        return
      }
    }
    navigate('/december-deals')
  }, [group?.status, groupId, release, navigate])

  if (isLoading && !group) {
    return (
      <div className="dc-page dc-loading-page" role="status" aria-live="polite">
        <SEO title="December Deals secure payment" robots="noindex, nofollow" />
        <Loader2 size={26} className="dc-spin" aria-hidden="true" />
        <p>Preparing your secure payment…</p>
      </div>
    )
  }

  if (isError || !group) {
    return (
      <CheckoutMessage
        title="We couldn’t open that checkout"
        body={error instanceof Error ? error.message : 'This checkout session may have expired. Please build your combo again.'}
        backTo="/december-deals"
        backLabel="Back to December Deals"
      />
    )
  }

  if (group.status === 'EXPIRED' || holdExpired) {
    return (
      <CheckoutMessage
        title="Your hold has expired"
        body="The seats we were holding for your combo have been released. No payment was taken — please build your combo again to continue."
        backTo="/december-deals"
        backLabel="Build your combo again"
      />
    )
  }

  if (group.status === 'REFUNDED') {
    return (
      <CheckoutMessage
        title="We couldn’t complete your combo"
        body="One of the tours in your combo became unavailable, so your payment has been refunded in full. Please choose again or contact support."
        backTo="/december-deals"
        backLabel="Back to December Deals"
      />
    )
  }

  const total = group.pricing.total
  const tierName = group.tier === 'SUPER_SALE' ? 'TravioGhana Super Sale' : group.tier === 'SPECIAL' ? 'TravioGhana Special' : 'Combo Deal'
  const payDisabled = !elementsState.ready || !elementsState.complete || processing || holdExpired
  const paypalBusy = Boolean(
    isPaypalGroup &&
      group.status === 'HOLDING' &&
      (approval.isLoading ||
        captureComboPaypal.isPending ||
        paypalShouldCapture ||
        captureComboPaypal.data?.status === 'PROCESSING'),
  )
  const paypalApprovalError = approval.error instanceof Error
    ? approval.error.message
    : approval.error
      ? 'Could not reach PayPal. Please try again.'
      : null
  const paypalCaptureError = captureComboPaypal.error instanceof Error
    ? captureComboPaypal.error.message
    : captureComboPaypal.error
      ? 'Could not confirm the PayPal payment. Please try again.'
      : null

  return (
    <div className="dc-page dc-payment-page">
      <SEO title="December Deals secure payment" robots="noindex, nofollow" />
      <header className="dc-topbar">
        <div className="dc-topbar-inner">
          <button
            type="button"
            className="dc-back-link"
            onClick={handleCancel}
            aria-label="Cancel payment and go back to December Deals"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back</span>
          </button>
          <span className="dc-topbar-title">Secure payment</span>
          <span className="dc-topbar-step">
            <ShieldCheck size={15} aria-hidden="true" /> {isPaypalGroup ? 'PayPal secured' : 'Stripe secured'}
          </span>
        </div>
      </header>

      <main className="dc-pay-shell">
        <div className="dc-pay-card">
          <div className="dc-pay-head">
            <p className="dc-eyebrow">{tierName}</p>
            <h1 className="dc-title">Complete your booking</h1>
            <p className="dc-lead">
              {isPaypalGroup
                ? `Your tours are held for you. Complete your payment with PayPal to confirm all ${group.items.length} experiences with one payment.`
                : `Your tours are held for you. Enter your card details to confirm all ${group.items.length} experiences with one payment.`}
            </p>
          </div>

          <div className="dc-pay-grid">
            <div className="dc-pay-summary">
              <h2 className="dc-block-title">Order summary</h2>
              <ul className="dc-pay-items">
                {group.items.map((item) => {
                  const guestCount = guestCountFromTravelers(item.travelers)
                  return (
                    <li key={item.tourId} className="dc-pay-item">
                      <div className="dc-pay-item-thumb">
                        {item.coverPhoto ? (
                          <OptimizedImage
                            src={item.coverPhoto}
                            alt=""
                            width={64}
                            height={56}
                            widths={[64, 128]}
                            crop="limit"
                            sizes="64px"
                            loading="lazy"
                            className="dc-pay-item-img"
                          />
                        ) : (
                          <span className="dc-pay-item-thumb-fallback" aria-hidden="true">
                            <MapPin size={18} />
                          </span>
                        )}
                      </div>
                      <div className="dc-pay-item-main">
                        <span className="dc-pay-item-title">{item.title}</span>
                        <span className="dc-pay-item-meta">
                          {formatDateLabel(String(item.travelDate).slice(0, 10))}
                          {guestCount > 0 ? ` · ${formatGuestCount(guestCount)}` : ''}
                          {item.pricing.comboDiscount > 0 ? ` · −${formatUsd(item.pricing.comboDiscount)} combo saving` : ''}
                        </span>
                      </div>
                      <span className="dc-pay-item-price">
                        {item.pricing.total != null ? formatUsd(item.pricing.total) : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
              <div className="dc-summary-total dc-pay-total">
                <span>Total due today</span>
                <strong>{formatUsd(total)}</strong>
              </div>
              {group.leadTraveler?.email && (
                <p className="dc-pay-contact">
                  Confirmation will be sent to <strong>{group.leadTraveler.email}</strong>
                </p>
              )}
            </div>

            <div className="dc-pay-form">
              <div className="dc-pay-hold">
                <Clock size={15} aria-hidden="true" />
                <span>
                  Your seats are held for{' '}
                  <strong>{holdTimer.minutes}:{String(holdTimer.seconds).padStart(2, '0')}</strong>
                </span>
              </div>

              {isPaypalGroup ? (
                <div className="dc-paypal-panel">
                  <span className="dc-field-label">Pay with PayPal</span>
                  {paypalBusy ? (
                    <p className="dc-inline-warning">
                      <Loader2 size={14} className="dc-spin" aria-hidden="true" />{' '}
                      {paypalShouldCapture || captureComboPaypal.data?.status === 'PROCESSING'
                        ? 'Confirming your PayPal payment…'
                        : 'Preparing PayPal payment…'}
                    </p>
                  ) : paypalCaptureError ? (
                    <div className="dc-submit-error" role="alert">
                      <span>
                        <AlertCircle size={15} aria-hidden="true" /> {paypalCaptureError}
                      </span>
                      <button
                        type="button"
                        className="dc-back-link"
                        onClick={() => {
                          paypalCapturedRef.current = false
                          captureComboPaypal.reset()
                          approval.refetch()
                        }}
                      >
                        Try again
                      </button>
                    </div>
                  ) : paypalApprovalError ? (
                    <div className="dc-submit-error" role="alert">
                      <span>
                        <AlertCircle size={15} aria-hidden="true" /> {paypalApprovalError}
                      </span>
                      <button
                        type="button"
                        className="dc-back-link"
                        onClick={() => approval.refetch()}
                      >
                        Try again
                      </button>
                    </div>
                  ) : approval.data?.approvalUrl ? (
                    <>
                      <p className="dc-paypal-copy">
                        Your PayPal order is ready. Continue to PayPal to approve the{' '}
                        {formatUsd(total)} payment.
                      </p>
                      <a href={approval.data.approvalUrl} className="dc-btn dc-btn-primary dc-pay-btn">
                        Continue to PayPal
                      </a>
                    </>
                  ) : (
                    <p className="dc-inline-warning">
                      <Loader2 size={14} className="dc-spin" aria-hidden="true" /> Preparing PayPal
                      payment…
                    </p>
                  )}
                  <p className="dc-summary-note">
                    <ShieldCheck size={14} aria-hidden="true" /> Payments are processed securely by
                    PayPal. By paying you agree to each tour’s cancellation policy and our terms.
                  </p>
                </div>
              ) : (
                <>
                  <div className="dc-element-wrap">
                    <span className="dc-field-label">Card / payment method</span>
                    <CheckoutElements
                      amount={Math.round(total * 100)}
                      currency={String(group.currency || 'USD').toLowerCase()}
                      setupFutureUsage={group.savePaymentMethod ? 'off_session' : undefined}
                      createClientSecret={requestPaymentClientSecret}
                      returnUrl={returnUrl}
                      email={group.leadTraveler?.email || undefined}
                      onReady={handleElementsReady}
                      onStateChange={handleElementsState}
                      onError={handleElementsError}
                    />
                  </div>

                  {paymentError && (
                    <p className="dc-submit-error" role="alert">
                      <AlertCircle size={15} aria-hidden="true" /> {paymentError}
                    </p>
                  )}

                  <button
                    type="button"
                    className="dc-btn dc-btn-primary dc-pay-btn"
                    disabled={payDisabled}
                    onClick={handlePay}
                    aria-busy={processing}
                  >
                    {processing ? (
                      <>
                        <Loader2 size={17} className="dc-spin" aria-hidden="true" /> Processing…
                      </>
                    ) : (
                      <>Pay {formatUsd(total)}</>
                    )}
                  </button>
                  <p className="dc-summary-note">
                    <ShieldCheck size={14} aria-hidden="true" /> Payments are processed securely by
                    Stripe. By paying you agree to each tour’s cancellation policy and our terms.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
