import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Car,
  Check,
  ChevronRight,
  Coffee,
  CreditCard,
  ExternalLink,
  Leaf,
  MapPin,
  Moon,
  Navigation,
  PenLine,
  Phone,
  Share2,
  ShieldCheck,
  Sun,
  Users,
  UtensilsCrossed,
  Wifi,
  Wine,
  X,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import SEO, { SITE_URL, buildItemListSchema } from '../../components/SEO'
import { evaluateRestaurantSeo } from '../../lib/seoQualityGate'
import { buildRestaurantFaqs, pickCrawlerReviews } from '../../lib/entityContent'
import { buildFaqSchema, buildRestaurantSchema } from '../../lib/entitySchema'
import { cityHubPath, slugifyCity } from '../../lib/cityHubs'
import EntityFaqSection from '../../components/EntityFaqSection'
import Footer from '../../components/Footer'
import RestaurantDetailSkeleton from './RestaurantDetailSkeleton'
import TourImageGallery from '../tour-detail/TourImageGallery'
import DeferredLocationMap from '../places/DeferredLocationMap'
import TourWeather from '../tour-detail/TourWeather'
import OptimizedImage from '../../components/shared/OptimizedImage'
import RestaurantCard from '../../components/RestaurantCard'
import PlaceCard from '../../components/PlaceCard'
import TourCard from '../../components/TourCard'
import NearbyExploreRail from '../../components/NearbyExploreRail'
import StarRating from '../../components/StarRating'
import ReviewCarousel from '../../components/reviews/ReviewCarousel'
import { toRailReview } from '../../components/reviews/reviewRail'
import { useAuthUser } from '../../hooks/useAuthUser'
import { useRestaurantViewHistory } from '../../context/RestaurantViewHistoryContext'
import {
  useRestaurantVenue,
  useRestaurantVenueReviews,
  useRestaurantVenues,
  type RestaurantVenueDetail,
} from '../../hooks/useRestaurantVenues'
import { useMyRestaurantClaim } from '../../hooks/useRestaurantActions'
import { usePlacesDirectory, type PlaceSummary } from '../../hooks/usePlaces'
import { useNearbyTours } from '../../hooks/useExpeditionTours'
import { useBackNavigation } from '../../hooks/useBackNavigation'
import { straightLineKm } from '../../lib/drivingEta'
import { nearbyPlacesHref, nearbyRestaurantsHref, nearbyToursHref } from '../../lib/nearbyLinks'
import {
  displayLabel,
  formatHourValue,
  locationText,
  priceLabel,
  sourceLabel,
} from './RestaurantPageBits'
import '../RestaurantsPage.css'
import './RestaurantPages.css'
import './RestaurantDetailPage.css'

const SECTION_LABELS: Record<string, string> = {
  overview: 'Overview',
  menu: 'Menu',
  hours: 'Hours',
  location: 'Location',
  reviews: 'Reviews',
}

const NEARBY_TOUR_RADIUS_KM = 25
const NEARBY_PLACE_LIMIT = 6
const NEARBY_PLACE_RADIUS_KM = 50
const NEARBY_RESTAURANT_RADIUS_KM = 15
const NEARBY_RESTAURANT_PAGE_SIZE = 50

function distanceKmFrom(
  origin: { lat: number; lng: number } | null,
  lat: number | null | undefined,
  lng: number | null | undefined,
): number | null {
  if (!origin || lat == null || lng == null) return null
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return Math.round(straightLineKm(origin, { lat, lng }) * 10) / 10
}

/** Matches the section scroll-margin so a heading becomes active under the sticky nav. */
function sectionTriggerOffset(): number {
  const rootStyle = getComputedStyle(document.documentElement)
  const banner = Number.parseFloat(rootStyle.getPropertyValue('--preview-banner-height')) || 0
  return 140 + banner
}

function sectionTop(id: string): number {
  const element = document.getElementById(id)
  if (!element) return Number.POSITIVE_INFINITY
  return element.getBoundingClientRect().top + window.scrollY
}

/** Section order follows the page as it scrolls, including the stacked mobile layout. */
function sectionsInScrollOrder(ids: string[]): string[] {
  return [...ids].sort((a, b) => sectionTop(a) - sectionTop(b))
}

function activeSectionFor(ids: string[]): string | null {
  if (!ids.length) return null
  const ranked = sectionsInScrollOrder(ids).filter((id) => Number.isFinite(sectionTop(id)))
  if (!ranked.length) return ids[0]

  const documentHeight = document.documentElement.scrollHeight
  if (documentHeight > 0 && window.innerHeight + window.scrollY >= documentHeight - 2) {
    return ranked[ranked.length - 1]
  }

  const trigger = window.scrollY + sectionTriggerOffset()
  let active = ranked[0]
  for (const id of ranked) {
    if (sectionTop(id) > trigger) break
    active = id
  }
  return active
}

