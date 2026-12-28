import { Component, useState, useEffect, useMemo, useRef, useCallback } from 'react'
import type { CSSProperties } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CalendarCheck, Clock, UserCheck, Bus, Gauge,
  Globe, Utensils, CupSoda, PawPrint, Accessibility, User,
  Wifi, Users, BedDouble, Heart, Upload, Zap,
} from 'lucide-react'
import Footer from '../../components/Footer'
import { trackViewItem } from '../../lib/ga4Ecommerce'
import { useContinuePlanning, toContinuePlanningItem } from '../../context/ContinuePlanningContext'
import { useWishlist } from '../../context/WishlistContext'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useExpeditionTour, useSimilarTours } from '../../hooks/useExpeditionTours'
import { usePlacesDirectory, type PlaceSummary } from '../../hooks/usePlaces'
import { useRestaurantVenues, type RestaurantVenue } from '../../hooks/useRestaurantVenues'
import NearbyExploreRail from '../../components/NearbyExploreRail'
import PlaceCard from '../../components/PlaceCard'
import RestaurantCard from '../../components/RestaurantCard'
import { useSupplierTourCount } from '../../hooks/useSupplierTourCount'
import { useSupplierTours } from '../../hooks/useSupplierTours'
import { useExpeditionTourReviews, useCreateReview } from '../../hooks/useExpeditionReviews'
import {
  useTourExternalReviews,
  useTourExternalProducts,
  useTourExternalFeaturedReviews,
  combineReviewStats,
  aggregateProducts,
  aggregateResolvedDistribution,
  scaleDistribution,
  COUNTED_SOURCES,
  useExternalReviewStats,
  operatorProofForTour,
  type ExternalReview,
} from '../../hooks/useExternalReviews'
import { useTourAvailability, useReviewableBookingForTour } from '../../hooks/useExpeditionBookings'
import { freeCancellationDateLabel } from '../../lib/cancellationLabel'
import { mapSupplierProfile } from '../../lib/supplierProfile'
import type { Tour } from '../../components/data'
import type { DayAvailability, DayAvailabilityInfo } from '../../lib/tourAvailability'

import SEO, { buildProductSchema, buildBreadcrumbSchema, buildItemListSchema, SITE_URL } from '../../components/SEO'
import { GHANA_TOUR_SEO } from './tourSeo'
import Breadcrumb from './Breadcrumb'
import TourImageGallery from './TourImageGallery'
import VideoModal from './VideoModal'
import TourHeader from './TourHeader'
import TourWeather from './TourWeather'
import TourQuickFacts from './TourQuickFacts'
import BookingWidget from './BookingWidget'
import RelatedTours from './RelatedTours'
import StickyNavHeader from './StickyNavHeader'
import { useBackNavigation } from '../../hooks/useBackNavigation'
import { useTourTrust } from '../../hooks/useTourTrust'

import TourDetailTabs from './TourDetailTabs'
import OverviewSection from './OverviewSection'
import DetailsSection, {
  buildIncludedExcludedContent,
  buildAboutContent,
  buildMeetingPickupContent,
  buildAccessibilityContent,
  buildCancellationContent,
  buildNotSuitableContent,
  buildNotAllowedContent,
  buildKnowBeforeContent,
} from './DetailsSection'
import TourItineraryPreview from './TourItineraryPreview'
import ReviewsSection from './ReviewsSection'
import SupplierSection from './SupplierSection'

import './TourDetailPage.css'
import TourDetailSkeleton from '../../components/tour-detail/TourDetailSkeleton'

/** Reviews rendered per "Load more" step (local + matched scraped cards). */
const REVIEW_PAGE_SIZE = 10

