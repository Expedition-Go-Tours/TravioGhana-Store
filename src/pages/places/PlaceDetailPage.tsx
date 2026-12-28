import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  Share2,
  ShieldCheck,
  Star,
} from 'lucide-react'
import SEO, { SITE_URL, buildBreadcrumbSchema, buildItemListSchema } from '../../components/SEO'
import Footer from '../../components/Footer'
import PlaceCard, { PlaceTagChips } from '../../components/PlaceCard'
import RestaurantCard from '../../components/RestaurantCard'
import NearbyExploreRail from '../../components/NearbyExploreRail'
import TourImageGallery from '../tour-detail/TourImageGallery'
import PlaceDetailSkeleton from '../../components/places/PlaceDetailSkeleton'
import TourCard from '../../components/TourCard'
import NotFoundPage from '../NotFoundPage'
import { usePlaceDetail, usePlacesDirectory, type PlaceDetail, type PlaceSummary } from '../../hooks/usePlaces'
import { evaluatePlaceSeo } from '../../lib/seoQualityGate'
import { buildPlaceFaqs } from '../../lib/entityContent'
import { buildFaqSchema, buildPlaceSchema } from '../../lib/entitySchema'
import { cityHubPath, slugifyCity } from '../../lib/cityHubs'
import EntityFaqSection from '../../components/EntityFaqSection'
import { usePlaceTours, mapToTourCard } from '../../hooks/useHomepageSections'
import { useRestaurantVenues } from '../../hooks/useRestaurantVenues'
import { useAllExpeditionTours, useNearbyTours } from '../../hooks/useExpeditionTours'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { placeKindOf } from '../../lib/exploreBadges'
import { recordRecentPlace } from '../../lib/placeHistory'
import { useBackNavigation } from '../../hooks/useBackNavigation'
import { usePlaceReviews } from '../../hooks/usePlaceReviews'
import PlaceReviewsSection from '../../components/place-reviews/PlaceReviewsSection'
import DeferredLocationMap from './DeferredLocationMap'
import { scrollToSection } from '../../lib/scrollToTop'
import { nearbyPlacesHref, nearbyRestaurantsHref } from '../../lib/nearbyLinks'
import { parsePlaceHours, placeOpenStatus, usefulNotes } from '../../lib/placeVisitInfo'
import { toPlaceWishlistItem, useOptionalWishlist } from '../../context/WishlistContext'
import './PlaceDetailPage.css'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80'

const SOCIAL_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  x: 'X',
  linkedin: 'LinkedIn',
}

function websiteHref(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

function websiteLabel(url: string) {
  try {
    return new URL(websiteHref(url)).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}


/** Hours sharing a published source are shown plainly; the rest get a caveat. */
function hoursCaveat(status: string | null) {
  if (!status) return null
  return /^Published/i.test(status) ? null : 'Hours can change — confirm before you travel.'
}

const SECTION_LABELS: Record<string, string> = {
  'place-overview': 'Overview',
  'place-plan': 'Plan your visit',
  'place-tours': 'Tours',
  'place-location': 'Location',
}

/** Matches the section scroll-margin so a heading becomes active under the sticky nav. */
function sectionTriggerOffset(): number {
  const rootStyle = getComputedStyle(document.documentElement)
  const banner = Number.parseFloat(rootStyle.getPropertyValue('--preview-banner-height')) || 0
  return 150 + banner
}

function activeSectionFor(ids: string[]): string | null {
  const ranked = ids.filter((id) => document.getElementById(id))
  if (ranked.length === 0) return null
  const trigger = window.scrollY + sectionTriggerOffset()
  let active = ranked[0]
  for (const id of ranked) {
    const element = document.getElementById(id)
    if (!element) continue
    if (element.getBoundingClientRect().top + window.scrollY > trigger) break
    active = id
  }
  return active
}

function isCityPlace(place: PlaceDetail['place']) {
  return place.placeType === 'Major City' || place.placeType === 'Town' || place.category === 'City / Town'
}

function fallbackAbout(place: PlaceDetail['place']) {
  const where = [place.town, place.region && `${place.region} Region`].filter(Boolean).join(', ')
  const kind = place.category ? place.category.toLowerCase() : 'place'
  return `${place.name} is a ${kind}${where ? ` in ${where}` : ''}, and one of the places travellers build a Ghana itinerary around.`
}

function placeSummaryFromDetail(place: PlaceDetail['place']): PlaceSummary {
  return {
    id: place.id,
    name: place.name,
    slug: place.slug,
    type: place.placeType === 'Major City' ? 'city' : place.placeType === 'Town' ? 'town' : 'attraction',
    placeKind:
      place.placeKind ??
      placeKindOf({
        name: place.name,
        type: place.placeType === 'Major City' ? 'city' : place.placeType === 'Town' ? 'town' : 'attraction',
        category: place.category,
        listingGroup: place.listingGroup,
        primaryCategory: place.primaryCategory,
        placeType: place.placeType,
      }),
    placeType: place.placeType ?? null,
    listingGroup: place.listingGroup ?? null,
    primaryCategory: place.primaryCategory ?? null,
    city: place.town,
    region: place.region,
    lat: place.latitude,
    lng: place.longitude,
    image: place.heroImage,
    about: place.about,
    category: place.category,
    tourCount: place.tourCount,
    avgRating: place.avgRating,
    startingPrice: place.startingPrice,
    tags: place.tags,
  }
}

function SaveButton({ place }: { place: PlaceDetail['place'] }) {
  const wishlist = useOptionalWishlist()
  if (!wishlist) return null
  const saved = wishlist.isInWishlist(place.id)
  return (
    <button
      type="button"
      className={`place-detail__action${saved ? ' place-detail__action--saved' : ''}`}
      onClick={() => {
        const item = toPlaceWishlistItem(placeSummaryFromDetail(place))
        if (saved) wishlist.removeFromWishlist(place.id)
        else wishlist.addToWishlist(item)
      }}
    >
      <Heart size={16} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  )
}

/** Route in-page links through the Lenis-aware scroller (native hash jumps
 * are re-applied over by Lenis, so "#section" links appear to do nothing). */
function handleInPageLink(event: MouseEvent<HTMLAnchorElement>, id: string) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }
  event.preventDefault()
  scrollToSection(id)
  window.history.replaceState(null, '', `#${id}`)
}