function sameOrder(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/** The Hours card sits in a sticky sidebar; measure its flow position before scrolling. */
function scrollToSection(id: string, behavior: ScrollBehavior): void {
  const element = document.getElementById(id)
  if (!element) return

  const stickyParent = element.closest('.rvd-sidebar') as HTMLElement | null
  if (!stickyParent) {
    element.scrollIntoView({ behavior, block: 'start' })
    return
  }

  const previousPosition = stickyParent.style.position
  stickyParent.style.position = 'static'
  const flowTop = element.getBoundingClientRect().top + window.scrollY
  stickyParent.style.position = previousPosition
  window.scrollTo({ top: Math.max(0, flowTop - sectionTriggerOffset()), behavior })
}

function galleryImages(venue: RestaurantVenueDetail): string[] {
  return [...new Set([venue.coverPhoto, ...venue.photos].filter(Boolean) as string[])]
}

function mapHref(venue: RestaurantVenueDetail): string {
  if (venue.latitude != null && venue.longitude != null) {
    return `https://www.google.com/maps/search/?api=1&query=${venue.latitude},${venue.longitude}`
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    locationText(venue) || venue.name,
  )}`
}

function websiteHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

/**
 * Keyless OpenStreetMap preview centred on the venue. The marker is part of
 * the OSM embed URL, so the pin lands on the stored coordinates rather than a
 * stylised grid. No API key, no guessed geocode: without coordinates we show
 * the address fallback instead.
 */
function mealIcon(meal: string) {
  const value = meal.toLowerCase()
  if (value.includes('breakfast') || value.includes('brunch') || value.includes('coffee')) return Coffee
  if (value.includes('lunch') || value.includes('afternoon')) return Sun
  if (value.includes('dinner') || value.includes('evening')) return Moon
  if (value.includes('drink') || value.includes('wine') || value.includes('bar')) return Wine
  return UtensilsCrossed
}

/** Tripadvisor-style feature rows: known amenities get a glyph, the rest a check. */
function amenityIcon(value: string): LucideIcon {
  const v = value.toLowerCase()
  if (v.includes('wifi') || v.includes('wi-fi')) return Wifi
  if (v.includes('parking')) return Car
  if (v.includes('credit') || v.includes('card') || v.includes('payment')) return CreditCard
  if (v.includes('reservation') || v.includes('booking') || v.includes('table')) return CalendarDays
  if (v.includes('outdoor') || v.includes('terrace') || v.includes('patio') || v.includes('sun')) return Sun
  if (v.includes('vegetarian') || v.includes('vegan') || v.includes('diet')) return Leaf
  if (v.includes('family') || v.includes('kid') || v.includes('group')) return Users
  if (v.includes('bar') || v.includes('wine') || v.includes('drink')) return Wine
  if (v.includes('coffee') || v.includes('café') || v.includes('cafe')) return Coffee
  return Check
}

const WEEKDAY_ORDER: Record<string, number> = {
  mon: 0,
  tue: 1,
  wed: 2,
  thu: 3,
  fri: 4,
  sat: 5,
  sun: 6,
}

function formatHours(hours: Record<string, unknown> | null): { day: string; value: string }[] {
  if (!hours) return []
  const weekdayIndex = (day: string) => WEEKDAY_ORDER[day.toLowerCase().slice(0, 3)] ?? 99
  return Object.entries(hours)
    .sort(([a], [b]) => weekdayIndex(a) - weekdayIndex(b))
    .map(([day, value]) => ({ day: displayLabel(day.replace(/_/g, ' ')), value: formatHourValue(value) }))
    .filter((row) => row.value)
}


export default function RestaurantDetailPage() {
  const { t } = useTranslation()
  const { slug = '' } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const handleBack = useBackNavigation('/restaurants')
  const user = useAuthUser()
  const venueQuery = useRestaurantVenue(slug)
  const { addViewedRestaurant } = useRestaurantViewHistory()
  const recordedVenueSlug = useRef<string | null>(null)
  const reviewsQuery = useRestaurantVenueReviews(slug)
  const claimQuery = useMyRestaurantClaim(slug, Boolean(user))
  const [aboutOpen, setAboutOpen] = useState(false)

  useEffect(() => {
    const venue = venueQuery.data
    if (!venue || recordedVenueSlug.current === venue.slug) return
    recordedVenueSlug.current = venue.slug
    addViewedRestaurant(venue)
  }, [venueQuery.data, addViewedRestaurant])

  const venueReady = Boolean(venueQuery.data)
  const hasMenu = Boolean(
    venueQuery.data?.menuUrl || (venueQuery.data?.mealTypes?.length ?? 0) > 0,
  )
  const baseSectionIds = useMemo(
    () => [
      'overview',
      ...(hasMenu ? ['menu'] : []),
      'location',
      'reviews',
    ],
    [hasMenu],
  )
  const [sectionIds, setSectionIds] = useState(baseSectionIds)
  const [activeSection, setActiveSection] = useState(baseSectionIds[0])
  const navigationLock = useRef<{ id: string; until: number } | null>(null)

  useEffect(() => {
    let frame = 0
    const reorder = () => {
      frame = 0
      const next = sectionsInScrollOrder(
        baseSectionIds.filter((id) => document.getElementById(id)),
      )
      setSectionIds((current) => (sameOrder(current, next) ? current : next))
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(reorder)
    }

    schedule()
    window.addEventListener('resize', schedule)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
    }
  }, [baseSectionIds, venueReady])

  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1))
    const initialId = sectionIds.includes(hash) ? hash : null

    let frame = 0
    let initialFrame = 0
    const sync = (timeStamp: number) => {
      frame = 0
      const lock = navigationLock.current
      const lockedTarget = lock ? document.getElementById(lock.id) : null
      if (
        lock &&
        lockedTarget &&
        timeStamp < lock.until &&
        lockedTarget.getBoundingClientRect().top > sectionTriggerOffset() - 8
      ) {
        return
      }
      navigationLock.current = null
      setActiveSection(activeSectionFor(sectionIds) ?? sectionIds[0])
    }
    const onScroll = (event: Event) => {
      if (!frame) frame = window.requestAnimationFrame(() => sync(event.timeStamp))
    }

    initialFrame = window.requestAnimationFrame(() => {
      sync(Number.POSITIVE_INFINITY)
      if (initialId) {
        setActiveSection(initialId)
        scrollToSection(initialId, 'auto')
      }
    })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      if (initialFrame) window.cancelAnimationFrame(initialFrame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [sectionIds])

  const onSectionClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    const target = document.getElementById(id)
    if (!target) return

    event.preventDefault()
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    navigationLock.current = { id, until: event.timeStamp + 4000 }
    scrollToSection(id, reduced ? 'auto' : 'smooth')
    window.history.replaceState(null, '', `#${id}`)
    setActiveSection(id)
  }

  const venue = venueQuery.data
  const nearbyAnchor = venue
    ? {
        name: venue.name,
        lat: venue.latitude,
        lng: venue.longitude,
        city: venue.city,
        region: venue.region,
      }
    : null
  // Older API builds do not return the menu fields; treat them as empty until
  // the backend deploy catches up rather than rendering undefined.
  const mealTypes = venue?.mealTypes ?? []

  // ── Nearby modules ───────────────────────────────────────────────────
  // All three "near" rails use the venue's coordinates, not just its city.
  // Places fall back to the region and restaurants to the city when a venue
  // has no coordinates, so the rails stay useful without inventing proximity.
  const exploreCoords =
    venue && venue.latitude != null && venue.longitude != null
      ? { lat: venue.latitude, lng: venue.longitude }
      : null
  const exploreLat = exploreCoords?.lat ?? null
  const exploreLng = exploreCoords?.lng ?? null

  const nearbyQuery = useRestaurantVenues(
    exploreCoords
      ? {
          lat: exploreCoords.lat,
          lng: exploreCoords.lng,
          radiusKm: NEARBY_RESTAURANT_RADIUS_KM,
          sort: 'rating',
          limit: NEARBY_RESTAURANT_PAGE_SIZE,
        }
      : { city: venue?.city ?? undefined, sort: 'rating' },
    { enabled: Boolean(venue) },
  )
  const nearbyToursQuery = useNearbyTours({
    lat: exploreLat,
    lng: exploreLng,
    city: venue?.city || undefined,
    radiusKm: NEARBY_TOUR_RADIUS_KM,
    limit: 6,
    exact: true,
    enabled: Boolean(venue),
  })
  const nearbyPlacesQuery = usePlacesDirectory({
    limit: 24,
    position: exploreCoords,
    sort: exploreCoords ? 'nearby' : '',
    region: exploreCoords ? '' : venue?.region || '',
    enabled: Boolean(venue),
  })

  const explorePlaces: PlaceSummary[] = useMemo(() => {
    const origin = exploreLat != null && exploreLng != null
      ? { lat: exploreLat, lng: exploreLng }
      : null
    const rows = (nearbyPlacesQuery.data?.rows ?? []).filter((row) => row.slug)
    const ranked = rows.map((row, index) => ({
      row,
      index,
      distanceKm:
        row.distanceKm != null && Number.isFinite(row.distanceKm)
          ? row.distanceKm
          : distanceKmFrom(origin, row.lat, row.lng),
    }))
    if (origin) {
      ranked.sort((a, b) => {
        const da = a.distanceKm ?? Infinity
        const db = b.distanceKm ?? Infinity
        return da !== db ? da - db : a.index - b.index
      })
    }
    return ranked
      .filter(({ distanceKm }) =>
        !origin || (distanceKm != null && distanceKm <= NEARBY_PLACE_RADIUS_KM),
      )
      .slice(0, NEARBY_PLACE_LIMIT)
      .map(({ row }) => row)
  }, [nearbyPlacesQuery.data, exploreLat, exploreLng])

  const exploreTours = useMemo(() => {
    const origin = exploreLat != null && exploreLng != null
      ? { lat: exploreLat, lng: exploreLng }
      : null
    const rows = (nearbyToursQuery.data ?? []).map((tour, index) => ({
      tour,
      index,
      distanceKm:
        tour.distanceKm != null && Number.isFinite(tour.distanceKm)
          ? tour.distanceKm
          : distanceKmFrom(origin, tour.latitude, tour.longitude),
    }))
    if (!origin) return rows.slice(0, 6).map(({ tour }) => tour)
    return rows
      .filter(({ distanceKm }) =>
        distanceKm != null && distanceKm <= NEARBY_TOUR_RADIUS_KM,
      )
      .sort((a, b) => (a.distanceKm! - b.distanceKm!) || a.index - b.index)
      .slice(0, 6)
      .map(({ tour }) => tour)
  }, [nearbyToursQuery.data, exploreLat, exploreLng])

  const nearbyRestaurants = useMemo(() => {
    const origin = exploreLat != null && exploreLng != null
      ? { lat: exploreLat, lng: exploreLng }
      : null
    const rows = nearbyQuery.data?.pages.flatMap((page) => page.venues) ?? []
    const seen = new Set<string>()
    const ranked = []
    for (const row of rows) {
      if (row.id === venue?.id || seen.has(row.slug)) continue
      seen.add(row.slug)
      ranked.push({
        row,
        index: ranked.length,
        distanceKm: distanceKmFrom(origin, row.latitude, row.longitude),
      })
    }
    if (origin) {
      ranked.sort((a, b) => {
        const da = a.distanceKm ?? Infinity
        const db = b.distanceKm ?? Infinity
        return da !== db ? da - db : a.index - b.index
      })
    }
    return ranked
      .filter(({ distanceKm }) =>
        !origin || (distanceKm != null && distanceKm <= NEARBY_RESTAURANT_RADIUS_KM),
      )
      .map(({ row }) => row)
  }, [nearbyQuery.data, venue?.id, exploreLat, exploreLng])

  const nearby = nearbyRestaurants.slice(0, 4)
  const mapNearbyRestaurants = useMemo(() => {
    return nearbyRestaurants.slice(0, 8).map((row) => ({
      name: row.name,
      slug: row.slug,
      lat: row.latitude ?? null,
      lng: row.longitude ?? null,
      type: row.cuisines?.length ? row.cuisines.slice(0, 2).join(' · ') : 'Restaurant',
      city: row.neighbourhood || row.city,
      region: row.region,
      image: row.coverPhoto || row.photos?.[0] || null,
    }))
  }, [nearbyRestaurants])
  const images = useMemo(() => (venue ? galleryImages(venue) : []), [venue])

  const firstReviewsPage = reviewsQuery.data?.pages?.[0] ?? null
  const externalReviews = firstReviewsPage?.externalReviews ?? []
  const reviews = useMemo(
    () => [
      ...(reviewsQuery.data?.pages.flatMap((page) => page.reviews) ?? []),
      ...(reviewsQuery.data?.pages?.[0]?.sampleReviews ?? []),
    ],
    [reviewsQuery.data],
  )
  // One flat list — external paraphrases + Travio reviews + samples.
  const railReviews = useMemo(
    () => [...externalReviews, ...reviews].map(toRailReview),
    [externalReviews, reviews],
  )
  const hours = formatHours(venue?.hours ?? null)
  const todayLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long' })
  const todayHours = hours.find((row) => row.day === todayLabel) ?? null
  const isManager = Boolean(claimQuery.data?.membership)


  const reviewPhotos = useMemo(() => {
    const seen = new Set<string>()
    const rows: string[] = []
    for (const review of reviews) {
      for (const photo of review.photos) {
        if (!seen.has(photo)) {
          seen.add(photo)
          rows.push(photo)
        }
      }
    }
    return rows
  }, [reviews])

  if (venueQuery.isPending) {
    return <RestaurantDetailSkeleton />
  }

  if (venueQuery.isError || !venue) {
    return (
      <div className="restaurants-page">
        <SEO title="Restaurant not found" />
        <main className="restaurants-page__main">
          <div className="restaurants-state">
            <h1>We could not find this restaurant</h1>
            <p>The listing may have moved or is no longer published in Ghana.</p>
            <Link to="/restaurants">Browse all restaurants</Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: venue.name, text: `Dining at ${venue.name}`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success('Link copied')
    } catch {
      toast.error('We could not share this page.')
    }
  }

  const dismissSubmittedNotice = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('review')
    setSearchParams(next, { replace: true })
  }

  // Same completeness rule as the backend sitemap + prerender. Prefer the
  // API's own directive; fall back to the local mirror for older payloads.
  const robots =
    venue.seo?.robots ??
    evaluateRestaurantSeo({
      description: venue.description,
      city: venue.city,
      photos: venue.photos,
      coverPhoto: venue.coverPhoto,
      cuisines: venue.cuisines,
      priceBand: venue.priceBand,
      hours: venue.hours,
    }).robots

  const faqs = buildRestaurantFaqs({ ...venue })
  const approvedReviews = (reviewsQuery.data?.pages ?? []).flatMap((page) => page.reviews ?? [])
  const crawlerReviews = pickCrawlerReviews({ reviews: approvedReviews }, 3)
  const restaurantSchema = buildRestaurantSchema({
    siteUrl: SITE_URL,
    venue,
    reviews: crawlerReviews,
  })
  const faqSchema = buildFaqSchema(faqs)
  const cityHubSlug = slugifyCity(venue.city || '')

  return (
    <div className="restaurants-page">
      <SEO
        title={venue.name}
        robots={robots}
        description={
          venue.description
            ? venue.description.slice(0, 155)
            : `${venue.name} in ${locationText(venue) || 'Ghana'}. See Travio diner reviews, photos and restaurant details.`
        }
        canonical={`${SITE_URL}/restaurants/${venue.slug}`}
        image={images[0]}
        jsonLd={[
          restaurantSchema,
          ...(faqSchema ? [faqSchema] : []),
          // Structured data for the cross-vertical modules: the same items
          // the visitor can click, mirrored as ItemLists (SEO.tsx contract).
          ...(exploreTours.length
            ? [buildItemListSchema(exploreTours.map((tour) => ({
                name: tour.title,
                url: `${SITE_URL}/tour/${tour.id}/${tour.slug}`,
              })))]
            : []),
          ...(explorePlaces.length
            ? [buildItemListSchema(explorePlaces.map((place) => ({
                name: place.name,
                url: `${SITE_URL}/places/${place.slug}`,
              })))]
            : []),
        ]}
      />

      <main className="restaurants-page__main rvd-page">
        {searchParams.get('review') === 'submitted' && (
          <div className="rvd-notice" role="status">
            <Check size={17} aria-hidden="true" />
            <span>Your review was sent. It will appear here once our moderators clear it.</span>
            <button type="button" onClick={dismissSubmittedNotice} aria-label="Dismiss message">
              <X size={16} />
            </button>
          </div>
        )}

        <header className="rvd-header">
          <div className="rvd-header__main">
            <div className="rvd-header__title-row">
              <h1>{venue.name}</h1>
              {venue.verifiedReviewCount > 0 && (
                <span className="rvd-badge rvd-badge--verified">
                  <BadgeCheck size={13} aria-hidden="true" /> Verified
                </span>
              )}
            </div>

            <div className="rvd-header__meta">
              {venue.rating != null ? (
                <a
                  className="rvd-meta-item"
                  href="#reviews"
                  onClick={(event) => onSectionClick(event, 'reviews')}
                >
                  <StarRating value={venue.rating} size={16} />
                  <strong>{venue.rating.toFixed(1)}</strong>
                  <span>
                    ({venue.reviewCount} {venue.reviewCount === 1 ? 'review' : 'reviews'})
                  </span>
                </a>
              ) : (
                <span className="rvd-meta-item rvd-meta-item--new">New on Travio</span>
              )}
              {venue.rank && venue.reviewCount > 0 && (
                <Link
                  className="rvd-meta-item"
                  to={`/restaurants?city=${encodeURIComponent(venue.city ?? '')}&sort=rating`}
                >
                  #{venue.rank.position}
                  {venue.rank.of ? ` of ${venue.rank.of}` : ''} Restaurants in {venue.city ?? 'Ghana'}
                </Link>
              )}
              <span className="rvd-meta-item">
                {[
                  ...venue.cuisines.slice(0, 3).map(displayLabel),
                  venue.priceBand ? priceLabel(venue.priceBand) : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Restaurant'}
              </span>
            </div>
          </div>

          <div className="rvd-header__actions">
            <button className="rvd-button rvd-button--quiet" type="button" onClick={() => void share()}>
              <Share2 size={16} aria-hidden="true" /> Share
            </button>
            <Link className="rvd-button rvd-button--primary" to={`/restaurants/${venue.slug}/review`}>
              <PenLine size={16} aria-hidden="true" /> Write a review
            </Link>
            <a className="rvd-button rvd-button--quiet" href={mapHref(venue)} target="_blank" rel="noreferrer">
              <Navigation size={16} aria-hidden="true" /> Directions
            </a>
          </div>
        </header>

        <div className="rvd-layout">
          <div className="rvd-main-column">
            <section
              className="rvd-gallery"
              id="photos"
              aria-label={`Photos of ${venue.name}`}
            >
              {images.length > 0 ? (
                <TourImageGallery
                  images={images}
                  title={venue.name}
                  fallbackImage={images[0]}
                  carouselLabel={`Photos of ${venue.name}`}
                  onBack={handleBack}
                  rating={venue.rating ?? null}
                  reviewCount={venue.reviewCount ?? null}
                  travellerPhotos={reviewPhotos}
                  cta={{
                    label: t('reviews.writeAReview'),
                    onClick: () => navigate(`/restaurants/${venue.slug}/review`),
                  }}
                />
              ) : (
                <div className="detail-gallery-empty">
                  <button
                    type="button"
                    className="tour-gallery-back"
                    onClick={handleBack}
                    aria-label="Go back"
                  >
                    <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                  <div className="rd-gallery__empty">Photos will be added when the listing is verified.</div>
                </div>
              )}
            </section>

            <nav className="rvd-anchor-nav" aria-label="Restaurant sections">
              {sectionIds.map((id) => {
                const isActive = activeSection === id
                return (
                  <a
                    key={id}
                    href={`#${id}`}
                    className={isActive ? 'is-active' : undefined}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={(event) => onSectionClick(event, id)}
                  >
                    {SECTION_LABELS[id]}
                  </a>
                )
              })}
            </nav>

            <section className="rvd-section rvd-at-glance" id="overview">
              <h2>At a glance</h2>
              <p className="rvd-open-status">
                <span>
                  {todayHours
                    ? `Today · ${todayHours.value}`
                    : hours[0]?.value
                      ? `${hours[0].day} · ${hours[0].value}`
                      : 'Hours not added yet'}
                </span>
                {hours.length > 0 && (
                  <button
                    className="rvd-text-button"
                    type="button"
                    onClick={() => {
                      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
                      scrollToSection('hours', reduced ? 'auto' : 'smooth')
                    }}
                  >
                    See all hours
                  </button>
                )}
              </p>
              <a className="rvd-address" href={mapHref(venue)} target="_blank" rel="noreferrer">
                <MapPin size={16} aria-hidden="true" />
                {venue.addressLine || locationText(venue) || 'Open in Maps'}
              </a>
              <div className="rvd-at-glance__links">
                {venue.website && (
                  <a href={websiteHref(venue.website)} target="_blank" rel="noreferrer">
                    <ExternalLink size={14} aria-hidden="true" /> Website
                  </a>
                )}
                {venue.phone && (
                  <a href={`tel:${venue.phone.replace(/\s/g, '')}`}>
                    <Phone size={14} aria-hidden="true" /> {venue.phone}
                  </a>
                )}
                <Link to={isManager ? `/restaurants/${venue.slug}/manage` : `/restaurants/${venue.slug}/claim`}>
                  Improve this listing
                </Link>
              </div>
            </section>

            <section className="rvd-section">
              <h2>About {venue.name}</h2>
              <div className={`rvd-about${aboutOpen ? ' is-open' : ''}`}>
                <p>
                  {venue.description ||
                    `A neighbourhood restaurant in ${venue.city ?? 'Ghana'}. We are still collecting the full story from the business.`}
                </p>
              </div>
              {venue.description && venue.description.length > 180 && (
                <button
                  className="rvd-text-button"
                  type="button"
                  onClick={() => setAboutOpen((open) => !open)}
                >
                  {aboutOpen ? 'Read less' : 'Read more'}
                  <ChevronRight size={14} className={aboutOpen ? 'is-open' : ''} aria-hidden="true" />
                </button>
              )}

              <div className="rvd-feature-grid">
                {venue.cuisines.length > 0 && (
                  <div className="rvd-feature-group">
                    <h3>Cuisines</h3>
                    <div className="rvd-chips">
                      {venue.cuisines.map((value) => (
                        <span key={value}>{displayLabel(value)}</span>
                      ))}
                    </div>
                  </div>
                )}
                {venue.dietary.length > 0 && (
                  <div className="rvd-feature-group">
                    <h3>Dietary options</h3>
                    <div className="rvd-chips">
                      {venue.dietary.map((value) => (
                        <span key={value}>{displayLabel(value)}</span>
                      ))}
                    </div>
                  </div>
                )}
                {venue.amenities.length > 0 && (
                  <div className="rvd-feature-group rvd-feature-group--wide">
                    <h3>Features</h3>
                    <ul className="rvd-feature-list">
                      {venue.amenities.map((value) => {
                        const Icon = amenityIcon(value)
                        return (
                          <li key={value}>
                            <Icon size={16} aria-hidden="true" />
                            {displayLabel(value)}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </section>

            {(venue.menuUrl || mealTypes.length > 0) && (
              <section className="rvd-section rvd-menu" id="menu" aria-labelledby="menu-title">
                <div className="rvd-section__heading rvd-section__heading--row">
                  <div>
                    <span className="rvd-eyebrow">From the kitchen</span>
                    <h2 id="menu-title">Menu &amp; meal service</h2>
                    <p>
                      What the restaurant publishes about its food service. Dishes and prices stay
                      with the restaurant, never with Travio.
                    </p>
                  </div>
                  {venue.priceBand && (
                    <span className="rvd-menu__price">{priceLabel(venue.priceBand)}</span>
                  )}
                </div>

                <div className="rvd-menu__card">
                  <div className="rvd-menu__service">
                    <span className="rvd-menu__label">Meals served</span>
                    {mealTypes.length > 0 ? (
                      <ul>
                        {mealTypes.map((meal) => {
                          const Icon = mealIcon(meal)
                          return (
                            <li key={meal}>
                              <span className="rvd-menu__icon">
                                <Icon size={16} aria-hidden="true" />
                              </span>
                              {displayLabel(meal)}
                            </li>
                          )
                        })}
                      </ul>
                    ) : (
                      <p>Meal times have not been added yet.</p>
                    )}
                  </div>

                  <div className="rvd-menu__action">
                    {venue.menuUrl ? (
                      <>
                        <span className="rvd-menu__label">The menu</span>
                        <strong>See what is on before you go</strong>
                        <p>Opens the restaurant&rsquo;s own menu in a new tab.</p>
                        <a
                          className="rvd-menu__button"
                          href={websiteHref(venue.menuUrl)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View the menu <ArrowUpRight size={15} aria-hidden="true" />
                        </a>
                      </>
                    ) : (
                      <>
                        <span className="rvd-menu__label">The menu</span>
                        <strong>Not shared yet</strong>
                        <p>Claim this listing to publish a menu link and meal services.</p>
                        <Link
                          className="rvd-menu__button rvd-menu__button--quiet"
                          to={isManager ? `/restaurants/${venue.slug}/manage` : `/restaurants/${venue.slug}/claim`}
                        >
                          {isManager ? 'Add the menu' : 'Claim this restaurant'}
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </section>
            )}


            <section className="rvd-section" id="reviews">
              {reviewPhotos.length > 0 && (
                <div className="rvd-photos-strip">
                  <div className="rvd-photos-strip__head">
                    <h3>Traveler photos ({reviewPhotos.length})</h3>
                    <Link to={`/restaurants/${venue.slug}/review`}>Add photos</Link>
                  </div>
                  <div className="rvd-photos-strip__rail">
                    {reviewPhotos.slice(0, 10).map((photo) => (
                      <OptimizedImage key={photo} src={photo} alt="" width={150} height={110} fit="crop" />
                    ))}
                  </div>
                </div>
              )}

              {reviewsQuery.isPending ? (
                <p className="rvd-muted">Loading reviews…</p>
              ) : reviewsQuery.isError ? (
                <div className="rvd-inline-state">
                  <p>We could not load reviews right now.</p>
                  <button type="button" onClick={() => void reviewsQuery.refetch()}>
                    Try again
                  </button>
                </div>
              ) : railReviews.length === 0 ? (
                <div className="rvd-empty-reviews">
                  <div>
                    <StarRating value={0} size={18} />
                    <h3>No Travio reviews yet</h3>
                    <p>This table is waiting for its first diner story.</p>
                  </div>
                </div>
              ) : (
                <ReviewCarousel
                  reviews={railReviews}
                  rating={venue.rating ?? null}
                  reviewCount={venue.reviewCount ?? railReviews.length}
                />
              )}
            </section>

            <EntityFaqSection faqs={faqs} className="rvd-section rvd-faq" />

            {cityHubSlug && (
              <p className="rvd-hub-link">
                <Link to={cityHubPath(cityHubSlug, 'restaurants')}>More restaurants in {venue.city}</Link>
                {' · '}
                <Link to={cityHubPath(cityHubSlug)}>Explore {venue.city}: restaurants, places and tours</Link>
              </p>
            )}

            <section className="rvd-owner-band" id="owners">
              <div>
                <span className="rvd-eyebrow">For the people behind the pass</span>
                <h2>{isManager ? 'You manage this restaurant' : 'Is this your restaurant?'}</h2>
                <p>
                  {isManager
                    ? 'Update the description, hours and contact details diners see.'
                    : 'Claim the listing to add your story, photos and the details that make this place yours.'}
                </p>
              </div>
              <Link className="rvd-button rvd-button--primary" to={isManager ? `/restaurants/${venue.slug}/manage` : `/restaurants/${venue.slug}/claim`}>
                {isManager ? 'Open owner tools' : 'Claim this restaurant'}
              </Link>
            </section>

            <NearbyExploreRail
                title={`Things to do near ${venue.name}`}
                seeAll={{
                  label: `See all things to do near ${venue.name}`,
                  to: nearbyAnchor ? nearbyToursHref(nearbyAnchor) : '/tours',
                }}
                loading={nearbyToursQuery.isLoading}
                empty={exploreTours.length === 0}
                variant="tours"
              >
                {exploreTours.map((tour) => (
                  <TourCard
                    key={tour.id}
                    {...tour}
                    imageClean
                    hideFeatures
                    compactDurationOnMobile
                    bodyOfferBadgesOnMobile
                  />
                ))}
              </NearbyExploreRail>
              <NearbyExploreRail
                title={`Places near ${venue.name}`}
                seeAll={{
                  label: `See all places near ${venue.name}`,
                  to: nearbyAnchor ? nearbyPlacesHref(nearbyAnchor, 50) : '/places?view=all',
                }}
                loading={nearbyPlacesQuery.isPending}
                empty={explorePlaces.length === 0}
              >
                {explorePlaces.map((place, index) => (
                  <PlaceCard
                    key={place.slug || place.name}
                    place={place}
                    section="restaurant-places"
                    position={index}
                  />
                ))}
            </NearbyExploreRail>

            {nearby.length > 0 && (
              <section className="rvd-nearby" aria-labelledby="nearby-title">
                <div className="rvd-section__heading rvd-section__heading--row">
                  <div>
                    <h2 id="nearby-title">More restaurants nearby</h2>
                  </div>
                  <Link
                    className="rvd-text-button"
                    to={nearbyAnchor ? nearbyRestaurantsHref(nearbyAnchor, 15) : '/restaurants?view=all'}
                  >
                    See all restaurants near {venue.name} <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                </div>
                <div className="rvd-nearby__rail">
                  {nearby.map((row) => (
                    <RestaurantCard key={row.id} venue={row} />
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="rvd-sidebar">
            <section className="rvd-side-card" id="hours">
              <div className="rvd-side-card__head">
                <h2>Hours</h2>
                <Link to={isManager ? `/restaurants/${venue.slug}/manage` : `/restaurants/${venue.slug}/claim`}>
                  Suggest an edit
                </Link>
              </div>
              {hours.length ? (
                <dl className="rvd-hours">
                  {hours.map((row) => (
                    <div key={row.day}>
                      <dt>{row.day}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p>Hours have not been added yet.</p>
              )}
            </section>

            {venue.externalStats.length > 0 && (
              <section className="rvd-side-card">
                <h2>Ratings from other sites</h2>
                <p>Listed separately. They are not added to the Travio score.</p>
                <ul className="rvd-external-list">
                  {venue.externalStats.map((stat) => (
                    <li key={stat.source}>
                      <span>{sourceLabel(stat.source)}</span>
                      <strong>{stat.rating != null ? stat.rating.toFixed(1) : '—'}</strong>
                      <small>{stat.reviewCount.toLocaleString()} reviews</small>
                      {stat.productUrl && (
                        <a href={stat.productUrl} target="_blank" rel="noreferrer">
                          <ExternalLink size={12} aria-hidden="true" /> View source
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {venue.latitude != null && venue.longitude != null && (
              <TourWeather
                coords={{
                  lat: venue.latitude,
                  lng: venue.longitude,
                  name: venue.name,
                  region: venue.region,
                }}
              />
            )}

            <section
              className="rvd-side-card rvd-side-card--location"
              id="location"
              aria-labelledby="rvd-location-title"
            >
              <h2 id="rvd-location-title">Location</h2>
              <div className="rvd-map-square">
                {venue.latitude != null && venue.longitude != null ? (
                  <DeferredLocationMap
                    entityKind="restaurant"
                    placeName={venue.name}
                    latitude={venue.latitude}
                    longitude={venue.longitude}
                    railTours={[]}
                    nearbyTours={exploreTours}
                    nearbyPlaces={explorePlaces}
                    nearbyRestaurants={mapNearbyRestaurants}
                  />
                ) : (
                  <div className="rvd-map__empty">
                    <MapPin size={22} aria-hidden="true" />
                    <strong>Map pin coming soon</strong>
                    <span>{venue.addressLine || locationText(venue) || 'Address to be confirmed'}</span>
                  </div>
                )}
              </div>
              <strong className="rvd-location-name">{venue.name}</strong>
              <p className="rvd-location-sub">
                {venue.addressLine || locationText(venue) || 'Address to be confirmed'}
              </p>
              <div className="rvd-location-actions">
                <a className="rvd-button rvd-button--small rvd-location-link" href={mapHref(venue)} target="_blank" rel="noreferrer">
                  <Navigation size={14} aria-hidden="true" /> Open in Google Maps
                </a>
                <Link
                  className="rvd-text-button"
                  to={isManager ? `/restaurants/${venue.slug}/manage` : `/restaurants/${venue.slug}/claim`}
                >
                  {isManager ? 'Update this pin' : 'Correct this location'}
                </Link>
              </div>
            </section>

            <section className="rvd-side-card rvd-side-card--trust">
              <ShieldCheck size={18} aria-hidden="true" />
              <p>
                Verified reviews are tied to a signed visit invite. Community reviews wait for
                moderation before they affect this page.
              </p>
            </section>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  )
}