/** Scraped row → the shared card shape used by the carousel and the list. */
function mapExternalReviewCard(r: ExternalReview) {
  return {
    id: r.id,
    name: r.reviewerName,
    date: r.originalDate
      ? new Date(r.originalDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      : '',
    rating: r.rating,
    text: r.text,
    title: r.title || '',
    avatar: r.reviewerAvatar || undefined,
    bookingId: undefined as string | undefined,
    photos: undefined as string[] | undefined,
    supplierResponse: null,
    supplierResponseAt: null,
    valueForMoneyRating: null,
    guideRating: null,
    meetingRating: null,
    travelMonth: null,
    companions: undefined as string[] | undefined,
    source: r.source,
    externalUrl: r.tourUrl,
  }
}

export default function TourDetailPage() {
  const { t } = useTranslation()
  const tourDetailTabs = useMemo(() => [
    { key: 'overview', label: t('tourDetail.tabOverview') },
    { key: 'additional', label: t('tourDetail.additionalInformation') },
    { key: 'reviews', label: t('sections.reviews') },
    { key: 'supplier', label: t('tourDetail.supplier') },
  ], [t])
  const { tourId } = useParams<{ tourId: string }>()
  const navigate = useNavigate()
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist()
  const { addToContinuePlanning } = useContinuePlanning()
  const [activeTab, setActiveTab] = useState('overview')

  const { data: tour, isLoading, isError, isFetching } = useExpeditionTour(tourId)

  // GA4 `view_item`: the top of the ecommerce funnel. Fires once per tour id
  // (React's dev re-mount would otherwise double-count), and carries the
  // same item shape the backend reports for `purchase` so the per-product
  // funnel lines up. The price is the tour's from-price; when a tour has none
  // the event is still sent but without a price — never a fabricated 0.
  const viewedTourRef = useRef<string | null>(null)
  useEffect(() => {
    if (!tour?.id || viewedTourRef.current === tour.id) return
    viewedTourRef.current = tour.id
    // `price` is the tour's unit price; a tour without one is reported without
    // a price rather than as $0 (see ga4Ecommerce: unknown ≠ zero).
    const price = typeof tour.price === 'number' && tour.price > 0 ? tour.price : null
    trackViewItem({ id: tour.id, title: tour.title }, price)
  }, [tour?.id, tour?.title, tour?.price])
  const { data: reviewsData } = useExpeditionTourReviews(tourId, 1, 10, tour?.id)
  // Platform reviews (TripAdvisor / GetYourGuide / Google) whose scraped tour
  // title maps to this product via matchTourForTitle — shown alongside the
  // in-app reviews with the same card layouts. The 1.6 MB row dataset is only
  // fetched once the reviews tab is actually opened.
  const { reviews: externalMatchedReviews } = useTourExternalReviews(
    tour ? { title: tour.title, location: tour.location, supplierName: tour.supplierName } : null,
    activeTab === 'reviews',
  )
  // Official product totals (e.g. TripAdvisor "4.9 (595 reviews)") for the
  // matched scraped listings — used for the headline rating/count.
  const { products: externalMatchedProducts } = useTourExternalProducts(
    tour ? { title: tour.title, location: tour.location, supplierName: tour.supplierName } : null,
  )
  // Featured scraped rows for the Overview carousel, served from the slim
  // stats file — the full 1.6 MB row dataset stays gated behind the Reviews
  // tab (see `useTourExternalReviews` above).
  const { reviews: featuredExternalReviews } = useTourExternalFeaturedReviews(
    tour ? { title: tour.title, location: tour.location, supplierName: tour.supplierName } : null,
  )
  // Headline review stats = in-app reviews + the matched scraped TripAdvisor /
  // GetYourGuide product totals (falling back to counted rows when a product
  // header was not captured), so the numbers agree with the cards shown below.
  const combinedTourStats = useMemo(
    () => combineReviewStats(
      { rating: tour?.rating, reviewCount: tour?.reviewCount },
      externalMatchedReviews,
      aggregateProducts(externalMatchedProducts),
    ),
    [tour?.rating, tour?.reviewCount, externalMatchedReviews, externalMatchedProducts],
  )
  const { data: reviewableBookingId } = useReviewableBookingForTour(tourId)
  const { data: similarTours } = useSimilarTours(tourId)

  // Availability is fetched for the calendar month the widget is currently
  // showing (the backend caps the public window at 31 days). Refetching on
  // month navigation keeps blocked/full dates accurate instead of letting
  // them silently fall back to "available".
  const [availMonth, setAvailMonth] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const handleAvailabilityMonthChange = useCallback((year: number, month: number) => {
    setAvailMonth((prev) => (prev.year === year && prev.month === month ? prev : { year, month }))
  }, [])
  const availStart = useMemo(() => {
    const d = new Date(availMonth.year, availMonth.month, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }, [availMonth])
  const availEnd = useMemo(() => {
    const d = new Date(availMonth.year, availMonth.month + 1, 0)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }, [availMonth])
  const { data: availabilityCalendar, isFetching: availabilityLoading } = useTourAvailability(tourId, availStart, availEnd)

  const availabilityMap = useMemo(() => {
    const map = new Map<string, DayAvailability>()
    if (availabilityCalendar) {
      for (const day of availabilityCalendar) {
        // day.status already incorporates BLOCKED overrides (computeStatus
        // returns BLOCKED for a blocked date) plus the supplier day-limit
        // "limited" derivation in mapDay — never override it with the stored
        // override status, which reads AVAILABLE for a capacity-only override.
        map.set(day.date, day.status)
      }
    }
    return map
  }, [availabilityCalendar])

  const availabilityInfoMap = useMemo(() => {
    const map = new Map<string, DayAvailabilityInfo>()
    if (availabilityCalendar) {
      for (const day of availabilityCalendar) {
        map.set(day.date, day)
      }
    }
    return map
  }, [availabilityCalendar])

  const reviews = useMemo(() => reviewsData?.reviews || [], [reviewsData])
  const relatedTours = useMemo(() => similarTours || [], [similarTours])

  // ── Cross-vertical "explore" modules ──────────────────────────────────
  // "Places visited on this tour" (semantic first: the itinerary's stops
  // matched to our places, then only genuinely-near places as a small fill).
  // Mirrors the prerenderer's blocks in prerenderController so crawlers and
  // visitors receive the same internal links.
  const tourCity = tour?.city || tour?.location?.split(',')[0]?.trim() || ''
  const tourRegionRaw = tour?.region?.trim() || tour?.location?.split(',')[1]?.trim() || ''
  const tourRegionClean = tourRegionRaw.replace(/\s+Region$/i, '').trim()
  const tourRegion = /^(ghana|gh)$/i.test(tourRegionClean) ? '' : tourRegionClean
  const tourCoords =
    tour?.meetingPointLat != null && tour?.meetingPointLng != null
      ? { lat: tour.meetingPointLat, lng: tour.meetingPointLng }
      : null
  // No coords: scope the directory to the tour's region so we never surface
  // unrelated nationwide places (an Accra tour must not show Cape Coast).
  const tourPlacesQuery = usePlacesDirectory({
    limit: 100,
    region: tourCoords ? '' : tourRegion,
    position: tourCoords,
    enabled: Boolean(tour),
  })
  const tourRestaurantsQuery = useRestaurantVenues(
    tourCoords
      ? { lat: tourCoords.lat, lng: tourCoords.lng, radiusKm: 10, limit: 6 }
      : { city: tourCity || undefined, limit: 6 },
    { enabled: Boolean(tour) },
  )
  const tourExplorePlaces = useMemo(() => {
    const rows: PlaceSummary[] = (tourPlacesQuery.data?.rows ?? []).filter((row) => row.slug)
    const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    const tourCityNorm = norm(tourCity)
    const tourRegionNorm = norm(tourRegion)
    const tourLocationNorm = norm(tour?.location || '')
    const kmBetween = (a: { lat: number; lng: number }, lat: number, lng: number) => {
      const toRad = (n: number) => (n * Math.PI) / 180
      const dLat = toRad(lat - a.lat)
      const dLng = toRad(lng - a.lng)
      const s =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.lat)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2
      return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s))
    }
    const distanceKmOf = (row: PlaceSummary): number | null => {
      if (typeof row.distanceKm === 'number' && Number.isFinite(row.distanceKm)) return row.distanceKm
      if (tourCoords && row.lat != null && row.lng != null) return kmBetween(tourCoords, row.lat, row.lng)
      return null
    }
    const sameArea = (row: PlaceSummary) => {
      const city = norm(row.city || '')
      const region = norm(row.region || '')
      // Match on the tour's city/region fields, and also against the full
      // location string (handles "Accra, Greater Accra Region, Ghana" style
      // locations where the parsed city token is a district name).
      const haystack = ` ${tourCityNorm} ${tourRegionNorm} ${tourLocationNorm} `.replace(/\s+/g, ' ')
      const hasToken = (needle: string) => needle.length >= 3 && haystack.includes(` ${needle} `)
      if (city && hasToken(city)) return true
      if (region && tourRegionNorm && region === tourRegionNorm) return true
      if (region && tourLocationNorm && hasToken(region)) return true
      return false
    }

    const stops = (tour?.itinerary ?? [])
      .map((stop) => stop.locationName || stop.title || '')
      .map(norm)
      .filter(Boolean)
    const matched: PlaceSummary[] = []
    for (const stop of stops) {
      const hit = rows.find((row) => {
        const name = norm(row.name)
        return name === stop || (stop.length > 3 && (name.includes(stop) || stop.includes(name)))
      })
      if (hit && !matched.some((m) => m.slug === hit.slug)) matched.push(hit)
    }

    // Fill only with places that are genuinely near this tour — never the
    // nationwide catalogue. With coords: within 60 km. Without coords: same
    // city/region only. Rows with no usable location signal are dropped.
    const NEAR_KM = 60
    const fill = rows
      .filter((row) => !matched.some((m) => m.slug === row.slug))
      .map((row) => ({ row, km: distanceKmOf(row) }))
      .filter(({ row, km }) => (km != null ? km <= NEAR_KM : sameArea(row)))
      .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || a.row.name.localeCompare(b.row.name))
      .map(({ row }) => row)

    return { items: [...matched, ...fill].slice(0, 6), matchedCount: matched.length }
  }, [tourPlacesQuery.data, tour, tourCity, tourRegion, tourCoords?.lat, tourCoords?.lng])
  const tourExploreRestaurants: RestaurantVenue[] = tourRestaurantsQuery.data?.pages?.[0]?.venues ?? []

  const mergedImages = useMemo(() => {
    const seen = new Set<string>()
    const all = [
      ...(tour?.images || []),
    ]
    return all.filter((url) => {
      const key = String(url || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '')
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [tour?.images])

  // Photos travellers attached to their reviews — the album modal's
  // "Traveller" category, next to the operator's own photos.
  const travellerPhotos = useMemo(() => {
    const seen = new Set<string>()
    const rows: string[] = []
    for (const review of reviews) {
      for (const photo of review.photos ?? []) {
        const key = String(photo).toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '')
        if (!key || seen.has(key)) continue
        seen.add(key)
        rows.push(photo)
      }
    }
    return rows
  }, [reviews])

  useEffect(() => {
    if (tour) {
      addToContinuePlanning(toContinuePlanningItem({
        id: tour.id,
        title: tour.title,
        location: tour.location,
        image: mergedImages[0] || '',
        photos: mergedImages,
        price: `$${tour.price}`,
        rating: String(tour.rating),
        reviews: tour.reviewCount,
        duration: tour.duration,
        features: tour.highlights?.length ? tour.highlights.slice(0, 4).join(' · ') : '',
        source: tour.bookingFlow === 'EXTERNAL' ? 'travio-africa' as const : 'expedition-go' as const,
        externalUrl: tour.externalUrl || undefined,
        category: tour.category,
        difficulty: tour.difficulty,
        cancellationPolicy: tour.cancellationPolicy,
        pickupIncluded: tour.pickupIncluded,
        meetingMode: tour.meetingMode,
        languages: tour.languages,
        slug: tour.slug,
        // Required by useCombinedTourStats to match this operator's scraped
        // TripAdvisor/GetYourGuide listings. Without it the continue-planning
        // card falls back to the raw in-app count (0 for most live tours).
        supplierName: tour.supplierName,
        specialOffers: tour.specialOffers,
      } as Tour))
    }
  }, [tour, addToContinuePlanning, mergedImages])

  // Mobile sticky-title behaviour: once the page title scrolls out of view the
  // tour title sticks to the top (below the navbar); when the detail tabs reach
  // the top they stick instead, so the title bar steps aside.
  const [showStickyTitle, setShowStickyTitle] = useState(false)
  // True once the section tabs bar has reached its sticky position and is
  // holding the top of the viewport. The tabs bar is `position: sticky` at every
  // breakpoint, so this is not mobile-gated.
  const [tabsStuck, setTabsStuck] = useState(false)

  // One history-aware "back" for the whole page: the hero overlay, the desktop
  // breadcrumb, the mobile title bar and the sticky tabs bar all use it, so they
  // behave identically. Falls back to the tours index when there is no in-app
  // history (direct link, share, new tab) rather than dumping the user out of
  // the site.
  const handleBack = useBackNavigation('/tours')
  useEffect(() => {
    // Synchronous (not rAF-throttled): iOS Safari pauses rAF during momentum
    // scrolling, which would delay the sticky title until the scroll stops.
    // Writes only happen when a boolean actually changes.
    // Matches `.tour-detail-tabs`'s CSS sticky offset: the navbar plus the
    // preview banner when one is present.
    const stickyTop = () => {
      const rootStyle = getComputedStyle(document.documentElement)
      const navbar = Number.parseFloat(rootStyle.getPropertyValue('--navbar-offset')) || 64
      const banner = Number.parseFloat(rootStyle.getPropertyValue('--preview-banner-height')) || 0
      return navbar + banner
    }
    let lastShow = false
    let lastStuck = false
    const computeStickyState = () => {
      const tabs = document.querySelector<HTMLElement>('.tour-detail-tabs')
      const tabsReached = tabs ? tabs.getBoundingClientRect().top <= stickyTop() + 1 : false
      if (tabsReached !== lastStuck) {
        lastStuck = tabsReached
        setTabsStuck(tabsReached)
      }

      // The title bar exists only below 1024px, and only while the title is
      // off-screen but the tabs haven't taken over yet.
      let next = false
      if (window.innerWidth < 1024) {
        const header = document.querySelector<HTMLElement>('.tour-header-new')
        if (header) {
          next = header.getBoundingClientRect().bottom <= stickyTop() + 1 && !tabsReached
        }
      }
      if (next !== lastShow) {
        lastShow = next
        setShowStickyTitle(next)
      }
    }
    computeStickyState()
    window.addEventListener('scroll', computeStickyState, { passive: true })
    window.addEventListener('resize', computeStickyState)
    return () => {
      window.removeEventListener('scroll', computeStickyState)
      window.removeEventListener('resize', computeStickyState)
    }
  }, [])

  const pricingRef = useRef<HTMLDivElement>(null)
  const galleryRef = useRef<HTMLDivElement>(null)
  const reviewsRef = useRef<HTMLDivElement>(null)
  const headerRowRef = useRef<HTMLDivElement>(null)

  // The album modal's "Check availability" pill hands the visitor straight to
  // the booking card (the same target MobileStickyBar's CTA aims at).
  const scrollToBooking = useCallback(() => {
    const el = pricingRef.current
    if (!el) return
    const navbar = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--navbar-offset'),
    ) || 64
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - navbar - 16,
      behavior: 'smooth',
    })
  }, [])

  // Match the weather widget's height to the Reviews / Destination / Host
  // info card in the other column. The card height varies with viewport,
  // locale and how many trust cues render, so observe it instead of guessing.
  const [infoRowHeight, setInfoRowHeight] = useState<number | null>(null)
  useEffect(() => {
    const row = headerRowRef.current
    const infoRow = row?.querySelector<HTMLElement>('.tour-header-info-row')
    if (!infoRow) return
    const measure = () => {
      const measured = Math.round(infoRow.getBoundingClientRect().height)
      if (measured > 0) setInfoRowHeight(measured)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(infoRow)
    return () => observer.disconnect()
  }, [tour?.id])

  // Height of the booking card, published as `--tour-hero-height` so the photo
  // mosaic beside it can match it and the two columns finish on the same line.
  // The gallery must never overhang the card, so:
  //   - the first measurement of a tour always applies (initial alignment),
  //   - a shrink applies immediately, even while the gallery is on screen —
  //     otherwise a card that collapsed after the baseline (availability rows,
  //     closed calendar, shorter tour) leaves the mosaic hanging below it,
  //   - growth is deferred while the gallery is visible: the card changes
  //     height several times during a date/traveler selection (slot line,
  //     pricing spinner → quote → "price updated" note) and applying those
  //     live would bounce the mosaic and make every tile re-crop mid-interaction,
  //   - leaving the viewport forces a full re-sync, so the columns are already
  //     aligned again when the gallery scrolls back.
  const [heroHeight, setHeroHeight] = useState<number | null>(null)
  const galleryVisibleRef = useRef(false)
  const heroSyncedRef = useRef(false)

  const applyHeroHeight = useCallback((measured: number, force = false) => {
    heroSyncedRef.current = true
    setHeroHeight((prev) => {
      if (prev === measured) return prev
      if (!force && prev != null && galleryVisibleRef.current && measured > prev) return prev
      return measured
    })
  }, [])

  const measureHeroHeight = useCallback((force = false) => {
    const el = pricingRef.current
    if (!el) return
    const measured = Math.round(el.getBoundingClientRect().height)
    // Ignore zero/negative measurements while the card is still mounting.
    if (measured <= 0) return
    applyHeroHeight(measured, force)
  }, [applyHeroHeight])

  useEffect(() => {
    const el = pricingRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    // A fresh tour (or the initial mount) starts a new sync: its first
    // measurement becomes the baseline even while the gallery is visible.
    heroSyncedRef.current = false
    const observer = new ResizeObserver(() => {
      measureHeroHeight(!heroSyncedRef.current)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [isLoading, tour?.id, measureHeroHeight])

  useEffect(() => {
    const el = galleryRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      galleryVisibleRef.current = entry.isIntersecting
      // Just scrolled past the gallery: apply whatever the card height became
      // while growth was deferred, so the resize happens off-screen.
      if (!entry.isIntersecting) measureHeroHeight(true)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [isLoading, tour?.id, measureHeroHeight])

  const [reviewDetail, setReviewDetail] = useState<{ name: string; date: string; rating: number; text: string } | null>(null)
  const [isWriteReviewOpen, setIsWriteReviewOpen] = useState(false)
  const [videoOpen, setVideoOpen] = useState(false)
  const [reviewStarFilter, setReviewStarFilter] = useState<number | null>(null)
  const [supplierInfoOpen, setSupplierInfoOpen] = useState(true)
  // Review list pagination: render one page at a time so a product with
  // hundreds of matched scraped reviews never mounts them all at once.
  const [reviewVisibleCount, setReviewVisibleCount] = useState(REVIEW_PAGE_SIZE)
  const [isMobile, setIsMobile] = useState(false)
  const [widgetSelectedDate, setWidgetSelectedDate] = useState<Date | null>(null)

  const createReview = useCreateReview()

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)')
    window.setTimeout(() => setIsMobile(mq.matches), 0)
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    window.setTimeout(() => setActiveTab('overview'), 0)
    window.setTimeout(() => setReviewStarFilter(null), 0)
  }, [tourId])

  const isExternal = tour?.bookingFlow === 'EXTERNAL'
  // Trust facts (Sprint 1): verified reviews + last-7-day bookings. Resolved
  // by id or slug and deliberately non-blocking — a failed fetch just leaves
  // the header without those two cues.
  const { data: tourTrust } = useTourTrust(tourId || tour?.id)
  const selectedTourTitle = tour?.title || ''
  // Local (in-app) stats, kept separate so wishlist/continue-planning storage
  // stays canonical — cards re-combine on display, so storing combined values
  // here would double-count the scraped reviews.
  const localTourRating = tour?.rating || 0
  const localTourReviews = tour?.reviewCount || 0
  const selectedTourRating = combinedTourStats.rating
  const selectedTourReviews = combinedTourStats.reviewCount
  // The operator's 1,204 marketplace reviews belong to the listings declared
  // in reviewListingTours.json. `operatorProofForTour` returns those totals
  // only when this tour is one of those listings, its host is the scraped
  // operator, and the tour has no reviews of its own to show.
  const { data: operatorStats } = useExternalReviewStats()
  const operatorProof = useMemo(
    () => operatorProofForTour(tour, selectedTourReviews, operatorStats, externalMatchedProducts.length > 0),
    [tour, selectedTourReviews, operatorStats, externalMatchedProducts.length],
  )
  // The URL param may be an id, a slug, or /{id}/{slug} — the id is the
  // identity and the slug decorative, so a stale-slug link still resolves.
  // Links that want the readable form use the fetched tour's own slug.
  const slug = tour?.slug || tourId || ''
  // Canonical path for this tour: current id + current slug, so a visit via an
  // out-of-date slug canonicalises to the authoritative URL.
  const tourPath = tour?.id && tour?.slug
    ? `/tour/${encodeURIComponent(tour.id)}/${encodeURIComponent(tour.slug)}`
    : `/tour/${encodeURIComponent(tour?.id || tour?.slug || tourId || '')}`

  const wishlistItemId = tour?.id || selectedTourTitle
  const isFavorited = isInWishlist(wishlistItemId)

  const handleWishlistToggle = (suppressRemoveToast = false) => {
    if (isFavorited) {
      removeFromWishlist(wishlistItemId)
      if (!isMobile && !suppressRemoveToast) toast.success(t('common.removedFromWishlist'))
    } else {
      addToWishlist({
        id: wishlistItemId,
        tourId: tour?.id || undefined,
        title: selectedTourTitle,
        location: tour?.location || '',
        price: tour?.price || 0,
        duration: tour?.duration || '',
        category: tour?.category || undefined,
        // Same highlight line the card shows, so the saved card keeps it.
        features: tour?.highlights?.length ? tour.highlights.slice(0, 4).join(' · ') : '',
        imageUrl: mergedImages[0] || '',
        photos: mergedImages.length > 0 ? mergedImages : undefined,
        rating: localTourRating,
        reviewCount: localTourReviews,
        addedDate: new Date().toISOString(),
        source: isExternal ? 'travio-africa' : 'expedition-go',
        externalUrl: tour?.externalUrl || undefined,
        slug: tour?.slug || undefined,
        supplierName: tour?.supplierName || undefined,
        languages: tour?.languages,
        difficulty: tour?.difficulty,
        cancellationPolicy: tour?.cancellationPolicy,
        pickupIncluded: tour?.pickupIncluded,
        accommodationIncluded: tour?.accommodationIncluded,
        meetingMode: tour?.meetingMode,
        // Captured so the wishlist card keeps the promo badge/price; the
        // wishlist page re-checks these against their date window and
        // refreshes them from the live offers list.
        specialOffers: tour?.specialOffers,
      })
      toast.success(t('common.addedToWishlist'))
    }
  }

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: selectedTourTitle, url: window.location.href })
      } else {
        await navigator.clipboard?.writeText(window.location.href)
      }
    } catch { /* ignore */ }
  }

  const handleWriteReview = () => {
    if (!reviewableBookingId) {
      toast.error(t('reviews.noCompletedBookingToReview', {
        defaultValue: 'You can only review this tour after completing a booking for it.',
      }))
      return
    }
    navigate(`/review/${encodeURIComponent(slug)}`, {
      state: {
        returnTo: `${tourPath}#reviews`,
        bookingId: reviewableBookingId,
        tour: {
          title: selectedTourTitle,
          slug,
          rating: localTourRating,
          reviews: localTourReviews,
          duration: tour?.duration || '',
          price: tour?.price || 0,
          image: mergedImages[0],
          images: mergedImages.slice(0, 5),
          location: tour?.location || 'Accra, Ghana',
          tourId: tour?.id || '',
          supplierName: tour?.supplierName || 'Expedition-Go Tours Ltd',
          supplierLogo: tour?.supplierPhoto || '',
        },
      },
    })
  }

  // Scrolls so the (sticky) tabs sit right below the navbar and the new tab's
  // content starts at the top of the viewport.
  const scrollTabContentIntoView = () => {
    const tabsEl = document.querySelector<HTMLElement>('.tour-detail-tabs')
    const contentEl = document.querySelector<HTMLElement>('.tour-detail-tab-content')
    if (!tabsEl || !contentEl) return
    // Place the tab content right below the sticky tabs (tabs stick at the
    // navbar offset), regardless of how far down the page was scrolled.
    const tabsHeight = tabsEl.offsetHeight
    const contentTop = contentEl.getBoundingClientRect().top + window.scrollY
    const rootStyle = getComputedStyle(document.documentElement)
    const navbar = Number.parseFloat(rootStyle.getPropertyValue('--navbar-offset')) || 64
    const banner = Number.parseFloat(rootStyle.getPropertyValue('--preview-banner-height')) || 0
    window.scrollTo({ top: contentTop - tabsHeight - navbar - banner, behavior: 'smooth' })
  }

  const handleTabChange = (tab: string) => {
    setActiveTab(tab)
    scrollTabContentIntoView()
  }

  const handleReviewsTab = () => handleTabChange('reviews')

  const loadMoreReviews = () => {
    setReviewVisibleCount((count) => count + REVIEW_PAGE_SIZE)
  }

  const allReviewCards = useMemo(() => {
    return reviews.map((r) => ({
      id: r.id,
      name: r.author,
      tag: t('reviews.traveler'),
      date: new Date(r.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      rating: r.rating,
      text: r.content,
      title: r.title,
      avatar: r.avatar,
      bookingId: r.bookingId,
      photos: r.photos,
      supplierResponse: r.supplierResponse,
      supplierResponseAt: r.supplierResponseAt,
      valueForMoneyRating: r.valueForMoneyRating,
      guideRating: r.guideRating,
      meetingRating: r.meetingRating,
      travelMonth: r.travelMonth,
      companions: r.companions,
    }))
  }, [reviews, t])

  // External reviews projected into the same card shape as in-app ones so the
  // "What Travellers are Saying" list renders them with the internal card
  // layout (plus a source badge).
  const externalReviewCards = useMemo(
    () => externalMatchedReviews.map(mapExternalReviewCard),
    [externalMatchedReviews],
  )

  // The Overview carousel gets the same card shape from the slim per-product
  // featured slices, so real reviews render on first paint without the full
  // row dataset.
  const featuredExternalReviewCards = useMemo(
    () => featuredExternalReviews.map(mapExternalReviewCard),
    [featuredExternalReviews],
  )

  const filteredReviewCards = useMemo(() => {
    return [...allReviewCards, ...externalReviewCards].filter((r) => {
      if (reviewStarFilter !== null && r.rating !== reviewStarFilter) return false
      return true
    })
  }, [allReviewCards, externalReviewCards, reviewStarFilter])

  // "With photos" quick filter (GetYourGuide pattern). Filters the star-filtered
  // set so the two chips compose; only surfaces when some loaded review has photos.
  const [reviewPhotosOnly, setReviewPhotosOnly] = useState(false)
  const photoReviewCount = useMemo(
    () => filteredReviewCards.filter((r) => (r.photos?.length ?? 0) > 0).length,
    [filteredReviewCards],
  )
  const photoFilteredReviewCards = useMemo(() => {
    if (!reviewPhotosOnly) return filteredReviewCards
    return filteredReviewCards.filter((r) => (r.photos?.length ?? 0) > 0)
  }, [filteredReviewCards, reviewPhotosOnly])

  // Reset back to the first page whenever a filter changes (render-phase state
  // adjustment — the linter-approved way to sync state to a derived change).
  const reviewFilterKey = `${reviewStarFilter}|${reviewPhotosOnly}`
  const [prevReviewFilterKey, setPrevReviewFilterKey] = useState(reviewFilterKey)
  if (reviewFilterKey !== prevReviewFilterKey) {
    setPrevReviewFilterKey(reviewFilterKey)
    setReviewVisibleCount(REVIEW_PAGE_SIZE)
  }

  const visibleReviewCards = photoFilteredReviewCards.slice(0, reviewVisibleCount)
  const hasMoreReviews = photoFilteredReviewCards.length > reviewVisibleCount

  const reviewBreakdown = useMemo(() => {
    const labels = [
      { label: t('reviews.starsCount', { count: 5 }), stars: 5 },
      { label: t('reviews.starsCount', { count: 4 }), stars: 4 },
      { label: t('reviews.starsCount', { count: 3 }), stars: 3 },
      { label: t('reviews.starsCount', { count: 2 }), stars: 2 },
      { label: t('reviews.starsCount', { count: 1 }), stars: 1 },
    ]
    // In-app reviews: only the first page is loaded, so scale the loaded star
    // counts to the tour's real total — otherwise the bars under-count the
    // local part of the headline.
    const localWeights: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    allReviewCards.forEach((r) => { if (localWeights[r.rating] !== undefined) localWeights[r.rating]++ })
    const localDistribution = localTourReviews > 0 &&
      Object.values(localWeights).some(Boolean) &&
      localTourReviews !== allReviewCards.length
      ? scaleDistribution(localWeights, localTourReviews)
      : localWeights

    // Scraped products contribute official totals (their distribution when the
    // platform exposes one, otherwise their sampled rows scaled to the total),
    // so the bars always reconcile with the headline count.
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    const officialDistribution = aggregateResolvedDistribution(externalMatchedProducts)
    if (officialDistribution) {
      for (const star of [5, 4, 3, 2, 1]) {
        counts[star] = localDistribution[star] + (officialDistribution[star] ?? 0)
      }
    } else {
      for (const star of [5, 4, 3, 2, 1]) counts[star] = localDistribution[star]
      externalReviewCards
        .filter((r) => r.source && COUNTED_SOURCES.includes(r.source))
        .forEach((r) => { if (counts[r.rating] !== undefined) counts[r.rating]++ })
    }

    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1
    return labels.map((item) => ({
      ...item,
      count: counts[item.stars],
      percentage: Math.round((counts[item.stars] / total) * 100),
    }))
  }, [allReviewCards, externalReviewCards, externalMatchedProducts, localTourReviews, t])

  const difficultyColorMap = useMemo<Record<string, string>>(() => ({
    'Easy': '#22c55e',
    'Moderate': '#f59e0b',
    'Challenging': '#ef4444',
    'Strenuous': '#dc2626',
    'Hard': '#ef4444',
    'Extreme': '#dc2626',
    'Expert': '#dc2626',
  }), [])

  const tourQuickFacts = useMemo(() => {
    // Reusable badge renderer — used for every Yes/No style quick fact so
    // unselected facts still show up (in red) instead of disappearing.
    const yesNoBadge = (isYes: boolean, yesLabel: string, noLabel: string) => (
      <span
        className="difficulty-grid-badge"
        style={isYes ? { backgroundColor: '#17923715', color: '#179237' } : { backgroundColor: '#ef444415', color: '#ef4444' }}
      >
        {isYes ? yesLabel : noLabel}
      </span>
    )

    // Difficulty is dynamic per tour — show the value when set, otherwise
    // fall back to a neutral "Not specified" state so the fact still renders.
    const rawDifficulty = tour?.difficulty?.trim()
    const diffLabel = rawDifficulty
      ? rawDifficulty.charAt(0).toUpperCase() + rawDifficulty.slice(1).toLowerCase()
      : ''
    const diffColor = diffLabel ? (difficultyColorMap[diffLabel] ?? '#6b7280') : '#9ca3af'

    // Skip-the-line feature is dynamic per tour (productContent.options[].skipTheLine).
    const skipTheLineLabel = (value: string): string => {
      switch (value) {
        case 'skip_tickets':
          return t('tourDetail.skipTheLineTickets')
        case 'express_security':
          return t('tourDetail.skipTheLineSecurity')
        case 'express_elevators':
          return t('tourDetail.skipTheLineElevators')
        case 'separate_entrance':
        default:
          return t('tourDetail.skipTheLine')
      }
    }
    const hasSkipTheLine = !!tour?.skipTheLine && tour.skipTheLine !== 'none'

    // Languages are dynamic per tour (productContent.writingLanguage + option languages).
    const languagesLabel = tour?.languages?.length
      ? tour.languages.join(', ')
      : t('tourDetail.guideLanguage')

    // Whether the itinerary spans multiple days (any stop assigned to a day
    // beyond the first). Overnight accommodation is only meaningful on such
    // itineraries, so the "Accommodation included" fact is gated on this.
    const isItineraryMultiDay = Array.isArray(tour?.itinerary)
      && tour.itinerary.some((stop) => (stop.day || 1) > 1)

    // Cancellation policy is dynamic per tour (bookingAndTickets.cancellationPolicy).
    // Supplier choices: "Standard" (free cancellation) vs "All sales final" (non-refundable).
    // Once the traveller picks a date in the booking widget, windowed free-cancellation
    // policies render with the concrete cutoff date (e.g. "before Aug 21st (local time)").
    const cancellationLabel = freeCancellationDateLabel(
      tour?.cancellationPolicy || t('tourDetail.cancellationDefault'),
      widgetSelectedDate ? widgetSelectedDate.toISOString().slice(0, 10) : '',
    )
    const isNonRefundableCancellation = /non[- ]?refundable|no refunds?|all sales final/i.test(cancellationLabel)

    // Food & drinks: build a descriptive label from meals / dietary options
    // (Step07 in the supplier product builder) when included, otherwise
    // render a clear "No" badge instead of hiding the fact.
    const foodIncluded = !!tour?.foodProvided
    const drinksIncluded = !!tour?.drinksIncluded
    const foodOrDrinksIncluded = foodIncluded || drinksIncluded
    const meals = tour?.meals || []
    const dietaryOptions = tour?.dietaryOptions || []
    // The badge itself should surface the actual meal option(s) the
    // supplier selected (e.g. "Breakfast, Lunch"), not a generic "Yes" —
    // same treatment as the Skip the line fact showing its chosen option.
    const mealTypesLabel = Array.from(new Set(meals.map((m) => m.type).filter(Boolean))).join(', ')
    const foodDrinkBadgeLabel = [
      foodIncluded && mealTypesLabel ? mealTypesLabel : (foodIncluded ? t('tourDetail.foodIncluded') : ''),
      drinksIncluded ? t('tourDetail.drinksIncluded') : '',
    ].filter(Boolean).join(' + ')
    const foodDrinkDescParts = [
      dietaryOptions.length ? t('tourDetail.dietaryOptionsSupported', { options: dietaryOptions.join(', ') }) : '',
    ].filter(Boolean)

    // Guide label — reflects the exact guide type the supplier selected in
    // the product builder's Guide information step: self-guided, tour guide,
    // host or greeter, instructor, or driver. "greeter" is a legacy alias.
    const guideLabel = (() => {
      switch (tour?.guideType) {
        case 'self-guided': return t('tourDetail.guideTypes.selfGuided')
        case 'tour-guide': return t('tourDetail.guideTypes.tourGuide')
        case 'driver': return t('tourDetail.guideTypes.driver')
        case 'instructor': return t('tourDetail.guideTypes.instructor')
        case 'host':
        case 'greeter': return t('tourDetail.guideTypes.host')
        default: return t('tourDetail.guideTypes.tourGuide')
      }
    })()

    // Private vs group experience — sourced from productContent.isPrivateActivity.
    const isPrivateExperience = !!tour?.isPrivateActivity

    return [
      // 1. Language — always shown, green accent since a language is always available.
      {
        icon: Globe,
        title: t('tourDetail.languages'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.languages')}</p>
            <span className="difficulty-grid-badge" style={{ backgroundColor: '#17923715', color: '#179237' }}>
              {languagesLabel}
            </span>
          </>
        ),
      },

      // 2. Duration — always shown, green accent when a real duration is set.
      {
        icon: Clock,
        title: t('tourDetail.duration'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.duration')}</p>
            {tour?.duration
              ? (
                <span className="difficulty-grid-badge" style={{ backgroundColor: '#17923715', color: '#179237' }}>
                  {tour.duration}
                </span>
              )
              : <p className="tour-quick-fact-desc">{t('tourDetail.checkAvailabilityDesc')}</p>}
          </>
        ),
      },

      // 3. Difficulty — always shown, neutral badge if not specified.
      {
        icon: Gauge,
        title: t('tourInfo.difficulty'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourInfo.difficulty')}</p>
            <span
              className="difficulty-grid-badge"
              style={{ backgroundColor: `${diffColor}15`, color: diffColor }}
            >
              {diffLabel || t('tourInfo.notSpecified', { defaultValue: 'Not specified' })}
            </span>
          </>
        ),
      },

      // 4. Pickup included — always shown, red "No" if not selected.
      {
        icon: Bus,
        title: t('tourDetail.pickupIncluded'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.pickupIncluded')}</p>
            {tour?.pickupIncluded
              ? yesNoBadge(true, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))
              : yesNoBadge(false, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
          </>
        ),
      },

      // 5. Guide information — always shown, title is fixed, content is
      // just the single selected guide type (e.g. "Tour guide").
      {
        icon: User,
        title: t('tourDetail.guideInformation'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.guideInformation')}</p>
            <span
              className="difficulty-grid-badge"
              style={{ backgroundColor: '#17923715', color: '#179237' }}
            >
              {guideLabel}
            </span>
          </>
        ),
      },

      // 6. Instant confirmation — Step 12 Options (bookingAndTickets.
      // instantConfirmation). Defaults to instant; an explicit false means the
      // operator reviews and confirms the booking manually.
      {
        icon: Zap,
        title: t('tourDetail.instantConfirmation'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">
              {tour?.instantConfirmation === false
                ? t('tourDetail.manualConfirmation')
                : t('tourDetail.instantConfirmation')}
            </p>
            {yesNoBadge(tour?.instantConfirmation !== false, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
          </>
        ),
      },

      // 7. Private experience — sourced from productContent.isPrivateActivity.
      {
        icon: isPrivateExperience ? Users : UserCheck,
        title: isPrivateExperience ? t('tourDetail.privateExperience') : t('tourDetail.groupExperience'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.privateExperience')}</p>
            {yesNoBadge(isPrivateExperience, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
          </>
        ),
      },

      // 8. Skip the line — always shown, red "No" when not offered.
      {
        icon: UserCheck,
        title: t('tourDetail.skipTheLineTitle'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.skipTheLineTitle')}</p>
            {hasSkipTheLine
              ? yesNoBadge(true, skipTheLineLabel(tour!.skipTheLine as string), t('tourDetail.noLabel'))
              : yesNoBadge(false, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
          </>
        ),
      },

      // 8. Cancellation policy — always shown; green when travellers can
      // cancel free, red when the supplier chose "All sales final".
      {
        icon: CalendarCheck,
        title: t('tourDetail.cancellationPolicy'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.cancellationPolicy')}</p>
            <span
              className="difficulty-grid-badge"
              style={isNonRefundableCancellation
                ? { backgroundColor: '#ef444415', color: '#ef4444' }
                : { backgroundColor: '#17923715', color: '#179237' }}
            >
              {cancellationLabel}
            </span>
          </>
        ),
      },

      // 9. Food and drinks included — badge shows the actual selected
      // option(s) (e.g. "Breakfast, Lunch" or "Breakfast + Drinks
      // included"), same treatment as Skip the line. Red "No" only when
      // nothing was selected in Step 07 of the supplier product builder.
      {
        icon: foodIncluded ? Utensils : CupSoda,
        title: t('tourDetail.foodAndDrinksIncluded'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.foodAndDrinksIncluded')}</p>
            {foodOrDrinksIncluded
              ? yesNoBadge(true, foodDrinkBadgeLabel || t('tourDetail.yesLabel'), t('tourDetail.noLabel'))
              : yesNoBadge(false, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
            {foodOrDrinksIncluded && foodDrinkDescParts.length > 0 && (
              <p className="tour-quick-fact-desc">{foodDrinkDescParts.join(' · ')}</p>
            )}
          </>
        ),
      },

      // 10. Wheelchair accessible — always shown, red "No" if not selected.
      {
        icon: Accessibility,
        title: t('tourDetail.wheelchairAccessible'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.wheelchairAccessible')}</p>
            {yesNoBadge(!!tour?.wheelchairAccessible, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
          </>
        ),
      },

      // 11. WiFi available — sourced from productContent.wifiIncluded (Step 11
      // "Extra information" of the supplier product builder, "Is WiFi or
      // internet included?"). Always shown with a red "No" when not offered.
      {
        icon: Wifi,
        title: t('tourDetail.wifiAvailable', { defaultValue: 'WiFi available' }),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.wifiAvailable', { defaultValue: 'WiFi available' })}</p>
            {yesNoBadge(!!tour?.wifiIncluded, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
          </>
        ),
      },

      // 12. Pets allowed — always shown, red "No" if not selected.
      {
        icon: PawPrint,
        title: t('tourDetail.petsAllowed'),
        desc: null,
        renderValue: () => (
          <>
            <p className="tour-quick-fact-title">{t('tourDetail.petsAllowed')}</p>
            {yesNoBadge(!!tour?.petFriendly, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
          </>
        ),
      },

      // 13. Accommodation included — sourced from
      // categorization.accommodationIncluded (Step 02 of the supplier
      // product builder, "Is accommodation included?"). Only shown when the
      // itinerary is actually multi-day (a stop assigned to a day beyond the
      // first), so overnight accommodation isn't claimed for tours whose
      // itinerary has no overnight stops; red "No" when not offered.
      ...(isItineraryMultiDay
        ? [{
            icon: BedDouble,
            title: t('tourDetail.accommodationIncluded'),
            desc: null,
            renderValue: () => (
              <>
                <p className="tour-quick-fact-title">{t('tourDetail.accommodationIncluded')}</p>
                {yesNoBadge(!!tour?.accommodationIncluded, t('tourDetail.yesLabel'), t('tourDetail.noLabel'))}
              </>
            ),
          }]
        : []),
    ]
  }, [
    t, tour, difficultyColorMap, widgetSelectedDate,
  ])

  // Short teaser shown right after the gallery (GetYourGuide-style), no heading.
  const shortDescriptionText = useMemo(() => {
    if (tour?.shortDescription) return tour.shortDescription
    if (!tour?.description) return ''
    return tour.description.length > 250
      ? tour.description.slice(0, 250) + '...'
      : tour.description
  }, [tour])

  const highlights = tour?.highlights || []
  const cancellationPolicy = tour?.cancellationPolicy || t('tourDetail.fallbackCancellation')

  const descriptionSteps = useMemo(() => {
    const desc = tour?.description
    if (!desc) return []
    return [{
      title: t('tourDetail.fullDescription'),
      body: buildAboutContent(desc),
    }]
  }, [tour?.description, t])

  const additionalInfoSections = useMemo(() => [
    {
      key: 'notSuitable',
      title: t('tourDetail.notSuitableFor'),
      content: buildNotSuitableContent(tour?.notSuitableFor || []),
    },
    {
      key: 'notAllowed',
      title: t('tourDetail.notAllowed'),
      content: buildNotAllowedContent(tour?.notAllowed || []),
    },
    {
      key: 'knowBefore',
      title: t('tourDetail.knowBeforeYouGo'),
      content: buildKnowBeforeContent(tour?.additionalInfo || ''),
    },
    {
      key: 'pickup',
      title: t('tourDetail.meetingPickup'),
      content: buildMeetingPickupContent(tour),
    },
    {
      key: 'accessibility',
      title: t('tourDetail.accessibility'),
      content: buildAccessibilityContent('', '', ''),
    },
    {
      key: 'policy',
      title: t('tourDetail.cancellationPolicy'),
      content: buildCancellationContent(undefined, cancellationPolicy),
    },
  ], [t, cancellationPolicy, tour])

  const supplierData = useMemo(() => {
    const mapped = mapSupplierProfile({
      supplier: tour?.supplierProfile,
      fallback: {
        name: tour?.supplierName || 'Expedition-Go Tours Ltd',
        logo: tour?.supplierPhoto || '',
        description: tour?.supplierName ? t('tourDetail.supplierDescription', { name: tour.supplierName }) : null,
        rating: tour?.rating,
      },
    })
    return {
      supplierId: mapped.supplierId,
      name: mapped.name || tour?.supplierName || 'Expedition-Go Tours Ltd',
      logo: mapped.logo || tour?.supplierPhoto || '',
      description: mapped.description || (tour?.supplierName ? t('tourDetail.supplierDescription', { name: tour.supplierName }) : ''),
      rating: mapped.rating ?? (tour?.rating ?? null),
      email: mapped.email || '',
      verified: mapped.verified,
      supplierType: mapped.supplierType,
    }
  }, [tour, t])

  // Authoritative supplier tour total for the "N tours" label. Left undefined
  // while in flight so the header omits the count instead of borrowing a number
  // from an unrelated row.
  const { data: supplierTourCount } = useSupplierTourCount(supplierData?.supplierId)

  // The supplier's own tours, excluding the tour being viewed. This used to be
  // aliased to `relatedTours` — the "similar experiences" row — so the Supplier
  // tab rendered a copy of the rail directly beneath it and a supplier with one
  // tour still showed six strangers' tours. `useSupplierTourCount` above is the
  // separate, authoritative count for the "N tours" label; it includes the
  // current tour, so the label and the cards intentionally differ by one.
  const { data: supplierToursData } = useSupplierTours(
    supplierData?.supplierId,
    tour?.id,
    8,
  )
  const supplierTours = useMemo(() => supplierToursData ?? [], [supplierToursData])

  const handleWriteReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const comment = (form.elements.namedItem('review-comment') as HTMLTextAreaElement)?.value
    const ratingEl = form.elements.namedItem('review-rating') as HTMLInputElement
    const rating = ratingEl ? parseInt(ratingEl.value) : 5

    if (comment && tour?.id) {
      createReview.mutate({
        bookingId: tour.id,
        rating,
        comment,
        title: selectedTourTitle,
      })
    }
    setIsWriteReviewOpen(false)
    toast.success(t('reviews.thankYou'))
  }

  if (isLoading || (isFetching && !tour)) {
    return <TourDetailSkeleton />
  }

  if (isError || !tour) {
    return (
      <div className="tour-detail-error" style={{ padding: '60px 24px', textAlign: 'center' }}>
        <h2>{t('tourDetail.tourNotFound')}</h2>
        <p>{t('tourDetail.tourNotFoundDesc')}</p>
      </div>
    )
  }

  const tourSeo = GHANA_TOUR_SEO[tour.id]

  return (
    <TourDetailErrorBoundary>
    <>
      <SEO
        title={tourSeo?.title || `${tour.title} in ${tour.location?.split(',')[0] || 'Ghana'}`}
        appendSiteName={!tourSeo}
        description={tourSeo?.description || `${tour.title} - ${tour.duration} ${tour.category || 'experience'} in ${tour.location || 'Ghana'}. Book from $${tour.price}. ${tour.rating ? `Rated ${tour.rating}/5` : ''} Free cancellation, instant confirmation.`}
        keywords={`${tour.title}, ${tour.location} tours, ${tour.category || 'tours'} in ${tour.location?.split(',')[0] || 'Ghana'}, Ghana tours, book ${tour.title}`}
        image={mergedImages[0] || undefined}
        type="product"
        canonical={`https://www.travioghana.com${tourPath}`}
        price={{ amount: String(tour.price), currency: 'USD' }}
        jsonLd={[
          buildProductSchema({
            title: tour.title,
            description: tour.description || tour.title,
            image: mergedImages[0] || '',
            price: tour.price,
            currency: 'USD',
            ratingValue: tour.rating,
            reviewCount: tour.reviewCount,
            slug: slug,
            city: tour.location?.split(',')[0],
            region: tour.location?.split(',')[1]?.trim(),
          }),
          buildBreadcrumbSchema([
            { name: 'Home', url: 'https://www.travioghana.com/' },
            { name: tour.location?.split(',')[1]?.trim() || 'Ghana', url: 'https://www.travioghana.com/tours' },
            { name: tour.location?.split(',')[0] || 'Tours', url: `https://www.travioghana.com/tours?place=${encodeURIComponent(tour.location?.split(',')[0] || '')}` },
            { name: tour.title, url: `https://www.travioghana.com${tourPath}` },
          ]),
          // Structured data for the cross-vertical modules: the same items
          // the visitor can click, mirrored as ItemLists (SEO.tsx contract).
          ...(tourExplorePlaces.items.length
            ? [buildItemListSchema(tourExplorePlaces.items.map((place) => ({
                name: place.name,
                url: `${SITE_URL}/places/${place.slug}`,
              })))]
            : []),
          ...(tourExploreRestaurants.length
            ? [buildItemListSchema(tourExploreRestaurants.map((venue) => ({
                name: venue.name,
                url: `${SITE_URL}/restaurants/${venue.slug}`,
              })))]
            : []),
        ]}
      />
      <StickyNavHeader show={showStickyTitle} title={selectedTourTitle} onBack={handleBack} onWriteReview={handleWriteReview} />
      <div className="tour-detail-page">
        {/* Inside the page wrapper so the wrapper's 64px navbar clearance puts
            it *below* the fixed navbar instead of underneath it. */}
        <Breadcrumb tour={tour} />
        <div className="tour-detail-container">
          <div
            className="tour-detail-content"
            style={heroHeight ? ({ '--tour-hero-height': `${heroHeight}px` } as CSSProperties) : undefined}
          >
            <div className="tour-detail-primary">
              <div className="tour-detail-header-row" ref={headerRowRef}>
                <TourHeader
                  title={selectedTourTitle}
                  rating={selectedTourRating}
                  reviewCount={selectedTourReviews}
                  verifiedReviewCount={tourTrust?.verifiedReviewCount ?? null}
                  bookingsLast7Days={tourTrust?.bookingsLast7Days ?? null}
                  location={tour.location}
                  supplierName={tour.supplierName}
                  operatorProof={operatorProof}
                  onOperatorReviewsClick={() => navigate('/reviews')}
                  onReviewsClick={handleReviewsTab}
                />
              </div>

              <div className="tour-detail-main" ref={galleryRef}>
                <TourImageGallery
                  images={mergedImages}
                  title={selectedTourTitle}
                  fallbackImage={mergedImages[0]}
                  onBack={handleBack}
                  hideBack={showStickyTitle || tabsStuck}
                  isSaved={isFavorited}
                  onToggleSave={() => handleWishlistToggle()}
                  onShare={handleShare}
                  rating={selectedTourRating}
                  reviewCount={selectedTourReviews}
                  travellerPhotos={travellerPhotos}
                  videos={tour?.videoUrl ? [{ thumbnail: mergedImages[0], onPlay: () => setVideoOpen(true) }] : undefined}
                  cta={{
                    label: t('tourDetail.checkAvailability'),
                    onClick: scrollToBooking,
                  }}
                />
              </div>

              <div className="tour-detail-bottom">
                <TourDetailTabs
                  tabs={tourDetailTabs}
                  activeTab={activeTab}
                  onTabChange={handleTabChange}
                  onBack={handleBack}
                  showBack={tabsStuck}
                />

                <div className="tour-detail-tab-content">
                  <AnimatePresence mode="wait">
                    {activeTab === 'overview' && (
                      <motion.div
                        key="overview"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                      >
                        <div className="tour-detail-overview">
                          {shortDescriptionText && (
                            <div className="tour-detail-short-description-block">
                              <h2 className="overview-section-title">{t('tourDetail.shortDescription')}</h2>
                              <p className="tour-detail-short-description">{shortDescriptionText}</p>
                            </div>
                          )}

                          <TourQuickFacts items={tourQuickFacts} />

                          <TourItineraryPreview
                            itinerary={tour.itinerary}
                            meeting={tour}
                            dropoff={tour}
                            accommodationIncluded={tour.accommodationIncluded}
                            meals={tour.meals}
                            dayLogistics={tour.dayLogistics}
                          />

                          <OverviewSection
                            descriptionSteps={descriptionSteps}
                            descriptionLong={(tour?.description?.length || 0) > 300}
                            highlights={highlights}
                            reviews={[
                              ...allReviewCards.map(r => ({ id: r.id, name: r.name, date: r.date, rating: r.rating, text: r.text, country: '' })),
                              ...featuredExternalReviewCards.map(r => ({ id: r.id, name: r.name, date: r.date, rating: r.rating, text: r.text, country: '', source: r.source, externalUrl: r.externalUrl })),
                            ].slice(0, 12)}
                            onTabChange={handleTabChange}
                            onReviewReadMore={setReviewDetail}
                          />

                          <section className="overview-includes">
                            <h2 className="overview-section-title">{t('tourDetail.included')}</h2>
                            {buildIncludedExcludedContent(tour?.included, tour?.excluded)}
                          </section>
                        </div>
                      </motion.div>
                    )}

                    {activeTab === 'additional' && (
                      <DetailsSection
                        key="additional"
                        sections={additionalInfoSections}
                      />
                    )}

                    {activeTab === 'reviews' && (
                      <div key="reviews" ref={reviewsRef} className="tour-detail-reviews-anchor">
                        <ReviewsSection
                          rating={selectedTourRating}
                          reviewCount={selectedTourReviews}
                          reviewBreakdown={reviewBreakdown}
                          reviews={visibleReviewCards}
                          hasMore={hasMoreReviews}
                          loadingMore={false}
                          onLoadMore={loadMoreReviews}
                          onWriteReview={handleWriteReview}
                          starFilter={reviewStarFilter}
                          onStarFilterChange={setReviewStarFilter}
                          supplierName={supplierData?.name || ''}
                          operatorProof={operatorProof}
                          onOperatorReviewsClick={() => navigate('/reviews')}
                          photosOnly={reviewPhotosOnly}
                          photoCount={photoReviewCount}
                          onPhotosOnlyChange={setReviewPhotosOnly}
                        />
                      </div>
                    )}

                    {activeTab === 'supplier' && (
                      <SupplierSection
                        key="supplier"
                        name={supplierData.name}
                        logo={supplierData.logo}
                        description={supplierData.description}
                        rating={supplierData.rating}
                        totalTours={supplierTourCount ?? undefined}
                        email={supplierData.email}
                        verified={supplierData.verified}
                        supplierType={supplierData.supplierType}
                        tours={supplierTours}
                        tourId={tour?.id}
                        supplierId={supplierData.supplierId}
                        infoOpen={supplierInfoOpen}
                        onToggleInfo={() => setSupplierInfoOpen((v) => !v)}
                        onOpenInfo={() => setSupplierInfoOpen(true)}
                      />
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            <aside className="tour-detail-sidebar">
              <div
                className="tour-detail-header-side"
                style={infoRowHeight ? ({ '--tour-weather-matched-height': `${infoRowHeight}px` } as CSSProperties) : undefined}
              >
                <div className="tour-detail-header-actions">
                  <button
                    type="button"
                    onClick={() => handleWishlistToggle(true)}
                    className="tour-detail-action-btn tour-detail-wishlist-btn"
                    aria-label={isFavorited ? t('common.removeFromWishlist') : t('common.addToWishlist')}
                    aria-pressed={isFavorited}
                  >
                    <Heart size={20} className={isFavorited ? 'wishlist-active' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="tour-detail-action-btn"
                    aria-label={t('common.share', { defaultValue: 'Share' })}
                  >
                    <Upload size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={handleWriteReview}
                    className="tour-detail-write-review-btn"
                  >
                    {t('reviews.writeAReview')}
                  </button>
                </div>
                {/* Weather widget fills the gap between Write a review and the
                    booking card, matching the info-card height in the left
                    column and the booking card width in this column. */}
                <TourWeather slug={tour.slug} />
              </div>
              <div className="tour-detail-booking" ref={pricingRef}>
              {isExternal && tour.externalUrl ? (
                <div className="external-booking-card" style={{
                  background: '#fff', borderRadius: 12, padding: 24,
                  border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                  textAlign: 'center',
                }}>
                  <img src="/travio_logo.png" alt="Travio Africa" style={{ height: 32, marginBottom: 16 }} />
                  <p style={{ fontSize: 14, color: '#6b7280', marginBottom: 16 }}>
                    {t('tourDetail.operatedByPartner')}
                  </p>
                  <a
                    href={tour.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-block', width: '100%', padding: '12px 24px',
                      background: '#179237', color: '#fff', borderRadius: 8,
                      fontWeight: 600, textDecoration: 'none', fontSize: 16,
                    }}
                  >
                    {t('tourDetail.bookOnTravioAfrica')}
                  </a>
                </div>
              ) : (
                <BookingWidget
                  tour={tour}
                  getAvailability={(date: Date) => {
                    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
                    // Raw status only — the widget resolves the final day
                    // state (incl. the supplier's operating days) itself.
                    return availabilityMap.get(key)
                  }}
                  getDayInfo={(date: Date) => {
                    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
                    return availabilityInfoMap.get(key)
                  }}
                  availabilityLoading={availabilityLoading}
                  onMonthChange={handleAvailabilityMonthChange}
                  onSelectedDateChange={setWidgetSelectedDate}
                />
              )}
              </div>
            </aside>
          </div>

          <NearbyExploreRail
            title={
              tourExplorePlaces.matchedCount > 0
                ? 'Places visited on this tour'
                : `Places near ${tourCity || 'this tour'}`
            }
            seeAll={
              tourCity
                ? { label: `See all places in ${tourCity}`, to: `/places?q=${encodeURIComponent(tourCity)}` }
                : tourRegion
                  ? { label: `See all places in ${tourRegion}`, to: `/places?region=${encodeURIComponent(tourRegion)}` }
                  : { label: 'See all places in Ghana', to: '/places?view=all' }
            }
            loading={tourPlacesQuery.isPending}
            empty={tourExplorePlaces.items.length === 0}
          >
            {tourExplorePlaces.items.map((place, index) => (
              <PlaceCard
                key={place.slug || place.name}
                place={place}
                section="tour-places"
                position={index}
              />
            ))}
          </NearbyExploreRail>
          <NearbyExploreRail
            title={`Restaurants near ${tourCity || 'this tour'}`}
            seeAll={{
              label: tourCity ? `See all restaurants in ${tourCity}` : 'See all restaurants in Ghana',
              to: tourCity ? `/restaurants?city=${encodeURIComponent(tourCity)}` : '/restaurants?view=all',
            }}
            loading={tourRestaurantsQuery.isPending}
            empty={tourExploreRestaurants.length === 0}
          >
            {tourExploreRestaurants.map((venue, index) => (
              <RestaurantCard
                key={venue.id}
                venue={venue}
                section="tour-restaurants"
                position={index}
              />
            ))}
          </NearbyExploreRail>

          <RelatedTours tours={relatedTours} />
        </div>
      </div>

      <Footer />

      <AnimatePresence>
        {reviewDetail && (
          <motion.div
            className="dialog-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setReviewDetail(null)}
          >
            <motion.div
              className="dialog-content"
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="dialog-header">
                <h3 className="dialog-title">{t('tourDetail.reviewDetails')}</h3>
                <button type="button" onClick={() => setReviewDetail(null)} className="dialog-close">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="dialog-body">
                <div className="review-detail-avatar">
                  {reviewDetail.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <p className="review-detail-name">{reviewDetail.name}</p>
                <p className="review-detail-date">{reviewDetail.date}</p>
                <div className="review-detail-stars">
                  {[...Array(5)].map((_, i) => (
                    <svg key={i} className={`star ${i < reviewDetail.rating ? 'filled' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill={i < reviewDetail.rating ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  ))}
                </div>
                <p className="review-detail-text">{reviewDetail.text}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {isWriteReviewOpen && (
        <div className="dialog-overlay" onClick={() => setIsWriteReviewOpen(false)}>
          <div className="dialog-content" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-header">
              <h3 className="dialog-title">{t('reviews.writeAReview')}</h3>
              <button type="button" onClick={() => setIsWriteReviewOpen(false)} className="dialog-close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="dialog-body">
              <p className="write-review-info">{t('reviews.shareExperience')}</p>
              <form onSubmit={handleWriteReviewSubmit} className="write-review-form-dialog">
                <input type="hidden" name="review-rating" value="5" />
                <div className="write-review-field">
                  <label>{t('reviews.yourRating')}</label>
                  <div className="write-review-stars">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} type="button" className="write-review-star-btn">
                        <svg width="36" height="36" viewBox="0 0 24 24" fill="#16a34a" stroke="#16a34a" strokeWidth="2">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="write-review-field">
                  <label htmlFor="review-comment">{t('reviews.yourReview')}</label>
                  <textarea id="review-comment" name="review-comment" rows={5} required placeholder={t('reviews.contentPlaceholder')} className="write-review-textarea" />
                </div>
                <div className="reply-actions">
                  <button type="button" onClick={() => setIsWriteReviewOpen(false)} className="reply-cancel">{t('common.cancel')}</button>
                  <button type="submit" className="reply-submit">{t('reviews.postReview')}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <VideoModal
        videoUrl={tour?.videoUrl}
        isOpen={videoOpen}
        onClose={() => setVideoOpen(false)}
        tourTitle={selectedTourTitle}
      />
    </>
    </TourDetailErrorBoundary>
  )
}

class TourDetailErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '60px 24px', textAlign: 'center', fontFamily: 'sans-serif' }}>
          <h2 style={{ fontSize: 24, marginBottom: 8, color: '#1a1a1a' }}>Something went wrong</h2>
          <p style={{ fontSize: 16, color: '#6b7280' }}>Please try refreshing the page.</p>
        </div>
      )
    }
    return this.props.children
  }
}
