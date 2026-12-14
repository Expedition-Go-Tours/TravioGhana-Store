import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { ArrowLeft, Check, ExternalLink, Images, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { DateRange } from 'react-day-picker'
import { toast } from 'sonner'
import { useStayAvailability } from '../hooks/useStayAvailability'
import { useStayAvailabilityCalendar } from '../hooks/useStayAvailabilityCalendar'
import SEO, { buildBreadcrumbSchema } from '../components/SEO'
import Footer from '../components/Footer'
import FormattedPrice from '../components/FormattedPrice'
import OptimizedImage from '../components/shared/OptimizedImage'
import GalleryDialog from './tour-detail/GalleryDialog'
import StickyNavHeader from './tour-detail/StickyNavHeader'
import TourImageGallery from './tour-detail/TourImageGallery'
import TourDetailTabs from './tour-detail/TourDetailTabs'
import StayHeader from './StayHeader'
import StayFacilities from '../components/StayFacilities'
import StayDateRangePicker from '../components/StayDateRangePicker'
import StayGuestPicker, {
  DEFAULT_GUEST_SELECTION,
  guestSummaryLabel,
  type GuestSelection,
} from '../components/StayGuestPicker'
import StayHighlights from './stay-detail/StayHighlights'
import StayAbout from './stay-detail/StayAbout'
import StayAvailability from './stay-detail/StayAvailability'
import StayFacilitiesSection from './stay-detail/StayFacilitiesSection'
import StayHouseRules from './stay-detail/StayHouseRules'
import StayReviewsSection from './stay-detail/StayReviewsSection'
import StayLocation from './stay-detail/StayLocation'
import StayFaqSection from './stay-detail/StayFaqSection'
import { useStay } from '../hooks/useStays'
import { useStayBooking } from '../hooks/useStayBooking'
import { useStayBookingGallery } from '../hooks/useStayBookingGallery'
import { useSavedStays } from '../hooks/useSavedStays'
import { useBackNavigation } from '../hooks/useBackNavigation'
import useDebouncedValue from '../hooks/useDebouncedValue'
import useMediaQuery from '../hooks/useMediaQuery'
import { addViewedStay } from '../hooks/useViewedStays'
import { STAY_REVIEWS, stayPriceUsd, type Stay } from '../data/stays'
import { formatStayDate, todayIsoDate } from '../lib/staysScope'
import { prefersReducedMotion } from '../lib/perfProfile'
import type { CalendarAvailabilityWindow } from '../lib/stayCalendar'
import {
  getStayCategoryScores,
  getStayCoordinates,
  getStayFaqs,
  getStayFacilityGroups,
  getStayHighlights,
  getStayHouseRules,
  getStayNearby,
} from '../lib/stayDetail'
import { buildStayDetailView } from '../lib/stayDetailView'
import { allowsBookingCom, lookupStayBookingMatch } from '../lib/stayBookingMatch'
import { googleReviewsUrl, lookupStayGoogleMatch } from '../lib/stayGoogleMatch'
import { lookupStayGallery } from '../lib/stayGallery'
import './StayDetailPage.css'

const STAY_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'key-info', label: 'Key Info' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'supplier', label: 'Supplier' },
]

const STAY_TAB_IDS: Record<string, string> = {
  overview: 'stay-tab-overview',
  'key-info': 'stay-tab-key-info',
  reviews: 'stay-tab-reviews',
  supplier: 'stay-tab-supplier',
}

// Live Stays checkout is live; an explicit `false` remains a rollout kill
// switch for environments where the checkout API or payment keys are missing.
const STAYS_CHECKOUT_ENABLED = import.meta.env.VITE_STAYS_CHECKOUT_ENABLED !== 'false'

// Same transition used by the tour detail booking widget. It is lazy so the
// Lottie dependency stays out of the property-detail route chunk.
const BookingTransition = lazy(() => import('../components/BookingTransition'))

function warmStayCheckoutTransition(): void {
  void import('../components/BookingTransition')
    .then((mod) => mod.warmBookingTransition())
    .catch(() => {
      /* best-effort: the transition still loads on click */
    })
  void import('./StayCheckoutPage').catch(() => {
    /* best-effort: the checkout route still loads normally */
  })
}

function StayNotFound() {
  return (
    <div className="stay-detail-page">
      <main className="stay-detail-missing">
        <p className="td-breadcrumb">Stays</p>
        <h1>Stay not found</h1>
        <p>The stay you are looking for does not exist or has been moved.</p>
        <Link to="/stays">Browse all stays</Link>
      </main>
      <Footer />
    </div>
  )
}

/** Skeleton placeholder shown while the property detail is loading. */
function StayDetailSkeleton() {
  return (
    <div className="stay-detail-page stay-detail-skeleton" role="status" aria-label="Loading property">
      <main className="td-shell">
        <div className="td-breadcrumb">
          <div className="skeleton-block stay-skeleton-breadcrumb" />
        </div>

        <div className="td-content">
          <div className="td-gallery-col">
            <div className="td-gallery-skeleton">
              <div className="skeleton-block stay-skeleton-gallery-mobile" />
              <div className="stay-skeleton-gallery-desktop">
                <div className="skeleton-block" />
                <div className="skeleton-block" />
                <div className="skeleton-block" />
                <div className="skeleton-block" />
                <div className="skeleton-block" />
              </div>
            </div>
          </div>

          <div className="td-header-row">
            <div className="min-w-0 flex-1">
              <div className="skeleton-block h-9 w-2/3 max-w-md rounded-lg" />
              <div className="skeleton-block mt-3 h-4 w-1/3 max-w-xs rounded-md" />
              <div className="skeleton-block mt-2 h-4 w-1/4 max-w-[140px] rounded-md" />
            </div>
          </div>

          <aside className="td-book-card td-book-card--skeleton">
            <div className="skeleton-block h-4 w-2/3 rounded" />
            <div className="skeleton-block mt-5 h-8 w-1/2 rounded" />
            <div className="skeleton-block mt-5 h-3 w-1/3 rounded" />
            <div className="skeleton-block mt-2 h-11 w-full rounded-xl" />
            <div className="skeleton-block mt-4 h-3 w-1/3 rounded" />
            <div className="skeleton-block mt-2 h-11 w-full rounded-xl" />
            <div className="skeleton-block mt-5 h-12 w-full rounded-xl" />
          </aside>

          <div className="td-bottom">
            <div className="stay-skeleton-tabs">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="skeleton-block h-4 w-20 rounded" />
              ))}
            </div>
            <div className="stay-skeleton-content">
              <div className="skeleton-block h-6 w-1/3 rounded" />
              <div className="skeleton-block mt-3 h-4 w-full rounded" />
              <div className="skeleton-block mt-2 h-4 w-11/12 rounded" />
              <div className="skeleton-block mt-2 h-4 w-4/5 rounded" />
              <div className="skeleton-block mt-6 h-40 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

