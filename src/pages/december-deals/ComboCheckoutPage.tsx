import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import Footer from '../../components/Footer'
import SEO from '../../components/SEO'
import CheckoutElements, { type CheckoutElementsHandle } from '../../components/booking/CheckoutElements'
import LocationPicker from '../../components/booking/LocationPicker'
import { CalendarPicker } from '../../components/ui/apple-calendar-picker'
import ComboCheckoutSkeleton from './ComboCheckoutSkeleton'
import { useAuthUser } from '../../hooks/useAuthUser'
import { useExpeditionTour, type TourDetailData } from '../../hooks/useExpeditionTours'
import { useTourAvailability } from '../../hooks/useExpeditionBookings'
import { useTravelerSelection } from '../../hooks/useTravelerSelection'
import {
  useComboGroup,
  useComboQuote,
  useConfirmCombo,
  useDecemberDealsConfig,
  useReleaseComboGroup,
  type ComboCalculateResult,
  type ComboCheckoutItemInput,
} from '../../hooks/useDecemberDeals'
import {
  HERO_TOUR_LABELS,
  classifyComboSelection,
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
import type { DayAvailability } from '../../lib/tourAvailability'
import type { TourOption } from '../../lib/tourTypes'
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
/* Route entry + state gates                                       */
/* ────────────────────────────────────────────────────────────── */

export default function ComboCheckoutPage() {
  const [searchParams] = useSearchParams()
  const groupIdParam = searchParams.get('group')
  const { config } = useDecemberDealsConfig()
  const live = isCampaignLive(config)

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
/* Checkout form: per-tour dates, shared travelers, pickup, pay   */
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
  const confirmCombo = useConfirmCombo()

  const baseTour = tours[0]
  const traveler = useTravelerSelection(baseTour)
  const {
    travelerOptions,
    increment,
    decrement,
    canIncrementCount,
    canDecrementCount,
    travelersPayload,
    totalTravelers,
    mixIssues,
  } = traveler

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
  const pickupDeferred = pickupTours.length > 0 && pickupChoice === 'later'
  const pickupReady =
    pickupTours.length === 0 ||
    pickupDeferred ||
    (pickupAddress.trim().length >= 3 && pickupCoords != null && excludedTours.length === 0)

  const selectableOptions = (tour: TourDetailData): TourOption[] =>
    (Array.isArray(tour.options) ? tour.options : []).filter((option) => !option.isPrivate)

  const optionIdFor = (tour: TourDetailData): string | undefined => {
    const options = selectableOptions(tour)
    if (options.length === 0) return undefined
    const stored = optionIds[tour.id]
    if (stored && options.some((option) => option.id === stored)) return stored
    if (tour.defaultOptionId && options.some((option) => option.id === tour.defaultOptionId)) return tour.defaultOptionId
    return options[0]?.id
  }

  const allDatesChosen = tours.every((tour) => Boolean(dates[tour.id]))
  const datesWithinCampaign = tours.every((tour) => {
    const dateISO = dates[tour.id]
    return Boolean(dateISO) && dateISO >= campaignBounds.minKey && dateISO <= campaignBounds.maxKey
  })
  const travelersOk = totalTravelers >= 1 && mixIssues.length === 0

  const quoteItems = useMemo<ComboCheckoutItemInput[]>(
    () =>
      tours.map((tour) => ({
        tourId: tour.id,
        travelDate: dates[tour.id] || '',
        optionId: optionIdFor(tour) || undefined,
        travelers: travelersPayload,
      })),
    // optionIds/travelersPayload changes should rekey the quote
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tours, dates, optionIds, travelersPayload],
  )

  const quoteEnabled = allDatesChosen && datesWithinCampaign && travelersOk
  const quote = useComboQuote(quoteItems, quoteEnabled)
  const quoteData: ComboCalculateResult | undefined = quote.data
  const quoteLoading = quote.isFetching
  const quoteError = quote.error instanceof Error ? quote.error.message : quote.error ? 'Could not price this combo. Please try again.' : null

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
    if (!canPay || !quoteData || !phoneE164 || confirmCombo.isPending) return
    setSubmitError(null)
    const travelersWithDetails = {
      ...travelersPayload,
      phoneNumber: phoneE164,
      ...(!pickupDeferred && pickupAddress.trim() ? { location: pickupAddress.trim() } : {}),
      details: [{ name: fullName.trim(), ageGroup: 'adult' }],
    }
    try {
      const result = await confirmCombo.mutateAsync({
        items: tours.map((tour) => ({
          tourId: tour.id,
          travelDate: dates[tour.id],
          optionId: optionIdFor(tour),
          travelers: travelersWithDetails,
        })),
        ...(pickupPayload ? { pickup: pickupPayload } : {}),
        leadTraveler: {
          name: fullName.trim(),
          email: email.trim(),
          phone: phoneE164,
        },
        specialRequests: '',
      })
      if (result.payment?.guestToken) setGuestToken(result.payment.guestToken)
      if (result.payment?.groupId) {
        navigate(`/december-deals/checkout?group=${encodeURIComponent(result.payment.groupId)}`, { replace: true })
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not start payment. Please try again.')
    }
  }

  const tierName = classification.tier?.name || 'Combo Deal'

  return (
    <div className="dc-page">
      <SEO title="December Deals checkout" robots="noindex, nofollow" />
      <header className="dc-topbar">
        <Link to="/december-deals" className="dc-back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          December Deals
        </Link>
        <span className="dc-topbar-title">{tierName}</span>
        <span className="dc-topbar-step">
          <ShieldCheck size={15} aria-hidden="true" /> Secure checkout
        </span>
      </header>

      <main className="dc-shell">
        <div className="dc-head">
          <p className="dc-eyebrow">Massive December Deals</p>
          <h1 className="dc-title">Plan your December combo</h1>
          <p className="dc-lead">
            Pick a date for each tour, confirm your travelers and pickup (now or later), then pay
            once for the whole combo. Combo savings are applied on top of each tour’s existing
            December Sale price.
          </p>
        </div>

        <div className="dc-layout">
          <div className="dc-main">
            {/* Tours + dates */}
            <section className="dc-block" aria-labelledby="dc-dates-title">
              <h2 className="dc-block-title" id="dc-dates-title">
                <span>1</span> Pick your dates
              </h2>
              <p className="dc-block-sub">
                Each experience can be on a different day. Choose a date for every tour in your{' '}
                {tierName}. Travel dates must fall between {campaignBounds.minLabel} and{' '}
                {campaignBounds.maxLabel}.
              </p>
              <div className="dc-tour-list">
                {tours.map((tour, index) => {
                  const options = selectableOptions(tour)
                  const isExtra = classification.tier?.key === 'SPECIAL' && tour.id === classification.extraTourId
                  const img = tour.images?.[0] || tour.coverPhoto || ''
                  const chosenOption = optionIdFor(tour)
                  return (
                    <article className="dc-tour-card" key={tour.id}>
                      <div className="dc-tour-head">
                        <div className="dc-tour-thumb">
                          {img ? (
                            <OptimizedImage
                              src={img}
                              alt=""
                              width={72}
                              height={72}
                              widths={[72, 144]}
                              fit="crop"
                              gravity="auto"
                              sizes="72px"
                              loading="lazy"
                            />
                          ) : null}
                        </div>
                        <div className="dc-tour-info">
                          <p className="dc-tour-kicker">
                            {isExtra
                              ? `Fourth tour · ${classification.tier?.discountPct}% off`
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
                            value={dates[tour.id]}
                            onChange={(dateISO) => {
                              setDates((prev) => ({ ...prev, [tour.id]: dateISO }))
                              setSubmitError(null)
                            }}
                            disabled={confirmCombo.isPending}
                            bounds={campaignBounds}
                          />
                        </div>
                        {options.length > 1 && (
                          <label className="dc-field dc-field-select">
                            <span className="dc-field-label">Option</span>
                            <select
                              value={chosenOption || ''}
                              onChange={(event) => setOptionIds((prev) => ({ ...prev, [tour.id]: event.target.value }))}
                              disabled={confirmCombo.isPending}
                            >
                              {options.map((option) => (
                                <option key={option.id} value={option.id}>{option.title}</option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>
                      {classification.tier?.key === 'SPECIAL' && isExtra && (
                        <p className="dc-tour-note">
                          Your TravioGhana Special discount of {classification.tier.discountPct}% applies to this tour only.
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>

            {/* Travelers */}
            <section className="dc-block" aria-labelledby="dc-travelers-title">
              <h2 className="dc-block-title" id="dc-travelers-title">
                <span>2</span> Travelers
              </h2>
              <p className="dc-block-sub">
                The same group travels on every tour in the combo. Prices update automatically for
                your chosen dates and traveler mix.
              </p>
              <div className="dc-travelers">
                {travelerOptions.map((option) => (
                  <div className="dc-traveler-row" key={option.key}>
                    <div>
                      <p className="dc-traveler-label">{option.label}</p>
                      <p className="dc-traveler-age">
                        {[option.age, option.price].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="dc-stepper">
                      <button
                        type="button"
                        onClick={() => decrement(option.key)}
                        disabled={!canDecrementCount(option.key) || confirmCombo.isPending}
                        aria-label={`Remove ${option.label}`}
                      >
                        <Minus size={15} />
                      </button>
                      <span aria-live="polite">{option.count}</span>
                      <button
                        type="button"
                        onClick={() => increment(option.key)}
                        disabled={!canIncrementCount(option.key) || confirmCombo.isPending}
                        aria-label={`Add ${option.label}`}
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
            </section>

            {/* Shared pickup */}
            {pickupTours.length > 0 && (
              <section className="dc-block dc-pickup-block" aria-labelledby="dc-pickup-title">
                <h2 className="dc-block-title" id="dc-pickup-title">
                  <span>3</span> Pickup location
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
                          valid={pickupReady && outsideTours.length === 0}
                          outOfZone={outsideTours.length > 0}
                          error={
                            excludedTours.length > 0
                              ? 'This address is in an excluded pickup area for one of your tours. Please choose another pickup location.'
                              : pickupAddress.trim().length >= 3 && !pickupCoords
                                ? 'Choose an address from the suggestions so we can check it against each tour’s pickup area.'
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
                              : 'Choose a pickup address to confirm'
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
                <span>{pickupTours.length > 0 ? '4' : '3'}</span> Lead traveler details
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
                return (
                  <li key={tour.id} className="dc-summary-tour">
                    <span className="dc-summary-tour-name">
                      {tour.title}
                      {isExtra ? <em> · 4th tour</em> : null}
                    </span>
                    <span className="dc-summary-tour-meta">
                      {dates[tour.id] ? formatDateLabel(dates[tour.id]) : 'Date not chosen'}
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
              {allDatesChosen && datesWithinCampaign && !travelersOk && (
                <p className="dc-summary-hint">Fix the traveler selection to continue.</p>
              )}
              {quoteLoading && allDatesChosen && datesWithinCampaign && travelersOk && (
                <p className="dc-summary-hint dc-summary-loading">
                  <Loader2 size={14} className="dc-spin" aria-hidden="true" /> Updating live price…
                </p>
              )}
              {allDatesChosen && datesWithinCampaign && travelersOk && !pickupReady && (
                <p className="dc-summary-hint">
                  Choose a pickup address or select “Choose later” to continue.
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
                After payment, unlock a one-time 3% reward on your next other tour using the same
                signed-in email. Valid until 10 January 2027.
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
                  <Loader2 size={17} className="dc-spin" aria-hidden="true" /> Preparing secure payment…
                </>
              ) : (
                <>
                  Continue to payment
                  {quoteData ? ` · ${formatUsd(quoteData.totals.total)}` : ''}
                </>
              )}
            </button>

            <p className="dc-summary-note">
              <ShieldCheck size={14} aria-hidden="true" /> You’ll pay once on the next step with
              Stripe. Each tour gets its own booking reference. Offer ends{' '}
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
/* Payment step (group exists, awaiting card + webhook settle)    */
/* ────────────────────────────────────────────────────────────── */

function ComboPaymentStep({ groupId }: { groupId: string }) {
  const navigate = useNavigate()
  const { data: group, isLoading, isError, error } = useComboGroup(groupId, { poll: true })
  const release = useReleaseComboGroup()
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

  const clientSecret = group?.payment?.clientSecret || null
  const returnUrl = useMemo(
    () => `${window.location.origin}/december-deals/confirmation?group=${encodeURIComponent(groupId)}`,
    [groupId],
  )

  const handleElementsReady = useCallback((handle: CheckoutElementsHandle) => {
    handleRef.current = handle
  }, [])
  const handleElementsState = useCallback((state: { ready: boolean; complete: boolean }) => {
    setElementsState(state)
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

  const handleCancel = useCallback(() => {
    if (group?.status === 'HOLDING') release.mutate(groupId)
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
  const payDisabled = !clientSecret || !elementsState.ready || !elementsState.complete || processing || holdExpired

  return (
    <div className="dc-page dc-payment-page">
      <SEO title="December Deals secure payment" robots="noindex, nofollow" />
      <header className="dc-topbar">
        <button type="button" className="dc-back-link" onClick={handleCancel}>
          <ArrowLeft size={16} aria-hidden="true" /> Cancel and go back
        </button>
        <span className="dc-topbar-title">Secure payment</span>
        <span className="dc-topbar-step">
          <ShieldCheck size={15} aria-hidden="true" /> Stripe secured
        </span>
      </header>

      <main className="dc-pay-shell">
        <div className="dc-pay-card">
          <div className="dc-pay-head">
            <p className="dc-eyebrow">{tierName}</p>
            <h1 className="dc-title">Complete your booking</h1>
            <p className="dc-lead">
              Your tours are held for you. Enter your card details to confirm all{' '}
              {group.items.length} experiences with one payment.
            </p>
          </div>

          <div className="dc-pay-grid">
            <div className="dc-pay-summary">
              <h2 className="dc-block-title">Order summary</h2>
              <ul className="dc-pay-items">
                {group.items.map((item) => (
                  <li key={item.tourId} className="dc-pay-item">
                    <div className="dc-pay-item-main">
                      <span className="dc-pay-item-title">{item.title}</span>
                      <span className="dc-pay-item-meta">
                        {formatDateLabel(String(item.travelDate).slice(0, 10))}
                        {item.pricing.comboDiscount > 0 ? ` · −${formatUsd(item.pricing.comboDiscount)} combo saving` : ''}
                      </span>
                    </div>
                    <span className="dc-pay-item-price">
                      {item.pricing.total != null ? formatUsd(item.pricing.total) : ''}
                    </span>
                  </li>
                ))}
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

              <div className="dc-element-wrap">
                <span className="dc-field-label">Card / payment method</span>
                {clientSecret ? (
                  <CheckoutElements
                    clientSecret={clientSecret}
                    returnUrl={returnUrl}
                    email={group.leadTraveler?.email || undefined}
                    onReady={handleElementsReady}
                    onStateChange={handleElementsState}
                  />
                ) : (
                  <p className="dc-inline-warning">
                    <Loader2 size={14} className="dc-spin" aria-hidden="true" /> Preparing secure payment…
                  </p>
                )}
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
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