function PlaceGallery({
  place,
  gallery = [],
  rating,
  reviewCount,
  onBack,
}: {
  place: PlaceDetail['place']
  gallery?: { url: string; credit: string | null; license: string | null }[]
  rating?: number | null
  reviewCount?: number | null
  onBack?: () => void
}) {
  const navigate = useNavigate()
  const images = useMemo(() => {
    // Only the place's own photos: the hero plus its attached gallery media.
    // Tour covers and nearby place images are never mixed in.
    const galleryUrls = gallery
      .map((item) => item.url)
      .filter((url): url is string => typeof url === 'string' && url.length > 0)
    const all = [place.heroImage, ...galleryUrls]
      .filter((value): value is string => typeof value === 'string' && value.length > 0)
    return [...new Set(all)]
  }, [gallery, place.heroImage])

  // Traveller photos for the album modal. Same query key as
  // PlaceReviewsSection below, so the fetch is shared, not repeated.
  const reviewsQuery = usePlaceReviews(place.slug)
  const travellerPhotos = useMemo(() => {
    const pages = reviewsQuery.data?.pages ?? []
    const rows = [
      ...pages.flatMap((page) => page.reviews),
      ...(pages[0]?.sampleReviews ?? []),
    ]
    const seen = new Set<string>()
    const photos: string[] = []
    for (const review of rows) {
      for (const photo of review.photos ?? []) {
        if (!photo || seen.has(photo)) continue
        seen.add(photo)
        photos.push(photo)
      }
    }
    return photos
  }, [reviewsQuery.data])

  return (
    <div className="place-detail__gallery">
      {images.length > 0 ? (
        <TourImageGallery
          images={images}
          title={place.name}
          fallbackImage={FALLBACK_IMAGE}
          carouselLabel={`Photos of ${place.name}`}
          rating={rating}
          reviewCount={reviewCount}
          travellerPhotos={travellerPhotos}
          cta={{
            label: 'Write a review',
            onClick: () => navigate(`/places/${place.slug}/review`),
          }}
          onBack={onBack}
        />
      ) : (
        <div className="detail-gallery-empty">
          {onBack && (
            <button
              type="button"
              className="tour-gallery-back"
              onClick={onBack}
              aria-label="Go back"
            >
              <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
          )}
          <div className="rd-gallery__empty">Photos will be added when this place is verified.</div>
        </div>
      )}
    </div>
  )
}

function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)

  const share = async () => {
    const url = window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch {
        /* fall through to clipboard */
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <button type="button" className="place-detail__action" onClick={share}>
      {copied ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}
      <span>{copied ? 'Link copied' : 'Share'}</span>
    </button>
  )
}