function StayGallery({
  stay,
  photos = stay.photos,
  photosAreLive = false,
  onBack,
  hideBack = false,
  isSaved = false,
  onToggleSave,
  onShare,
}: {
  stay: Stay
  photos?: string[]
  photosAreLive?: boolean
  onBack?: () => void
  hideBack?: boolean
  isSaved?: boolean
  onToggleSave?: () => void
  onShare?: () => void
}) {
  const { t } = useTranslation()
  const isMobileGallery = useMediaQuery('(max-width: 768px)')
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const singlePhoto = photos.length <= 1

  return (
    <>
      {/* Phones use the exact Tour detail gallery: page-per-swipe preview,
          pagination dots, floating save/share and the compact "View all" pill
          for the full lightbox. Only one gallery is mounted at a time so the
          hidden mobile carousel cannot prefetch images behind the desktop grid. */}
      {isMobileGallery && (
        <div className="td-gallery-mobile">
          <TourImageGallery
            images={photos}
            title={stay.name}
            fallbackImage={photos[0]}
            onBack={onBack}
            hideBack={hideBack}
            isSaved={isSaved}
            onToggleSave={onToggleSave}
            onShare={onShare}
            prefetchLimit={6}
          />
        </div>
      )}

      {!isMobileGallery && (
      <div className={`td-gallery${singlePhoto ? ' td-gallery--single' : ''}`}>
        {onBack && !hideBack && (
          <button
            type="button"
            className="td-gallery-back"
            onClick={onBack}
            aria-label={t('common.goBack', { defaultValue: 'Go back' })}
          >
            <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}

        {photos.slice(0, 5).map((photo, index) => (
          <figure key={`${photo}-${index}`}>
            <OptimizedImage
              src={photo}
              alt={photosAreLive
                ? `${stay.name} photo ${index + 1}`
                : `${stay.name} illustrative photo ${index + 1}`}
              width={900}
              height={600}
              fit="crop"
              sizes={index === 0 ? '(max-width: 760px) 100vw, 45vw' : '25vw'}
              loading={index === 0 ? 'eager' : 'lazy'}
              priority={index === 0}
            />
            <button
              type="button"
              className="td-gallery-open"
              onClick={() => setLightboxIndex(index)}
              aria-label={t('gallery.showImage', {
                number: index + 1,
                defaultValue: `View photo ${index + 1}`,
              })}
            />
          </figure>
        ))}

        {photosAreLive && (
          <span className="td-gallery-source">Photos from Booking.com</span>
        )}

        {!singlePhoto && (
          <button
            type="button"
            className="td-gallery-show-all"
            onClick={() => setLightboxIndex(0)}
          >
            <Images size={18} strokeWidth={2} aria-hidden="true" />
            <span>
              {t('gallery.viewAllPhotos', {
                count: photos.length,
                defaultValue: `View all ${photos.length} photos`,
              })}
            </span>
          </button>
        )}
      </div>
      )}

      {lightboxIndex !== null && (
        <GalleryDialog
          key={`stay-gallery-lightbox-${lightboxIndex}`}
          open
          onOpenChange={(open) => {
            if (!open) setLightboxIndex(null)
          }}
          images={photos}
          initialIndex={lightboxIndex}
          fallbackImage={photos[0]}
        />
      )}
    </>
  )
}

function detailDateFromIso(value: string | null): Date | undefined {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  if (!match) return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? undefined : date
}

function isoFromDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function initialGuestSelection(value: string | null): GuestSelection | null {
  if (!value) return null
  const rooms = Number(/(\d+)\s+rooms?/i.exec(value)?.[1])
  const guests = Number(/(\d+)\s+guests?/i.exec(value)?.[1])
  if (!Number.isFinite(guests) || guests <= 0) return null
  return {
    adults: guests,
    children: 0,
    childAges: [],
    rooms: Number.isFinite(rooms) && rooms > 0 ? Math.min(rooms, guests) : 1,
  }
}

function noAvailabilityMessage(checkIn: string, checkOut: string): string {
  return `No rooms are available for ${formatStayDate(checkIn)} – ${formatStayDate(checkOut)}. Try different dates.`
}

const DETAIL_SKELETON_MIN_MS = 500

export default function StayDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { stay, loading: stayLoading } = useStay(slug)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isSaved, toggle } = useSavedStays()
  const handleBack = useBackNavigation('/stays')
  // The booking card only needs its Lenis opt-out while it is the scrollable
  // sticky sidebar. Below 1024px it is relative and overflow-visible.
  const isStickyBookingCard = useMediaQuery('(min-width: 1024px)')
  const titleRowRef = useRef<HTMLDivElement>(null)
  const bookingCardRef = useRef<HTMLElement>(null)
  const tabPanelRefs = useRef<Record<string, HTMLElement | null>>({
    overview: null,
    'key-info': null,
    reviews: null,
    supplier: null,
  })
  const tabScrollLockRef = useRef(false)
  const tabScrollReleaseRef = useRef<(() => void) | null>(null)
  const [showStickyTitle, setShowStickyTitle] = useState(false)
  const [tabsStuck, setTabsStuck] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [requested, setRequested] = useState(false)
  const [showCheckoutTransition, setShowCheckoutTransition] = useState(false)
  const pendingCheckoutUrlRef = useRef<string | null>(null)
  const checkoutCommittedRef = useRef(false)
  const liveAvailabilityKeyRef = useRef<string | null>(null)
  // Cached live inventory can resolve in a frame, which makes the skeleton
  // flash rather than register. Keep it visible for a short minimum window.
  const [skeletonReadySlug, setSkeletonReadySlug] = useState<string | null>(null)
  const today = todayIsoDate()
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const from = detailDateFromIso(searchParams.get('checkIn'))
    const to = detailDateFromIso(searchParams.get('checkOut'))
    return from && to ? { from, to } : undefined
  })
  const [guestSelection, setGuestSelection] = useState<GuestSelection | null>(() =>
    initialGuestSelection(searchParams.get('guests')),
  )
  const [selectedRoomId, setSelectedRoomId] = useState(() => searchParams.get('roomId') || '')
  const [selectedPlanId, setSelectedPlanId] = useState(() => searchParams.get('ratePlanId') || '')
  const [calendarWindow, setCalendarWindow] = useState<CalendarAvailabilityWindow | null>(null)
  const noAvailabilityKeyRef = useRef<string | null>(null)
  const viewedStayId = stay?.id

  useEffect(() => {
    if (!slug) return
    const timer = window.setTimeout(() => setSkeletonReadySlug(slug), DETAIL_SKELETON_MIN_MS)
    return () => window.clearTimeout(timer)
  }, [slug])

  const skeletonWindowOpen = Boolean(slug) && skeletonReadySlug !== slug

  useEffect(() => {
    if (searchParams.get('payment') === 'cancelled') {
      toast.error('PayPal payment was cancelled. Your room hold may still be active — open your booking to retry.')
    }
  }, [searchParams])

  const checkInIso = dateRange?.from ? isoFromDate(dateRange.from) : ''
  const checkOutIso = dateRange?.to ? isoFromDate(dateRange.to) : ''
  const hasBookingSelection = Boolean(checkInIso && checkOutIso && guestSelection)
  const bookingQuery = useMemo(() => ({
    checkIn: checkInIso,
    checkOut: checkOutIso,
    adults: guestSelection?.adults ?? 0,
    children: guestSelection?.children ?? 0,
    childAges: guestSelection?.childAges ?? [],
    rooms: guestSelection?.rooms ?? 0,
  }), [
    checkInIso,
    checkOutIso,
    guestSelection?.adults,
    guestSelection?.children,
    guestSelection?.childAges,
    guestSelection?.rooms,
  ])
  const debouncedBookingQuery = useDebouncedValue(bookingQuery, 450)
  const {
    view,
    status: bookingStatus,
    isFetching: isRateFetching,
  } = useStayBooking(stay, debouncedBookingQuery)
  const liveAvailability = useStayAvailability(
    stay,
    debouncedBookingQuery,
    STAYS_CHECKOUT_ENABLED,
  )
  const calendarGuests = useMemo(
    () => guestSelection ?? DEFAULT_GUEST_SELECTION,
    [guestSelection],
  )
  const debouncedCalendarGuests = useDebouncedValue(calendarGuests, 300)
  const liveInventoryAvailable = stay?.source === 'live-api'
    && STAYS_CHECKOUT_ENABLED
    && (stay.rooms?.length ?? 0) > 0
  const calendarAvailability = useStayAvailabilityCalendar(
    stay,
    calendarWindow,
    debouncedCalendarGuests,
    liveInventoryAvailable,
  )
  const handleCalendarWindowChange = useCallback((next: CalendarAvailabilityWindow) => {
    setCalendarWindow((current) => (
      current?.from === next.from && current?.to === next.to ? current : next
    ))
  }, [])
  const selectedLiveRoom = useMemo(() => {
    if (stay?.source !== 'live-api' || !liveAvailability.data) return null
    const availableRooms = liveAvailability.data.rooms.filter(
      (room) => room.available && room.ratePlans.some((plan) => plan.available),
    )
    return availableRooms.find((room) => room.id === selectedRoomId) || availableRooms[0] || null
  }, [stay?.source, liveAvailability.data, selectedRoomId])
  const selectedLivePlan = useMemo(() => {
    if (!selectedLiveRoom) return null
    const plans = selectedLiveRoom.ratePlans.filter((plan) => plan.available)
    return plans.find((plan) => (plan.ratePlanId || '') === selectedPlanId)
      || plans.find((plan) => plan.ratePlanId)
      || plans[0]
      || null
  }, [selectedLiveRoom, selectedPlanId])
  const selectedLivePlanId = selectedLivePlan?.ratePlanId || ''
  const stayBookingMatch = stay && allowsBookingCom(stay) ? lookupStayBookingMatch(stay) : null
  const stayGoogleMatch = stay ? lookupStayGoogleMatch(stay) : null
  const precomputedGallery = stay ? lookupStayGallery(stay.id) : null
  const hasPrecomputedGallery = (precomputedGallery?.images.length ?? 0) > 0
  const galleryPropertyName = stay && allowsBookingCom(stay) && !hasPrecomputedGallery
    ? stay.name
    : null
  const galleryCity = stay && allowsBookingCom(stay) && !hasPrecomputedGallery ? stay.city : null
  const bookingGallery = useStayBookingGallery(galleryPropertyName, galleryCity)

  // Sold-out dates deserve a toast as soon as the live lookup answers, but only
  // once per selected range. Live Travio inventory has no detail-page
  // availability lookup, so this stays reference/Booking.com-only.
  useEffect(() => {
    if (!stay || stay.source === 'live-api') return
    if (!checkInIso || !checkOutIso || !guestSelection) return
    if (isRateFetching) return

    if (bookingStatus !== 'sold_out') {
      noAvailabilityKeyRef.current = null
      return
    }

    const key = [
      stay.id,
      checkInIso,
      checkOutIso,
      guestSelection.adults,
      guestSelection.children,
      guestSelection.rooms,
    ].join('|')
    if (noAvailabilityKeyRef.current === key) return
    noAvailabilityKeyRef.current = key
    toast.error(noAvailabilityMessage(checkInIso, checkOutIso))
  }, [stay, checkInIso, checkOutIso, guestSelection, isRateFetching, bookingStatus])

  // Live Travio inventory gets the same sold-out toast, but from the Stays
  // availability endpoint rather than Booking.com.
  useEffect(() => {
    if (!stay || stay.source !== 'live-api' || !STAYS_CHECKOUT_ENABLED) return
    if (!checkInIso || !checkOutIso || !guestSelection) return
    if (liveAvailability.isChecking || liveAvailability.isError || !liveAvailability.data) return

    if (liveAvailability.hasAvailability) {
      liveAvailabilityKeyRef.current = null
      return
    }

    const key = [
      stay.id,
      checkInIso,
      checkOutIso,
      guestSelection.adults,
      guestSelection.children,
      guestSelection.rooms,
    ].join('|')
    if (liveAvailabilityKeyRef.current === key) return
    liveAvailabilityKeyRef.current = key
    toast.error(noAvailabilityMessage(checkInIso, checkOutIso))
  }, [
    stay,
    checkInIso,
    checkOutIso,
    guestSelection,
    liveAvailability.isChecking,
    liveAvailability.isError,
    liveAvailability.data,
    liveAvailability.hasAvailability,
  ])

  const finishCheckoutNavigation = useCallback(() => {
    if (checkoutCommittedRef.current) return
    checkoutCommittedRef.current = true
    const url = pendingCheckoutUrlRef.current
    if (url) navigate(url)
    else setShowCheckoutTransition(false)
  }, [navigate])

  // Safety net matching the tour booking transition: if the lazy animation
  // stalls, complete the navigation instead of stranding the guest.
  useEffect(() => {
    if (!showCheckoutTransition) return
    const watchdog = window.setTimeout(finishCheckoutNavigation, 6000)
    return () => window.clearTimeout(watchdog)
  }, [showCheckoutTransition, finishCheckoutNavigation])

  // Warm the transition and checkout chunk while the guest is still browsing.
  useEffect(() => {
    if (!stay || stay.source !== 'live-api' || !STAYS_CHECKOUT_ENABLED) return
    const idleWindow = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (typeof idleWindow.requestIdleCallback === 'function') {
      const id = idleWindow.requestIdleCallback(warmStayCheckoutTransition, { timeout: 2500 })
      return () => idleWindow.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(warmStayCheckoutTransition, 1200)
    return () => window.clearTimeout(id)
  }, [stay])

  // Feed the stays home's "Continue where you left off" rail, matching how
  // viewing a tour records it for the tours homepage.
  useEffect(() => {
    if (viewedStayId) addViewedStay(viewedStayId)
  }, [viewedStayId])

  useEffect(() => {
    let shown = false
    let lastStuck = false
    let lastActive = 'overview'
    // The navbar is static for the life of the page; query it once instead of
    // on every scroll event.
    const navbar = document.querySelector<HTMLElement>('.navbar')

    const computeStickyState = () => {
      const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 64
      const tabs = document.querySelector<HTMLElement>('.tour-detail-tabs')
      const tabsReached = tabs ? tabs.getBoundingClientRect().top <= navbarBottom + 1 : false
      if (tabsReached !== lastStuck) {
        lastStuck = tabsReached
        setTabsStuck(tabsReached)
      }

      // Scrollspy: the active tab follows the section whose top has crossed
      // the line just below the sticky tab bar. That boundary is the end of
      // the previous section, so the tabs advance as the traveller reads.
      // Suppressed while a clicked tab's smooth scroll is in flight.
      if (!tabScrollLockRef.current && tabs && tabs.offsetHeight > 0) {
        const line = navbarBottom + tabs.offsetHeight + 8
        let current = STAY_TABS[0].key
        for (const tab of STAY_TABS) {
          const panel = tabPanelRefs.current[tab.key]
          if (panel && panel.getBoundingClientRect().top <= line) current = tab.key
        }
        if (current !== lastActive) {
          lastActive = current
          setActiveTab(current)
        }
      }

      // Like the tour page, the sticky title bar is a phone/tablet affordance:
      // on desktop the title header is already above the gallery, so showing a
      // second fixed title would overlap the sticky booking card.
      let next = false
      if (window.innerWidth < 1024) {
        const row = titleRowRef.current
        if (row) {
          // Trigger on the property name itself, not the whole header block:
          // the facts card and save/share actions sit below the H1, and using
          // their bottom delayed the sticky bar until well after the title had
          // disappeared.
          const titleEl = row.querySelector<HTMLElement>('.tour-header-title')
          const titleBottom = (titleEl ?? row).getBoundingClientRect().bottom
          // Hysteresis: after the bar is visible, wait until the title is back
          // below the navbar before hiding it. Without the 8px dead zone a
          // fractional scroll position at the threshold can flicker the bar
          // (and the gallery back button) on and off while scrolling slowly.
          const threshold = shown ? navbarBottom + 8 : navbarBottom
          next = titleBottom <= threshold
        }
      }
      if (next === shown) return
      shown = next
      setShowStickyTitle(next)
    }

    // Run synchronously on every scroll event. iOS Safari pauses rAF during
    // momentum scrolling; throttling this through rAF left the sticky title
    // header visible over the tabs (header z-index 40 vs tabs 20) until the
    // scroll stopped, making the tabs appear not to stick. The tour page uses
    // the same synchronous listener for exactly this reason.
    computeStickyState()
    window.addEventListener('scroll', computeStickyState, { passive: true })
    window.addEventListener('resize', computeStickyState)
    return () => {
      window.removeEventListener('scroll', computeStickyState)
      window.removeEventListener('resize', computeStickyState)
    }
  }, [stay?.id])

  if (stayLoading || skeletonWindowOpen) return <StayDetailSkeleton />

  if (!stay) return <StayNotFound />

  const detail = view ?? buildStayDetailView({
    stay,
    booking: null,
    status: 'fallback',
    checkIn: checkInIso,
    checkOut: checkOutIso,
    rooms: guestSelection?.rooms ?? 1,
  })
  const precomputedGalleryPhotos = precomputedGallery?.images ?? []
  const liveGalleryPhotos = bookingGallery.data?.status === 'ok'
    ? bookingGallery.data.data?.images ?? []
    : []
  const galleryPhotos = precomputedGalleryPhotos.length > 0
    ? precomputedGalleryPhotos
    : liveGalleryPhotos.length > 0
      ? liveGalleryPhotos
      : stay.photos
  const galleryIsLive = precomputedGalleryPhotos.length > 0 || liveGalleryPhotos.length > 0
  const galleryCover = galleryPhotos[0]
    ?? stay.coverPhoto
    ?? stayBookingMatch?.thumbnail
    ?? stay.photos[0]
  // The detail page presents the Booking.com live rate. A live Travio
  // supplier listing keeps its own rate on the card and confirms it on the
  // checkout page; TravioCheckout remains the source of record.
  const liveApiStay = stay.source === 'live-api'
  const travioLive = liveApiStay && STAYS_CHECKOUT_ENABLED
  const checkoutOpeningSoon = liveApiStay && !STAYS_CHECKOUT_ENABLED
  const bookingButtonLabel = liveApiStay && STAYS_CHECKOUT_ENABLED
    ? (!hasBookingSelection
        ? 'Select dates & guests'
        : liveAvailability.isChecking
          ? 'Checking availability…'
          : liveAvailability.isError
            ? 'Check availability'
            : liveAvailability.hasAvailability
              ? 'Book Reservation'
              : 'No rooms available')
    : (travioLive ? 'Check live availability & book' : 'Request this stay')
  const bookingButtonDisabled = liveApiStay && STAYS_CHECKOUT_ENABLED
    ? (
        !hasBookingSelection
        || liveAvailability.isChecking
        || (!liveAvailability.hasAvailability && !liveAvailability.isError)
      )
    : false
  const displayNightlyUsd = detail.rate.nightlyUsd ?? stayPriceUsd(stay)
  const selectedLiveAmount = selectedLivePlan ? Number(selectedLivePlan.amount) : NaN
  const liveSelectedTotalUsd = liveApiStay
    && selectedLiveRoom
    && selectedLivePlan
    && Number.isFinite(selectedLiveAmount)
    && selectedLiveAmount > 0
    ? selectedLiveAmount
    : null
  const liveSelectedNights = liveAvailability.data?.nights ?? detail.rate.nights
  const liveSelectedNightlyUsd = liveSelectedTotalUsd !== null && liveSelectedNights > 0
    ? liveSelectedTotalUsd / liveSelectedNights
    : null
  const widgetNightlyUsd = liveSelectedNightlyUsd ?? displayNightlyUsd
  const widgetTotalUsd = liveSelectedTotalUsd ?? detail.rate.totalUsd
  const widgetNights = liveSelectedTotalUsd !== null ? liveSelectedNights : detail.rate.nights
  const widgetRooms = liveSelectedTotalUsd !== null
    ? (guestSelection?.rooms ?? 1)
    : detail.rate.rooms
  const widgetOldPriceUsd = liveSelectedTotalUsd !== null ? null : detail.rate.oldPriceUsd
  const widgetTaxesUsd = liveSelectedTotalUsd !== null ? null : detail.rate.taxesUsd
  const saved = isSaved(stay.id)
  const stayReviews = STAY_REVIEWS.filter((review) => review.stayId === stay.id)
  const todayDate = detailDateFromIso(today) ?? new Date()
  const guests = guestSelection ? guestSummaryLabel(guestSelection) : 'Select guests'
  const guestPickerValue = guestSelection ?? DEFAULT_GUEST_SELECTION
  const shortLocation =
    stay.area && stay.area !== stay.city ? `${stay.area}, ${stay.city}` : stay.city
  const highlights = getStayHighlights(stay, detail.booking)
  const facilityGroups = getStayFacilityGroups(stay)
  const houseRules = getStayHouseRules(stay, detail.booking)
  const categoryScores = getStayCategoryScores(
    detail.rating.value,
    detail.rating.scale,
    detail.location.locationRating,
  )
  const faqs = getStayFaqs(stay, detail.booking, detail.rating.value, detail.rating.scale)
  const nearby = getStayNearby(stay)
  const facilityScore = categoryScores.find((category) => category.label === 'Facilities')?.score
    ?? detail.rating.value
  const coordinates = detail.location.lat !== null && detail.location.lng !== null
    ? { lat: detail.location.lat, lng: detail.location.lng }
    : getStayCoordinates(stay)
  const schemaFaqs = getStayFaqs(stay, null, stay.rating, 5)

  const handleSave = () => {
    const nowSaved = toggle(stay)
    toast.success(
      nowSaved
        ? 'Saved to your stays wishlist'
        : 'Removed from your stays wishlist',
    )
  }

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: stay.name, url: window.location.href })
      } else {
        await navigator.clipboard?.writeText(window.location.href)
      }
    } catch {
      /* ignore */
    }
  }

  const lockTabScroll = () => {
    tabScrollReleaseRef.current?.()
    tabScrollLockRef.current = true
    let timer: number | null = null
    const release = () => {
      if (timer != null) window.clearTimeout(timer)
      window.removeEventListener('scrollend', release)
      if (tabScrollReleaseRef.current === release) tabScrollReleaseRef.current = null
      tabScrollLockRef.current = false
    }
    tabScrollReleaseRef.current = release
    window.addEventListener('scrollend', release, { once: true })
    timer = window.setTimeout(release, 1500)
  }

  const scrollToTabContent = (tab: string, targetId?: string) => {
    lockTabScroll()
    setActiveTab(tab)
    // All four panels are rendered, so their offsets are stable. One frame is
    // enough to let the indicator update before the smooth scroll starts.
    window.requestAnimationFrame(() => {
      const tabsEl = document.querySelector<HTMLElement>('.tour-detail-tabs')
      const targetEl = targetId
        ? document.getElementById(targetId)
        : tabPanelRefs.current[tab]
      if (!tabsEl || !targetEl) {
        tabScrollReleaseRef.current?.()
        return
      }
      const tabsHeight = tabsEl.offsetHeight
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: targetTop - tabsHeight - 64, behavior: 'smooth' })
    })
  }

  const handleTabChange = (tab: string) => scrollToTabContent(tab)
  const handleSeeAllFacilities = () => scrollToTabContent('key-info', 'stay-facilities')
  const handleShowMap = () => scrollToTabContent('key-info', 'stay-location')
  const handleReviewsClick = () => scrollToTabContent('reviews')

  const handleDatesChange = (range: DateRange | undefined) => {
    setDateRange(range)
    setRequested(false)
    noAvailabilityKeyRef.current = null
  }

  const handleGuestsChange = (value: GuestSelection) => {
    setGuestSelection(value)
    setRequested(false)
    noAvailabilityKeyRef.current = null
  }

  const handleOpenBooking = () => {
    const card = bookingCardRef.current
    if (!card) return
    card.scrollIntoView?.({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'center',
    })
    window.setTimeout(() => {
      card.querySelector<HTMLButtonElement>('.td-book-picker-trigger')?.focus({ preventScroll: true })
    }, prefersReducedMotion() ? 0 : 350)
  }

  const startLiveCheckout = (roomId: string, planId: string) => {
    if (!liveApiStay || !STAYS_CHECKOUT_ENABLED) return
    if (!dateRange?.from || !dateRange?.to || !guestSelection) return
    const room = liveAvailability.data?.rooms.find((item) => item.id === roomId)
    if (!room) return

    setSelectedRoomId(roomId)
    setSelectedPlanId(planId)

    const params = new URLSearchParams({
      checkIn: isoFromDate(dateRange.from),
      checkOut: isoFromDate(dateRange.to),
      adults: String(guestSelection.adults),
      children: String(guestSelection.children),
      rooms: String(guestSelection.rooms),
      roomId: room.id,
      room: room.name,
    })
    if (guestSelection.childAges.length) {
      params.set('childAges', guestSelection.childAges.join(','))
    }
    if (planId) params.set('ratePlanId', planId)

    pendingCheckoutUrlRef.current = `/stays/${stay.slug}/book?${params.toString()}`
    checkoutCommittedRef.current = false
    warmStayCheckoutTransition()
    setShowCheckoutTransition(true)
  }

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': stay.categories.includes('apartments') ? 'Apartment' : 'Hotel',
      name: stay.name,
      description: stay.description,
      image: galleryPhotos.map((photo) =>
        photo.startsWith('http') ? photo : `https://www.travioghana.com${photo}`,
      ),
      address: {
        '@type': 'PostalAddress',
        streetAddress: stay.address,
        addressLocality: stay.city,
        addressRegion: stay.region,
        addressCountry: 'GH',
      },
      geo: coordinates
        ? {
            '@type': 'GeoCoordinates',
            latitude: coordinates.lat,
            longitude: coordinates.lng,
          }
        : undefined,
      aggregateRating: detail.rating.count > 0 && detail.rating.value > 0
        ? {
            '@type': 'AggregateRating',
            ratingValue: detail.rating.value,
            bestRating: detail.rating.scale,
            reviewCount: detail.rating.count,
          }
        : undefined,
      amenityFeature: stay.features.map((feature) => ({
        '@type': 'LocationFeatureSpecification',
        name: feature,
      })),
      checkinTime: stay.checkInTime ?? '14:00',
      checkoutTime: stay.checkOutTime ?? '12:00',
      priceRange: `$${stayPriceUsd(stay)} per night`,
      sameAs: detail.bookingUrl ?? undefined,
    },
    buildBreadcrumbSchema([
      { name: 'Home', url: 'https://www.travioghana.com/' },
      { name: 'Stays', url: 'https://www.travioghana.com/stays' },
      { name: stay.name, url: `https://www.travioghana.com/stays/${stay.slug}` },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: schemaFaqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    },
  ]

  return (
    <>
      <StickyNavHeader
        show={showStickyTitle && !tabsStuck}
        title={stay.name}
        onBack={handleBack}
        className="sticky-nav-header--stay"
      />
      <div className="stay-detail-page">
      <SEO
        title={`${stay.name} | Stays in Ghana`}
        description={stay.description}
        image={galleryCover}
        preloadImage={galleryCover}
        canonical={`https://www.travioghana.com/stays/${stay.slug}`}
        type="product"
        price={{ amount: String(displayNightlyUsd), currency: 'USD' }}
        jsonLd={jsonLd}
      />

      <main className="td-shell">
        <div className="td-breadcrumb">
          Ghana &nbsp;›&nbsp; {stay.region} &nbsp;›&nbsp; <b>{shortLocation}</b>
        </div>

        <div className="td-content">
          <div className="td-gallery-col">
            <StayGallery
              stay={stay}
              photos={galleryPhotos}
              photosAreLive={galleryIsLive}
              onBack={handleBack}
              hideBack={showStickyTitle || tabsStuck}
              isSaved={saved}
              onToggleSave={handleSave}
              onShare={handleShare}
            />
          </div>

          <div className="td-header-row" ref={titleRowRef}>
            <StayHeader
              stay={stay}
              isSaved={saved}
              onToggleSave={handleSave}
              onShare={handleShare}
              onReviewsClick={handleReviewsClick}
              rating={detail.rating}
              address={detail.location.address}
              onShowMap={handleShowMap}
            />
          </div>

          <aside
            ref={bookingCardRef}
            className={`td-book-card td-book-card--${detail.rate.status}`}
            data-lenis-prevent={isStickyBookingCard ? '' : undefined}
          >
            <div className="td-book-source-row">
              <span className={`td-rate-source td-rate-source--${detail.rate.source}`}>
                {detail.rate.source === 'booking' && <span className="td-live-dot" aria-hidden="true" />}
                {detail.rate.sourceLabel}
              </span>
              {!liveApiStay && detail.rate.bookingUrl && (
                <a
                  className="td-source-link"
                  href={detail.rate.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Booking.com
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </div>

            {detail.rate.soldOut ? (
              <div className="td-sold-out">
                <b>{liveApiStay ? 'No Travio availability for these dates' : 'No Booking.com rate for these dates'}</b>
                <span>{liveApiStay ? 'Try different dates or contact the property.' : 'Check Travio live availability on the next step, or try different dates.'}</span>
              </div>
            ) : (
              <>
                <div className="td-price-label">
                  {detail.rate.room || liveSelectedTotalUsd !== null ? 'Selected room' : 'From'}
                </div>
                {(detail.rate.room || (liveSelectedTotalUsd !== null && selectedLiveRoom)) && (
                  <div className="td-selected-room">
                    <b>{detail.rate.room?.name || selectedLiveRoom?.name}</b>
                    <span>
                      {detail.rate.room ? (
                        <>
                          {detail.rate.room.type
                            ? `${detail.rate.room.type} · `
                            : ''}
                          {detail.rate.room.bedOptions.join(' · ') || stay.type}
                        </>
                      ) : (
                        <>
                          {selectedLivePlan?.ratePlanName || 'Standard rate'}
                          {selectedLiveRoom?.kind ? ` · ${selectedLiveRoom.kind}` : ''}
                        </>
                      )}
                    </span>
                  </div>
                )}
                <div className="td-price">
                  <FormattedPrice usdPrice={widgetNightlyUsd} />
                  <small>per night</small>
                </div>
                {widgetOldPriceUsd !== null && (
                  <div className="td-book-old-price">
                    <s><FormattedPrice usdPrice={widgetOldPriceUsd} /></s>
                  </div>
                )}
                {widgetTotalUsd !== null && widgetNights > 0 && (
                  <div className="td-book-total">
                    <span>
                      {widgetNights} {widgetNights === 1 ? 'night' : 'nights'}
                      {widgetRooms > 1 ? ` · ${widgetRooms} rooms` : ''}
                    </span>
                    <b><FormattedPrice usdPrice={widgetTotalUsd} /></b>
                  </div>
                )}
                {widgetTaxesUsd !== null && (
                  <div className="td-book-taxes">
                    + <FormattedPrice usdPrice={widgetTaxesUsd} /> taxes and fees
                  </div>
                )}
                {widgetTotalUsd !== null && widgetTaxesUsd !== null && (
                  <div className="td-book-grand-total">
                    <span>Total incl. taxes</span>
                    <b>
                      <FormattedPrice usdPrice={widgetTotalUsd + widgetTaxesUsd} />
                    </b>
                  </div>
                )}
              </>
            )}

            {isRateFetching && (
              <div className="td-rate-loading" role="status">
                <span aria-hidden="true" /> Checking live rates…
              </div>
            )}
            {detail.rate.status === 'fallback' && (
              <div className="td-rate-fallback">
                {!hasBookingSelection
                  ? 'Select your dates and guests to see live rates.'
                  : liveApiStay
                    ? 'Showing the Travio Ghana rate for these dates. The property confirms availability and the final rate.'
                    : 'Live Booking.com rates are unavailable for these dates. Showing an indicative Travio rate.'}
              </div>
            )}

            <div className="td-live-perks">
              {detail.rate.mealPlan && (
                <span><Check size={13} aria-hidden="true" /> {detail.rate.mealPlan}</span>
              )}
              {detail.rate.freeCancellation && (
                <span><Check size={13} aria-hidden="true" /> Free cancellation</span>
              )}
              {detail.rate.noPrepayment && (
                <span><Check size={13} aria-hidden="true" /> No prepayment needed</span>
              )}
              {detail.rate.availability && (
                <span className="td-live-perks-warn">{detail.rate.availability}</span>
              )}
            </div>

            <div className="vertical-book-context">
              {!hasBookingSelection
                ? 'Select your dates and guests to see live rates and availability.'
                : checkoutOpeningSoon
                  ? 'Live Travio inventory. Online booking for this property opens soon — contact us to reserve your stay.'
                  : liveApiStay
                    ? 'Live Travio rate for your dates. The property confirms rooms and the final rate before payment.'
                    : travioLive
                      ? 'Live Booking.com rate shown for comparison. Continue to the Travio checkout to confirm the supplier rate and payment.'
                      : detail.rate.source === 'booking'
                        ? 'Live Booking.com rate for your dates. The property confirms rooms and the final rate before payment.'
                        : 'Your dates and guest details are carried into this request. The property confirms rooms and the final rate before payment.'}
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!dateRange?.from || !dateRange?.to) {
                  toast.error('Choose your check-in and check-out dates first.')
                  return
                }
                if (!guestSelection) {
                  toast.error('Choose your rooms and guests first.')
                  return
                }
                if (detail.rate.status === 'sold_out') {
                  toast.error(noAvailabilityMessage(checkInIso, checkOutIso))
                  return
                }
                const params = new URLSearchParams({
                  checkIn: isoFromDate(dateRange.from),
                  checkOut: isoFromDate(dateRange.to),
                  adults: String(guestSelection.adults),
                  children: String(guestSelection.children),
                  rooms: String(guestSelection.rooms),
                })
                if (guestSelection.childAges.length) {
                  params.set('childAges', guestSelection.childAges.join(','))
                }
                if (liveApiStay && STAYS_CHECKOUT_ENABLED) {
                  if (liveAvailability.isError) {
                    liveAvailability.refetch()
                    return
                  }
                  if (!liveAvailability.hasAvailability || !selectedLiveRoom) {
                    toast.error(noAvailabilityMessage(checkInIso, checkOutIso))
                    return
                  }
                  startLiveCheckout(selectedLiveRoom.id, selectedLivePlanId)
                  return
                }
                if (!travioLive) {
                  setRequested(true)
                  return
                }
                navigate(`/stays/${stay.slug}/book?${params.toString()}`)
              }}
            >
              <div className="td-book-field">
                <label>Select dates</label>
                <StayDateRangePicker
                  variant="booking"
                  range={dateRange}
                  onChange={handleDatesChange}
                  minDate={todayDate}
                  availability={
                    liveInventoryAvailable ? calendarAvailability.daysByDate : undefined
                  }
                  availabilityLoading={
                    liveInventoryAvailable ? calendarAvailability.isFetching : false
                  }
                  availabilityError={
                    liveInventoryAvailable ? calendarAvailability.isError : false
                  }
                  onVisibleRangeChange={
                    liveInventoryAvailable ? handleCalendarWindowChange : undefined
                  }
                />
              </div>
              <div className="td-book-field">
                <label>Rooms &amp; guests</label>
                <StayGuestPicker
                  variant="booking"
                  value={guestPickerValue}
                  onChange={handleGuestsChange}
                  summary={guests}
                />
              </div>
              <button
                className="td-check"
                type="submit"
                disabled={bookingButtonDisabled}
                onPointerEnter={liveApiStay && STAYS_CHECKOUT_ENABLED ? warmStayCheckoutTransition : undefined}
                onFocus={liveApiStay && STAYS_CHECKOUT_ENABLED ? warmStayCheckoutTransition : undefined}
                onTouchStart={liveApiStay && STAYS_CHECKOUT_ENABLED ? warmStayCheckoutTransition : undefined}
              >
                {bookingButtonLabel}
              </button>
            </form>

            <div className={`td-book-toast${requested ? ' show' : ''}`} role="status">
              {checkoutOpeningSoon
                ? 'Online booking for this property opens soon. Contact us to reserve your stay.'
                : travioLive
                  ? 'Live rooms, prices and secure payment are confirmed on the next step.'
                  : 'Stay request ready — the property will confirm rooms and the final rate.'}
            </div>
          </aside>

          <div className="td-bottom">
            <TourDetailTabs
              tabs={STAY_TABS}
              activeTab={activeTab}
              onTabChange={handleTabChange}
              onBack={handleBack}
              showBack={tabsStuck}
            />

            <div className="stay-tab-stack">
            <section
              id={STAY_TAB_IDS['overview']}
              ref={(el) => { tabPanelRefs.current['overview'] = el }}
              className="stay-tab-panel"
            >
                <StayHighlights highlights={highlights} />
                <StayAbout view={detail} />
                {liveApiStay && (
                  <StayAvailability
                    rooms={stay.rooms}
                    propertyFeatures={stay.features}
                    availability={liveAvailability}
                    dateRange={dateRange}
                    guestSelection={guestSelection}
                    guestSummary={guests}
                    selectedRoomId={selectedLiveRoom?.id || ''}
                    selectedPlanId={selectedLivePlanId}
                    onSelectRoom={(roomId, planId) => {
                      setSelectedRoomId(roomId)
                      setSelectedPlanId(planId)
                    }}
                    onBookRoom={startLiveCheckout}
                    checkoutEnabled={STAYS_CHECKOUT_ENABLED}
                    onOpenBooking={handleOpenBooking}
                  />
                )}
                <StayFacilities
                  features={stay.features}
                  maxItems={6}
                  onSeeAll={handleSeeAllFacilities}
                />
            </section>

            <section
              id={STAY_TAB_IDS['key-info']}
              ref={(el) => { tabPanelRefs.current['key-info'] = el }}
              className="stay-tab-panel"
            >
                <StayFacilitiesSection
                  groups={facilityGroups}
                  stayName={stay.name}
                  score={facilityScore}
                  scoreScale={detail.rating.scale}
                />
                <StayHouseRules rules={houseRules} stayName={stay.name} liveApiStay={liveApiStay} />
                <StayLocation view={detail} nearby={nearby} />
                <section className="td-section">
                  <h2>Booking through Travio</h2>
                  <p>
                    Book through Travio Ghana&apos;s Ghana-focused marketplace experience. Add any
                    special requests in the next step; the property confirms rooms, policies and the
                    final rate before payment.
                  </p>
                </section>
            </section>

            <section
              id={STAY_TAB_IDS['reviews']}
              ref={(el) => { tabPanelRefs.current['reviews'] = el }}
              className="stay-tab-panel"
            >
                <StayReviewsSection
                  view={detail}
                  reviews={stayReviews}
                  categoryScores={categoryScores}
                  googleReview={stayGoogleMatch
                    ? {
                        propertyToken: stayGoogleMatch.propertyToken,
                        reviewsUrl: googleReviewsUrl(stayGoogleMatch),
                      }
                    : null}
                />
                <StayFaqSection faqs={faqs} />
            </section>

            <section
              id={STAY_TAB_IDS['supplier']}
              ref={(el) => { tabPanelRefs.current['supplier'] = el }}
              className="stay-tab-panel"
            >
                <section className="td-section">
                  <h2>Supplier</h2>
                  <div className="td-supplier-card">
                    <span className="td-supplier-icon" aria-hidden="true">
                      <ShieldCheck size={22} />
                    </span>
                    <div>
                      <h3>Travio Ghana</h3>
                      <p>Verified Ghana marketplace partner</p>
                    </div>
                  </div>
                  <p>
                    This property is listed through Travio Ghana&apos;s Ghana-focused marketplace.
                    Partner inventory feeds are being connected; the property confirms rooms and the
                    final rate before payment.
                  </p>
                </section>

                <section className="td-section">
                  <h2>Live data source</h2>
                  <div className="sd-source-card">
                    <div className="sd-source-card-head">
                      <span className="sd-source-card-icon" aria-hidden="true">
                        <ExternalLink size={18} />
                      </span>
                      <div>
                        <h3>
                          {liveApiStay
                            ? 'Rates and availability from Travio Ghana'
                            : detail.booking
                              ? 'Rates and availability from Booking.com'
                              : 'Indicative Travio rate'}
                        </h3>
                        <p>
                          {liveApiStay
                            ? 'Live Travio Ghana inventory for your selected dates. The property confirms the final rate and payment.'
                            : detail.booking
                              ? `Live property data for your selected dates${detail.booking.propertyId ? ` · Booking.com ID ${detail.booking.propertyId}` : ''}.`
                              : 'Live Booking.com data is unavailable for these dates. The page is showing the curated Travio rate as a fallback.'}
                        </p>
                      </div>
                    </div>
                    {detail.bookingUrl && (
                      <a
                        className="sd-source-link"
                        href={detail.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open this property on Booking.com
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                    <p className="sd-source-note">
                      {liveApiStay
                        ? 'Rates and availability are provided by Travio Ghana. The property confirms the room, final rate and policies before payment.'
                        : 'Booking.com is the temporary live-rate source. Where a collected Travio inventory feed is available it takes priority, and this Booking.com lookup remains the fallback.'}
                    </p>
                  </div>
                </section>
            </section>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      <AnimatePresence>
        {showCheckoutTransition && (
          <Suspense fallback={null}>
            <BookingTransition
              onDone={finishCheckoutNavigation}
              caption="Preparing your reservation"
            />
          </Suspense>
        )}
      </AnimatePresence>
      </div>
    </>
  )
}
