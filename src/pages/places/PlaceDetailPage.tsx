import { Fragment, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  Check,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react'
import SEO, { SITE_URL, buildBreadcrumbSchema } from '../../components/SEO'
import Footer from '../../components/Footer'
import { PlaceTagChips } from '../../components/PlaceCard'
import GalleryDialog from '../tour-detail/GalleryDialog'
import TourCard from '../../components/TourCard'
import OptimizedImage from '../../components/shared/OptimizedImage'
import NotFoundPage from '../NotFoundPage'
import { usePlaceDetail, type PlaceDetail, type PlaceSummary } from '../../hooks/usePlaces'
import { useAttractionTours, mapToTourCard } from '../../hooks/useHomepageSections'
import { useAllExpeditionTours } from '../../hooks/useExpeditionTours'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { recordRecentPlace } from '../../lib/placeHistory'
import PlaceReviewsSection from '../../components/place-reviews/PlaceReviewsSection'
import StarRating from '../../components/StarRating'
import { usePlaceReviews } from '../../hooks/usePlaceReviews'
import { scrollToSection } from '../../lib/scrollToTop'
import { prefetchLightboxImages } from '../../lib/prefetchImages'
import { addressLines, parsePlaceHours, placeOpenStatus, usefulNotes } from '../../lib/placeVisitInfo'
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

const EXTERNAL_REVIEW_SOURCES: Record<string, string> = {
  TRIPADVISOR: 'Tripadvisor',
  GOOGLE_MAPS: 'Google Maps',
}

function formatReviewMonth(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

/** Hours sharing a published source are shown plainly; the rest get a caveat. */
function hoursCaveat(status: string | null) {
  if (!status) return null
  return /^Published/i.test(status) ? null : 'Hours can change — confirm before you travel.'
}

/**
 * Keyless OpenStreetMap preview centred on the place — the same embed the
 * restaurant detail page uses, so the two verticals share one map treatment.
 * Without coordinates the page falls back to the address instead of guessing.
 */
function mapPreviewUrl(lat: number, lng: number): string {
  const latSpan = 0.0042
  const lngSpan = latSpan * 1.55
  const bbox = [lng - lngSpan, lat - latSpan, lng + lngSpan, lat + latSpan]
    .map((value) => value.toFixed(5))
    .join('%2C')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(
    5,
  )}%2C${lng.toFixed(5)}`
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
}: {
  place: PlaceDetail['place']
  gallery?: { url: string; credit: string | null; license: string | null }[]
  heroCredit?: string | null
  heroLicense?: string | null
}) {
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

  // Warm the viewer's full-size photos while idle: the first "next" click then
  // paints from cache instead of starting a fresh CDN request.
  useEffect(() => prefetchLightboxImages(images), [images])

  const credits = useMemo(() => {
    const seen = new Set<string>()
    const lines: string[] = []
    // The hero is not part of `gallery`, so its credit is added first. Every
    // CC BY / CC BY-SA hero needs this line; without it the photo is unattributed.
    const heroLabel = place.heroCredit
      ? place.heroLicense
        ? `${place.heroCredit} — ${place.heroLicense}`
        : place.heroCredit
      : null
    if (heroLabel) {
      seen.add(heroLabel)
      lines.push(heroLabel)
    }
    for (const item of gallery) {
      const credit = item.credit?.trim()
      const license = item.license?.trim()
      const label = credit && license ? `${credit} — ${license}` : credit || license
      if (label && !seen.has(label)) {
        seen.add(label)
        lines.push(label)
      }
    }
    return lines
  }, [gallery, place.heroCredit, place.heroLicense])

  const [galleryOpen, setGalleryOpen] = useState(false)
  const [galleryIndex, setGalleryIndex] = useState(0)

  return (
    <>
      <section
        className={`rd-gallery${images.length === 1 ? ' rd-gallery--single' : ''}`}
        aria-label={`Photos of ${place.name}`}
      >
        {images.length > 0 ? (
          <>
            <button
              type="button"
              className="rd-gallery__main"
              onClick={() => {
                setGalleryIndex(0)
                setGalleryOpen(true)
              }}
              aria-label={`View all ${images.length} photos`}
            >
              <OptimizedImage
                src={images[0]}
                alt={`${place.name} photo 1`}
                width={650}
                height={400}
                fit="crop"
                sizes="(max-width: 900px) 92vw, 45vw"
                priority
                lqip
              />
              {images.length > 1 && (
                <span className="rd-gallery__count" aria-hidden="true">
                  <Camera size={19} strokeWidth={2} />
                  {images.length}
                </span>
              )}
            </button>
            {images.length > 1 && (
              <div className="rd-gallery__tiles">
                {images.slice(1, 4).map((image, index) => (
                  <button
                    key={image}
                    type="button"
                    className="rd-gallery__tile"
                    onClick={() => {
                      setGalleryIndex(index + 1)
                      setGalleryOpen(true)
                    }}
                    aria-label={`Open photo ${index + 2} of ${images.length}`}
                  >
                    <OptimizedImage
                      src={image}
                      alt=""
                      width={220}
                      height={160}
                      fit="crop"
                      sizes="(max-width: 900px) 30vw, 200px"
                    />
                    <span className="rd-gallery__tile-count">
                      {index + 2} / {images.length}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {images.length === 1 && (
              <div className="rd-gallery__side">
                <span className="rd-gallery__side-icon">
                  <Camera size={19} aria-hidden="true" />
                </span>
                <strong>1 place photo</strong>
                <p>This place is still building its photo library. More photos are added as we verify them.</p>
              </div>
            )}
          </>
        ) : (
          <div className="rd-gallery__empty">Photos will be added when this place is verified.</div>
        )}
      </section>

      {credits.length > 0 && (
        <p className="place-gallery__credits">Photos: {credits.join(' · ')}</p>
      )}

      <GalleryDialog
        key={`${galleryOpen ? 'open' : 'closed'}-${galleryIndex}`}
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        images={images}
        initialIndex={galleryIndex}
        fallbackImage={FALLBACK_IMAGE}
      />
    </>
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
    <div className="place-detail__tour-grid">
      {tours.slice(0, 9).map((tour) => (
        <TourCard
          key={tour.id}
          {...tour}
          hideFeatures
          imageClean
          compactDurationOnMobile
          bodyOfferBadgesOnMobile
          openInNewTab
        />
      ))}
    </div>
  )
}

export default function PlaceDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data, isLoading, isError } = usePlaceDetail(slug)
  const place = data?.place ?? null

  // The "Why travellers love this" rail reads the same query as the reviews
  // section (identical key), so this is a cache read, not a second request.
  const placeReviews = usePlaceReviews(place?.slug)
  const lovedReviews = useMemo(() => {
    const rows = (placeReviews.data?.pages ?? []).flatMap((page) => page.reviews)
    return rows.filter((review) => review.rating >= 4).slice(0, 3)
  }, [placeReviews.data])
  // The selected highlight for this place (an imported paraphrase). Only a
  // published one reaches the client; samples never do.
  const highlightReview = useMemo(
    () => placeReviews.data?.pages?.[0]?.highlight ?? null,
    [placeReviews.data],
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
      avgRating: place.avgRating,
    })
  }, [place])

  // Attractions use the direct "tours that include this place" association.
  const { data: attractionTours } = useAttractionTours(!cityPlace && place ? place.name : null, 12)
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

  if (isLoading) {
    return (
      <>
        <div className="place-detail place-detail--loading" aria-busy="true">
          <div className="place-detail__inner">
            <div className="place-detail__skeleton place-detail__skeleton--crumb" />
            <div className="place-detail__skeleton place-detail__skeleton--title" />
            {/* The gallery mosaic, in the loaded gallery's own split and box. */}
            <div className="place-detail__skeleton-gallery">
              <div className="place-detail__skeleton place-detail__skeleton--gallery-main" />
              <div className="place-detail__skeleton-gallery__tiles">
                <div className="place-detail__skeleton place-detail__skeleton--gallery-tile" />
                <div className="place-detail__skeleton place-detail__skeleton--gallery-tile" />
                <div className="place-detail__skeleton place-detail__skeleton--gallery-tile" />
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </>
    )
  }

  if (isError || !place) return <NotFoundPage />

  const region = place.region ? `${place.region} Region` : null
  const location = [place.town, region].filter(Boolean).join(', ')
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
  const address = addressLines(visit?.address)
  const canonical = `${SITE_URL}/places/${place.slug}`
  const breadcrumb = [
    { name: 'Home', url: `${SITE_URL}/` },
    { name: 'Places', url: `${SITE_URL}/places` },
    ...(region ? [{ name: region, url: `${SITE_URL}/places?region=${encodeURIComponent(place.region as string)}` }] : []),
    { name: place.name, url: canonical },
  ]

  const nearbyList = (data?.nearby ?? []).filter((item) => item.slug)

  const entityLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': cityPlace ? 'TouristDestination' : 'TouristAttraction',
    name: place.name,
    description: place.about || fallbackAbout(place),
    url: canonical,
    ...(place.heroImage ? { image: place.heroImage } : {}),
    ...(place.latitude != null && place.longitude != null
      ? { geo: { '@type': 'GeoCoordinates', latitude: place.latitude, longitude: place.longitude } }
      : {}),
    address: {
      '@type': 'PostalAddress',
      addressLocality: place.town || undefined,
      addressRegion: region || undefined,
      addressCountry: 'GH',
    },
    ...(cityPlace && nearbyList.length > 0
      ? {
          includesAttraction: nearbyList.slice(0, 10).map((item) => ({
            '@type': 'TouristAttraction',
            name: item.name,
            url: `${SITE_URL}/places/${item.slug}`,
          })),
        }
      : {}),
  }

  // Review mean once reviews exist; tour-derived rating until then.
  const displayRating = place.reviewCount && place.reviewAvgRating != null ? place.reviewAvgRating : place.avgRating

  return (
    <>
      <SEO
        title={`${place.name} | Places to Visit in Ghana`}
        description={
          place.about
            ? place.about.slice(0, 155)
            : `Visit ${place.name}${region ? ` in ${region}` : ''} — see tours and experiences that include it.`
        }
        image={place.heroImage || undefined}
        url={canonical}
        jsonLd={[entityLd, buildBreadcrumbSchema(breadcrumb)]}
      />
      <main className="place-detail">
        <div className="place-detail__inner">
          <nav className="place-detail__crumbs" aria-label="Breadcrumb">
            <Link to="/">Ghana</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link to="/places">Places</Link>
            {region && (
              <>
                <ChevronRight size={13} aria-hidden="true" />
                <Link to={`/places?region=${encodeURIComponent(place.region as string)}`}>{region}</Link>
              </>
            )}
            <ChevronRight size={13} aria-hidden="true" />
            <span aria-current="page">{place.name}</span>
          </nav>

          <Link to="/places" className="place-detail__back">
            <ArrowLeft size={15} aria-hidden="true" /> See all places
          </Link>

          <header className="place-detail__header">
            <div className="place-detail__header__main">
              <div className="place-detail__title-row">
                <h1>{place.name}</h1>
                {place.category && <span className="place-detail__badge">{place.category}</span>}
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
              />

              <section className="place-detail__section" id="place-overview" aria-labelledby="place-about">
                <div className="place-detail__section-head">
                  <div>
                    <span className="place-detail__eyebrow">The essentials</span>
                    <h2 id="place-about">About {place.name}</h2>
                  </div>
                </div>
                <p>{place.about || place.visit?.background || fallbackAbout(place)}</p>
                {place.category && (
                  <div className="place-detail__tags">
                    <PlaceTagChips tags={place.tags} />
                    <span>{place.category}</span>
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

              <section className="place-detail__section" id="place-tours" aria-labelledby="place-tours-title">
                <div className="place-detail__section-head">
                  <div>
                    <h2 id="place-tours-title">
                      {cityPlace
                        ? 'Nearby tours'
                        : usingNearbyFallback && includingTours.length > 0
                          ? `Experiences near ${place.name}`
                          : `Tours that include ${place.name}`}
                    </h2>
                  </div>
                </div>
                <TourGrid tours={includingTours} />
              </section>

              {(mapHref || visit?.address) && (
                <section className="place-detail__section place-detail__location" id="place-location" aria-labelledby="place-location-title">
                  <div className="place-detail__section-head">
                    <div>
                      <span className="place-detail__eyebrow">Getting there</span>
                      <h2 id="place-location-title">Location</h2>
                    </div>
                  </div>
                  <div className="place-detail__location-grid">
                    <div className="place-detail__map">
                      {place.latitude != null && place.longitude != null ? (
                        <iframe
                          title={`Map showing ${place.name}`}
                          src={mapPreviewUrl(place.latitude, place.longitude)}
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      ) : (
                        <div className="place-detail__map-empty">
                          <MapPin size={24} aria-hidden="true" />
                          <strong>Map pin coming soon</strong>
                          <span>{address[0] || location}</span>
                        </div>
                      )}
                    </div>
                    <div className="place-detail__location-copy">
                      <span className="place-detail__eyebrow">Find your way</span>
                      <strong>
                        {address.length > 0
                          ? address.map((line, index) => (
                              <Fragment key={line}>
                                {index > 0 && <br />}
                                {line}
                              </Fragment>
                            ))
                          : place.name}
                      </strong>
                      <p>{location}</p>
                      {mapHref && (
                        <div className="place-detail__location-actions">
                          <a
                            className="place-detail__side-button place-detail__side-button--small"
                            href={mapHref}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <Navigation size={14} aria-hidden="true" /> Open in Google Maps
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              )}

              <section className="place-detail__section place-love" aria-labelledby="why-love">
                <div className="place-detail__section-head">
                  <div>
                    <span className="place-detail__eyebrow">Traveller sentiment</span>
                    <h2 id="why-love">Why travellers love this</h2>
                  </div>
                </div>

                {lovedReviews.length > 0 ? (
                  <div className="place-love__rail">
                    {lovedReviews.map((review) => (
                      <article key={review.id} className="place-love__card">
                        <StarRating value={review.rating} size={14} />
                        <h3>{review.title || 'A recent visit'}</h3>
                        <p>{review.body}</p>
                        <span>{review.author.name || 'Travio traveller'}</span>
                      </article>
                    ))}
                  </div>
                ) : highlightReview ? (
                  <div className="place-love__rail place-love__rail--highlight">
                    <article className="place-love__card place-love__card--highlight">
                      <span className="place-love__tag">
                        {highlightReview.isSample
                          ? 'Highlight'
                          : `Highlight · ${EXTERNAL_REVIEW_SOURCES[highlightReview.externalSource || ''] || 'Web review'}`}
                      </span>
                      <StarRating value={highlightReview.rating} size={14} />
                      <h3>{highlightReview.title || 'A traveller highlight'}</h3>
                      <p>{highlightReview.body}</p>
                      <span>
                        {highlightReview.isSample
                          ? `${highlightReview.author.name || 'Traveller'}${formatReviewMonth(highlightReview.visitedAt || highlightReview.createdAt) ? ` · ${formatReviewMonth(highlightReview.visitedAt || highlightReview.createdAt)}` : ''}`
                          : `${EXTERNAL_REVIEW_SOURCES[highlightReview.externalSource || ''] || 'Web review'}${formatReviewMonth(highlightReview.visitedAt || highlightReview.externalPublishedOn) ? ` · ${formatReviewMonth(highlightReview.visitedAt || highlightReview.externalPublishedOn)}` : ''}`}
                      </span>
                    </article>
                  </div>
                ) : visit?.tripadvisor ? (
                  // Outside scores stay outside: the star, the count and the
                  // link are Tripadvisor's, never blended into Travio's mean.
                  <div className="place-love__external">
                    <div className="place-love__score">
                      <strong>{visit.tripadvisor.rating.toFixed(1)}</strong>
                      <StarRating value={visit.tripadvisor.rating} size={18} />
                      <span>
                        {visit.tripadvisor.reviews != null
                          ? `${visit.tripadvisor.reviews.toLocaleString()} reviews on Tripadvisor`
                          : 'Rated on Tripadvisor'}
                      </span>
                    </div>
                    <div>
                      <h3>A traveller favourite, according to Tripadvisor</h3>
                      <p>
                        We keep outside scores separate from Travio ratings. Read the full review
                        history on Tripadvisor while our own traveller reviews build.
                      </p>
                      {visit.tripadvisor.url && (
                        <a href={visit.tripadvisor.url} target="_blank" rel="noreferrer">
                          Read on Tripadvisor <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="place-love__empty">
                    <Sparkles size={20} aria-hidden="true" />
                    <div>
                      <h3>Be the first to put this place on the map</h3>
                      <p>Share a visit and help the next traveller choose well.</p>
                    </div>
                    <Link to={`/places/${place.slug}/review`}>Write a review</Link>
                  </div>
                )}
              </section>

              <PlaceReviewsSection slug={place.slug} />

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

              <section className="place-detail__side-card">
                <h2>Good to know</h2>
                <dl className="place-detail__side-rows">
                  {place.category && (
                    <div>
                      <dt>Type</dt>
                      <dd>{place.category}</dd>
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