/** Smooth-scroll to the sidebar Hours card, measuring past its sticky offset. */
function scrollToHoursCard() {
  const element = document.getElementById('hours')
  const aside = element?.closest('.place-detail__aside') as HTMLElement | null
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth'
  if (!element || !aside) {
    element?.scrollIntoView({ behavior, block: 'center' })
    return
  }
  const previousPosition = aside.style.position
  aside.style.position = 'static'
  const flowTop = element.getBoundingClientRect().top + window.scrollY
  aside.style.position = previousPosition
  window.scrollTo({ top: Math.max(0, flowTop - 150), behavior })
}

function TourGrid({ tours }: { tours: TourCardData[] }) {
  if (!tours.length) {
    return (
      <div className="place-detail__empty-tours">
        <div>
          <h3>No tours listed yet</h3>
          <p>New experiences are added regularly.</p>
        </div>
        <Link to="/tours">Browse all tours</Link>
      </div>
    )
  }
  return (
    <div className="tour-rail">
      {tours.slice(0, 9).map((tour) => (
        <TourCard
          key={tour.id}
          {...tour}
          hideFeatures
          imageClean
          compactDurationOnMobile
          bodyOfferBadgesOnMobile
        />
      ))}
    </div>
  )
}

export default function PlaceDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data, isLoading, isError } = usePlaceDetail(slug)
  const place = data?.place ?? null
  const handleBack = useBackNavigation('/places')

  // ── Cross-vertical "explore" modules ──────────────────────────────────
  // "Places near {name}" (the detail payload's nearby list) and "Restaurants
  // near {name}" (geo from the place's own coordinates). Mirrors the
  // prerenderer's blocks in prerenderController.
  const nearbyPlaces: PlaceSummary[] = useMemo(
    () =>
      (data?.nearby ?? [])
        .filter((item) => item.slug)
        .map((item) => {
          const placeKind =
            item.placeKind ??
            placeKindOf({
              name: item.name,
              category: item.category,
              listingGroup: item.listingGroup,
              primaryCategory: item.primaryCategory,
              placeType: item.placeType,
            })
          return {
            name: item.name,
            type: placeKind === 'city' || placeKind === 'town' ? placeKind : 'attraction',
            placeKind,
            placeType: item.placeType ?? null,
            listingGroup: item.listingGroup ?? null,
            primaryCategory: item.primaryCategory ?? null,
            city: item.town,
            region: item.region,
            lat: null,
            lng: null,
            slug: item.slug,
            image: item.heroImage,
            about: null,
            category: item.category,
            tourCount: item.tourCount,
            avgRating: item.avgRating,
            startingPrice: item.startingPrice,
          }
        }),
    [data?.nearby],
  )
  const placeRestaurantsQuery = useRestaurantVenues(
    place && place.latitude != null && place.longitude != null
      ? { lat: place.latitude, lng: place.longitude, radiusKm: 10, limit: 6 }
      : { city: place?.town || undefined, limit: 6 },
    { enabled: Boolean(place) },
  )
  const placeRestaurants = useMemo(
    () => placeRestaurantsQuery.data?.pages?.[0]?.venues ?? [],
    [placeRestaurantsQuery.data],
  )
  const placeMapPosition =
    place && place.latitude != null && place.longitude != null
      ? { lat: place.latitude, lng: place.longitude }
      : null
  const mapPlacesQuery = usePlacesDirectory({
    limit: 100,
    position: placeMapPosition,
    enabled: Boolean(place),
  })
  const mapNearbyPlaces = useMemo(() => {
    const rows = (mapPlacesQuery.data?.rows ?? []).filter((row) => row.slug)
    return rows
      .slice()
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
      .slice(0, 8)
  }, [mapPlacesQuery.data])
  const mapNearbyRestaurants = useMemo(
    () =>
      placeRestaurants.map((venue) => ({
        name: venue.name,
        slug: venue.slug,
        lat: venue.latitude ?? null,
        lng: venue.longitude ?? null,
        type: venue.cuisines?.length ? venue.cuisines.slice(0, 2).join(' · ') : 'Restaurant',
        city: venue.neighbourhood || venue.city,
        region: venue.region,
        image: venue.coverPhoto || venue.photos?.[0] || null,
      })),
    [placeRestaurants],
  )

  const cityPlace = place ? isCityPlace(place) : false

  // Sticky anchor-nav tabs. Only the sections that render are listed, so the
  // bar never shows a tab with nothing behind it.
  const sectionIds = useMemo(() => {
    const visit = place?.visit
    const hasLocation =
      (place?.latitude != null && place?.longitude != null) ||
      Boolean(visit?.address) ||
      Boolean(visit?.mapsUrl)
    const hasPlan =
      Boolean(parsePlaceHours(visit?.hours)) ||
      usefulNotes(visit?.visitorNotes, visit?.accessNote, visit?.bookingNotes).length > 0
    const ids = ['place-overview']
    if (hasPlan) {
      ids.push('place-plan')
    }
    ids.push('place-tours')
    if (hasLocation) ids.push('place-location')
    return ids
  }, [place])

  const [activeSection, setActiveSection] = useState(sectionIds[0] ?? 'place-overview')

  useEffect(() => {
    let frame = 0
    const sync = () => {
      frame = 0
      setActiveSection(activeSectionFor(sectionIds) ?? sectionIds[0])
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(sync)
    }
    sync()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [sectionIds])

  useEffect(() => {
    if (!place) return
    recordRecentPlace({
      id: place.id,
      slug: place.slug,
      name: place.name,
      image: place.heroImage,
      town: place.town,
      region: place.region,
      category: place.category,
      placeType: place.placeType,
      placeKind:
        place.placeKind ??
        placeKindOf({
          name: place.name,
          category: place.category,
          listingGroup: place.listingGroup,
          primaryCategory: place.primaryCategory,
          placeType: place.placeType,
        }),
      listingGroup: place.listingGroup ?? null,
      primaryCategory: place.primaryCategory ?? null,
      avgRating: place.avgRating,
      reviewAvgRating: place.reviewAvgRating ?? null,
      reviewCount: place.reviewCount ?? 0,
      tripadvisorRating: place.visit?.tripadvisor?.rating ?? null,
      tripadvisorReviewCount: place.visit?.tripadvisor?.reviews ?? null,
      startingPrice: place.startingPrice ?? null,
      tourCount: place.tourCount ?? 0,
      about: place.about ?? null,
      tags: place.tags ?? [],
    })
  }, [place])

  // Attractions use the direct "tours that include this place" association.
  const { data: attractionTours } = usePlaceTours(!cityPlace && place ? place.slug : null, 12)
  // Memoised so the rail below does not rebuild on every render while the
  // request is still in flight (`?? []` would hand out a fresh array each time).
  const directTours = useMemo(() => attractionTours ?? [], [attractionTours])

  // A place with no tour that names it falls back to the same place-scoped
  // listing the city pages use: /expedition/tours?place=<name> resolves the
  // place, matches name/tags/itinerary, then widens to a radius band and the
  // region (placeListing.js). That is the "tours near the place, or tours that
  // fit its theme" rail — and it is why the heading changes: the section must
  // not claim a visit that no itinerary makes.
  const usingNearbyFallback = !cityPlace && !!place && directTours.length === 0
  const { data: placeScoped } = useAllExpeditionTours({
    q: place?.name ?? '',
    enabled: !!place && (cityPlace || usingNearbyFallback),
  })

  const includingTours = useMemo<TourCardData[]>(() => {
    if (!place) return []
    if (cityPlace) return (placeScoped?.tours ?? []).slice(0, 9)
    if (directTours.length) return directTours.map(mapToTourCard).slice(0, 9)
    return (placeScoped?.tours ?? []).slice(0, 9)
  }, [cityPlace, directTours, place, placeScoped])

  // Wider nearby tours only enrich the location map; the rail above keeps its
  // curated "tours that include / near this place" list untouched. Use the
  // verified city-centroid ranking (the PostGIS geo filter is empty for tours
  // whose location_geom has not been populated yet), then keep only tours
  // within 50 km of the place's town.
  const placeNearbyCity = place?.town || place?.region || null
  const { data: nearbyTours } = useNearbyTours({
    city: placeNearbyCity,
    radiusKm: 50,
    limit: 12,
    enabled: Boolean(place && placeNearbyCity),
  })
  const mapNearbyTours = useMemo(
    () => (nearbyTours ?? []).filter((tour) => tour.distanceKm == null || tour.distanceKm <= 50),
    [nearbyTours],
  )

  if (isLoading) return <PlaceDetailSkeleton />

  if (isError || !place) return <NotFoundPage />

  const region = place.region ? `${place.region} Region` : null
  const location = [place.town, region].filter(Boolean).join(', ')
  // Place detail stays free of the generic family taxonomy: it reads as
  // filler beside the real description and practical facts. Keep the region
  // chip and any other grounded tags.
  const detailCategory =
    place.category && place.category.trim().toLowerCase() !== 'family & recreation'
      ? place.category
      : null
  const detailTags = (place.tags ?? []).filter((tag) => tag !== 'family')
  const showTagRow = Boolean(detailCategory || detailTags.length > 0 || region)
  const visit = place.visit ?? null
  const mapHref =
    place.latitude != null && place.longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`
      : visit?.mapsUrl ?? null
  const socialLinks = visit?.social
    ? Object.entries(visit.social).filter((entry): entry is [string, string] => Boolean(entry[1]))
    : []

  // Hours: a per-day table when the source published a timetable, plain text
  // otherwise. Notes: boilerplate ("Unverified. Check with the venue.") and
  // duplicates are dropped, so a place shows at most one card per sentence.
  const hoursDisplay = parsePlaceHours(visit?.hours)
  const openStatus = hoursDisplay?.kind === 'table' ? placeOpenStatus(hoursDisplay.rows) : null
  const todayLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long' })
  const noteCards = (() => {
    const entries: { label: string; text: string | null | undefined }[] = [
      { label: 'What to expect', text: visit?.visitorNotes },
      { label: 'Getting there', text: visit?.accessNote },
      { label: 'Booking & tickets', text: visit?.bookingNotes },
    ]
    // First slot wins when the same sentence fills two slots.
    const labels = new Map<string, string>()
    for (const entry of entries) {
      const key = String(entry.text ?? '').trim()
      if (key && !labels.has(key)) labels.set(key, entry.label)
    }
    return usefulNotes(...entries.map((entry) => entry.text)).map((text) => ({
      label: labels.get(text) ?? 'Good to know',
      text,
    }))
  })()
  const canonical = `${SITE_URL}/places/${place.slug}`
  const breadcrumb = [
    { name: 'Home', url: `${SITE_URL}/` },
    { name: 'Places', url: `${SITE_URL}/places` },
    ...(region ? [{ name: region, url: `${SITE_URL}/places?region=${encodeURIComponent(place.region as string)}` }] : []),
    { name: place.name, url: canonical },
  ]

  const nearbyList = (data?.nearby ?? []).filter((item) => item.slug)

  const faqs = buildPlaceFaqs(
    { ...place, visit: place.visit },
    { toursCount: Number(place.tourCount) || includingTours.length },
  )
  const cityHubSlug = slugifyCity(place.town || '')
  const faqSchema = buildFaqSchema(faqs)
  const entityLd = buildPlaceSchema({
    siteUrl: SITE_URL,
    place: { ...place, about: place.about || fallbackAbout(place) },
    nearbyPlaces: nearbyList.map((item) => ({ name: item.name, slug: item.slug })),
  })

  // Review mean once reviews exist; tour-derived rating until then.
  const displayRating = place.reviewCount && place.reviewAvgRating != null ? place.reviewAvgRating : place.avgRating

  // Same completeness rule as the backend sitemap + prerender. Prefer the
  // API's own directive; fall back to the local mirror for older payloads.
  const robots =
    place.seo?.robots ??
    evaluatePlaceSeo({
      about: place.about,
      town: place.town,
      region: place.region,
      latitude: place.latitude,
      longitude: place.longitude,
      heroImage: place.heroImage,
      visit: place.visit,
      hasGalleryImage: (place.gallery?.length ?? 0) > 0,
    }).robots

  return (
    <>
      <SEO
        title={`${place.name} | Places to Visit in Ghana`}
        robots={robots}
        description={
          place.about
            ? place.about.slice(0, 155)
            : `Visit ${place.name}${region ? ` in ${region}` : ''} — see tours and experiences that include it.`
        }
        image={place.heroImage || undefined}
        url={canonical}
        jsonLd={[
          entityLd,
          ...(faqSchema ? [faqSchema] : []),
          buildBreadcrumbSchema(breadcrumb),
          // Structured data for the cross-vertical modules: the same items
          // the visitor can click, mirrored as ItemLists (SEO.tsx contract).
          ...(nearbyPlaces.length
            ? [buildItemListSchema(nearbyPlaces.map((item) => ({
                name: item.name,
                url: `${SITE_URL}/places/${item.slug}`,
              })))]
            : []),
          ...(placeRestaurants.length
            ? [buildItemListSchema(placeRestaurants.map((venue) => ({
                name: venue.name,
                url: `${SITE_URL}/restaurants/${venue.slug}`,
              })))]
            : []),
        ]}
      />
      <main className="place-detail">
        <div className="place-detail__inner">
          <header className="place-detail__header">
            <div className="place-detail__header__main">
              <div className="place-detail__title-row">
                <h1>{place.name}</h1>
                {detailCategory && <span className="place-detail__badge">{detailCategory}</span>}
              </div>
              <div className="place-detail__meta">
                {displayRating != null && displayRating > 0 && (
                  <span className="place-detail__rating">
                    <Star size={15} aria-hidden="true" />
                    <strong>{displayRating.toFixed(1)}</strong>
                    {place.reviewCount ? (
                      <span className="place-detail__rating-count">
                        ({place.reviewCount.toLocaleString()} Travio {place.reviewCount === 1 ? 'review' : 'reviews'})
                      </span>
                    ) : (
                      place.visit?.tripadvisor?.reviews != null && (
                        <span className="place-detail__rating-count">
                          ({place.visit.tripadvisor.reviews.toLocaleString()})
                        </span>
                      )
                    )}
                  </span>
                )}
                {place.tourCount > 0 && (
                  <span>{place.tourCount} {place.tourCount === 1 ? 'experience' : 'experiences'}</span>
                )}
                {place.town && (
                  <span className="place-detail__place-pin">
                    <MapPin size={14} aria-hidden="true" /> {place.town}
                  </span>
                )}
              </div>
            </div>

            <div className="place-detail__actions">
              <SaveButton place={place} />
              <ShareButton title={place.name} />
              {mapHref && (
                <a
                  className="place-detail__action place-detail__action--primary"
                  href={mapHref}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Navigation size={16} aria-hidden="true" /> Directions
                </a>
              )}
            </div>
          </header>

          <nav className="place-detail__anchor-nav" aria-label="Place sections">
            {sectionIds.map((id) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(event) => handleInPageLink(event, id)}
                className={activeSection === id ? 'is-active' : undefined}
                aria-current={activeSection === id ? 'location' : undefined}
              >
                {SECTION_LABELS[id]}
              </a>
            ))}
          </nav>

          <div className="place-detail__body">
            <div className="place-detail__main">
              <PlaceGallery
                place={place}
                gallery={place.gallery ?? []}
                rating={displayRating}
                reviewCount={place.reviewCount ?? null}
                onBack={handleBack}
              />

              <section className="place-detail__section" id="place-overview" aria-label={`About ${place.name}`}>
                <p>{place.about || place.visit?.background || fallbackAbout(place)}</p>
                {showTagRow && (
                  <div className="place-detail__tags">
                    <PlaceTagChips tags={detailTags} />
                    {detailCategory && <span>{detailCategory}</span>}
                    {region && <span>{region}</span>}
                  </div>
                )}
              </section>

              {(hoursDisplay || noteCards.length > 0) && (
                <section className="place-detail__section" id="place-plan" aria-labelledby="place-plan-title">
                  <div className="place-detail__section-head">
                    <div>
                      <span className="place-detail__eyebrow">Before you go</span>
                      <h2 id="place-plan-title">Plan your visit</h2>
                    </div>
                  </div>

                  <div className="place-detail__facts-table">
                    {hoursDisplay && (
                      <div className="place-detail__facts-row">
                        <span className="place-detail__facts-label">Hours</span>
                        <div className="place-detail__facts-value">
                          {openStatus && (
                            <strong className={openStatus.open ? 'is-open' : 'is-closed'}>
                              {openStatus.text}
                            </strong>
                          )}
                          <span className="place-detail__facts-sub">
                            {hoursDisplay.kind === 'table'
                              ? `Today · ${hoursDisplay.rows.find((row) => row.day === todayLabel)?.value ?? 'Closed'}`
                              : hoursDisplay.note}
                          </span>
                          {hoursDisplay.kind === 'table' && (
                            <button
                              type="button"
                              className="place-detail__text-button"
                              onClick={scrollToHoursCard}
                            >
                              See all hours
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {location && (
                      <div className="place-detail__facts-row">
                        <span className="place-detail__facts-label">Location</span>
                        <div className="place-detail__facts-value">
                          <a className="place-detail__facts-link" href="#place-location">
                            {location}
                          </a>
                        </div>
                      </div>
                    )}

                    {noteCards.map((note) => (
                      <div className="place-detail__facts-row" key={note.label}>
                        <span className="place-detail__facts-label">{note.label}</span>
                        <div className="place-detail__facts-value">
                          <p>{note.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <PlaceReviewsSection slug={place.slug} />

              <section className="place-detail__section" id="place-tours" aria-labelledby="place-tours-title">
                <div className="place-detail__section-head">
                  <div>
                    <h2 id="place-tours-title">
                      {cityPlace
                        ? 'Nearby tours'
                        : usingNearbyFallback && includingTours.length > 0
                          ? `Tours and Experiences near ${place.name}`
                          : `Tours that include ${place.name}`}
                    </h2>
                  </div>
                </div>
                <TourGrid tours={includingTours} />
              </section>

              <NearbyExploreRail
                title={`More Places near ${place.name}`}
                seeAll={{
                  label: `See all places near ${place.name}`,
                  to: nearbyPlacesHref({
                    name: place.name,
                    lat: place.latitude,
                    lng: place.longitude,
                    region: place.region,
                  }),
                }}
                loading={isLoading}
                empty={nearbyPlaces.length === 0}
              >
                {nearbyPlaces.map((nearbyPlace, index) => (
                  <PlaceCard
                    key={nearbyPlace.slug || nearbyPlace.name}
                    place={nearbyPlace}
                    section="place-nearby"
                    position={index}
                  />
                ))}
              </NearbyExploreRail>
              <NearbyExploreRail
                title={`Restaurants near ${place.name}`}
                seeAll={{
                  label: `See all restaurants near ${place.name}`,
                  to: nearbyRestaurantsHref({
                    name: place.name,
                    lat: place.latitude,
                    lng: place.longitude,
                    city: place.town,
                  }, 10),
                }}
                loading={placeRestaurantsQuery.isPending}
                empty={placeRestaurants.length === 0}
              >
                {placeRestaurants.map((venue, index) => (
                  <RestaurantCard
                    key={venue.id}
                    venue={venue}
                    section="place-restaurants"
                    position={index}
                  />
                ))}
              </NearbyExploreRail>

            </div>
            <aside className="place-detail__aside" aria-label="Plan your visit">
              <section className="place-detail__side-card place-detail__side-card--cta">
                <h2>Tours & experiences</h2>
                <p>
                  {includingTours.length > 0
                    ? 'Find a guided tour that includes this place.'
                    : 'Nothing is listed here yet — browse the full catalogue instead.'}
                </p>
                <a
                  href={includingTours.length > 0 ? '#place-tours' : '/tours'}
                  onClick={
                    includingTours.length > 0
                      ? (event) => handleInPageLink(event, 'place-tours')
                      : undefined
                  }
                  className="place-detail__side-button place-detail__side-button--primary"
                >
                  {includingTours.length > 0 ? 'See options' : 'See all tours'}
                </a>
                {place.startingPrice != null && (
                  <div className="place-detail__price">
                    <span className="place-detail__price-label">Tours from</span>
                    <span className="place-detail__price-value">
                      ${Math.round(place.startingPrice)}
                    </span>
                  </div>
                )}
              </section>

              {(hoursDisplay || visit?.alternativeHours || visit?.hoursAdvisory) && (
                <section className="place-detail__side-card" id="hours">
                  <h2>Hours</h2>
                  {hoursDisplay?.kind === 'table' && (
                    <dl className="place-detail__side-rows place-detail__hours">
                      {hoursDisplay.rows.map((row) => (
                        <div key={row.day} className={row.day === todayLabel ? 'is-today' : undefined}>
                          <dt>{row.day}</dt>
                          <dd>{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {hoursDisplay?.kind === 'note' && (
                    <p className="place-detail__hours-note">{hoursDisplay.note}</p>
                  )}
                  {hoursDisplay?.kind === 'table' && hoursDisplay.advisory && (
                    <p className="place-detail__fact-note">{hoursDisplay.advisory}</p>
                  )}
                  {visit?.alternativeHours && (
                    <p className="place-detail__fact-note">
                      Also listed elsewhere: {visit.alternativeHours}
                    </p>
                  )}
                  {hoursCaveat(visit?.hoursStatus ?? null) && (
                    <p className="place-detail__fact-note">{hoursCaveat(visit?.hoursStatus ?? null)}</p>
                  )}
                  {visit?.hoursAdvisory && (
                    <p className="place-detail__fact-note">{visit.hoursAdvisory}</p>
                  )}
                </section>
              )}

              <section className="place-detail__side-card place-detail__side-card--good-to-know">
                <h2>Good to know</h2>
                <dl className="place-detail__side-rows">
                  {detailCategory && (
                    <div>
                      <dt>Type</dt>
                      <dd>{detailCategory}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Experiences</dt>
                    <dd>
                      {place.tourCount > 0
                        ? `${place.tourCount} ${place.tourCount === 1 ? 'tour or activity' : 'tours and activities'}`
                        : 'None listed yet'}
                    </dd>
                  </div>
                  {visit?.tripadvisor && (
                    <div>
                      <dt>Rating</dt>
                      <dd>
                        {visit.tripadvisor.rating.toFixed(1)} / 5
                        {visit.tripadvisor.reviews != null
                          ? ` · ${visit.tripadvisor.reviews.toLocaleString()} reviews`
                          : ''}
                      </dd>
                    </div>
                  )}
                  {visit?.phone && (
                    <div>
                      <dt>Phone</dt>
                      <dd>
                        <a href={`tel:${visit.phone.replace(/[^\d+]/g, '')}`}>{visit.phone}</a>
                      </dd>
                    </div>
                  )}
                  {visit?.website && (
                    <div>
                      <dt>Website</dt>
                      <dd>
                        <a href={websiteHref(visit.website)} target="_blank" rel="noreferrer">
                          {websiteLabel(visit.website)}
                        </a>
                      </dd>
                    </div>
                  )}
                  {visit?.email && (
                    <div>
                      <dt>Email</dt>
                      <dd>
                        <a href={`mailto:${visit.email}`}>{visit.email}</a>
                      </dd>
                    </div>
                  )}
                </dl>

                {socialLinks.length > 0 && (
                  <div className="place-detail__social">
                    {socialLinks.map(([network, url]) => (
                      <a key={network} href={websiteHref(url)} target="_blank" rel="noreferrer">
                        {SOCIAL_LABELS[network] ?? network}
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </section>


              <section
                className="place-detail__side-card place-detail__side-card--location"
                id="place-location"
                aria-labelledby="place-location-card-title"
              >
                <h2 id="place-location-card-title">Location</h2>
                <div className="place-detail__map-square">
                  {place.latitude != null && place.longitude != null ? (
                    <DeferredLocationMap
                      entityKind="place"
                      placeName={place.name}
                      latitude={place.latitude}
                      longitude={place.longitude}
                      railTours={includingTours}
                      nearbyTours={mapNearbyTours}
                      nearbyPlaces={mapNearbyPlaces}
                      nearbyRestaurants={mapNearbyRestaurants}
                    />
                  ) : (
                    <div className="place-detail__map-empty">
                      <MapPin size={22} aria-hidden="true" />
                      <strong>Map pin coming soon</strong>
                    </div>
                  )}
                </div>
                <strong className="place-detail__location-name">{place.name}</strong>
                {location && <p className="place-detail__location-sub">{location}</p>}
                {mapHref && (
                  <a
                    className="place-detail__side-button place-detail__side-button--small place-detail__location-link"
                    href={mapHref}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Navigation size={14} aria-hidden="true" /> Open in Google Maps
                  </a>
                )}
              </section>

              <section className="place-detail__side-card place-detail__side-card--trust">
                <ShieldCheck size={18} aria-hidden="true" />
                <p>
                  Sourced from public listings and verified against the place’s own channels.
                  Details can change — confirm before you travel.
                </p>
              </section>
            </aside>
          </div>
        </div>
        <EntityFaqSection faqs={faqs} className="place-detail__section place-detail__faq" />
        {cityHubSlug && (
          <p className="place-detail__hub-link">
            <Link to={cityHubPath(cityHubSlug)}>Explore {place.town}: restaurants, places and tours</Link>
            {' · '}
            <Link to={cityHubPath(cityHubSlug, 'restaurants')}>Restaurants in {place.town}</Link>
            {' · '}
            <Link to={cityHubPath(cityHubSlug, 'places')}>Places in {place.town}</Link>
          </p>
        )}
        <div className="place-detail__mobile-cta">
          <div className="place-detail__mobile-cta__price">
            {place.startingPrice != null ? (
              <>
                <span className="place-detail__mobile-cta__label">Tours from</span>
                <span className="place-detail__mobile-cta__value">
                  ${Math.round(place.startingPrice)}
                </span>
              </>
            ) : (
              <>
                <span className="place-detail__mobile-cta__label">
                  {cityPlace ? 'Nearby tours' : 'Tours & experiences'}
                </span>
                <span className="place-detail__mobile-cta__value">
                  {place.tourCount > 0
                    ? `${place.tourCount} ${place.tourCount === 1 ? 'option' : 'options'}`
                    : 'Browse'}
                </span>
              </>
            )}
          </div>
          <a
            href={includingTours.length > 0 ? '#place-tours' : '/tours'}
            onClick={
              includingTours.length > 0
                ? (event) => handleInPageLink(event, 'place-tours')
                : undefined
            }
            className="place-detail__mobile-cta__button"
          >
            {includingTours.length > 0 ? 'View tours' : 'Browse all tours'}
          </a>
        </div>
        <Footer />
      </main>
    </>
  )
}
