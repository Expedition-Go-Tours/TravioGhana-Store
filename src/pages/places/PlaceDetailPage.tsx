import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Check,
  Heart,
  MapPin,
  Share2,
  Star,
  Tag,
  Ticket,
} from 'lucide-react'
import SEO, { SITE_URL, buildBreadcrumbSchema } from '../../components/SEO'
import Footer from '../../components/Footer'
import CardRail from '../../components/places/CardRail'
import PlaceCard, { PlaceTagChips } from '../../components/PlaceCard'
import GalleryDialog from '../tour-detail/GalleryDialog'
import TourCard from '../../components/TourCard'
import OptimizedImage from '../../components/shared/OptimizedImage'
import NotFoundPage from '../NotFoundPage'
import { usePlaceDetail, type PlaceDetail, type PlaceSummary } from '../../hooks/usePlaces'
import { useAttractionTours, mapToTourCard } from '../../hooks/useHomepageSections'
import { useAllExpeditionTours } from '../../hooks/useExpeditionTours'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { recordRecentPlace, useRecentPlaces } from '../../lib/placeHistory'
import { toPlaceWishlistItem, useOptionalWishlist } from '../../context/WishlistContext'
import './PlaceDetailPage.css'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80'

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

function PlaceGallery({
  place,
  photos,
  fallbackPhotos = [],
  gallery = [],
}: {
  place: PlaceDetail['place']
  photos: string[]
  fallbackPhotos?: string[]
  gallery?: { url: string; credit: string | null; license: string | null }[]
}) {
  const images = useMemo(() => {
    // Rights-cleared gallery media lead; tour photos only backfill places that
    // have no gallery of their own, so a tour cover never stands in for a place.
    const galleryUrls = gallery
      .map((item) => item.url)
      .filter((url): url is string => typeof url === 'string' && url.length > 0)
    const primary = galleryUrls.length > 0 ? galleryUrls : photos
    const all = [place.heroImage, ...primary, ...fallbackPhotos]
      .filter((value): value is string => typeof value === 'string' && value.length > 0)
    return [...new Set(all)]
  }, [gallery, photos, fallbackPhotos, place.heroImage])

  const credits = useMemo(() => {
    const seen = new Set<string>()
    const lines: string[] = []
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
  }, [gallery])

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
                width={900}
                height={560}
                fit="crop"
                sizes="(max-width: 900px) 92vw, 45vw"
                priority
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
                      width={300}
                      height={220}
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

function TourGrid({ tours }: { tours: TourCardData[] }) {
  if (!tours.length) {
    return (
      <div className="place-detail__empty-tours">
        <p>No tours are linked to this place yet. New experiences are added regularly.</p>
        <Link to="/tours">Browse all Ghana tours</Link>
      </div>
    )
  }
  return (
    <div className="place-detail__tour-grid">
      {tours.slice(0, 9).map((tour) => (
        <TourCard key={tour.id} {...tour} hideFeatures />
      ))}
    </div>
  )
}

export default function PlaceDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data, isLoading, isError } = usePlaceDetail(slug)
  const place = data?.place ?? null
  const cityPlace = place ? isCityPlace(place) : false
  const recentPlaces = useRecentPlaces()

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
  // Cities (and the nearby rail for attractions) use the server's place scope.
  const { data: placeScoped } = useAllExpeditionTours({
    q: place ? (cityPlace ? place.name : place.town || place.name) : '',
    enabled: !!place,
  })

  const includingTours = useMemo<TourCardData[]>(() => {
    if (!place) return []
    if (cityPlace) return (placeScoped?.tours ?? []).slice(0, 9)
    return (attractionTours ?? []).map(mapToTourCard).slice(0, 9)
  }, [attractionTours, cityPlace, place, placeScoped])

  const nearbyTours = useMemo<TourCardData[]>(() => {
    if (!place || cityPlace) return []
    const includingIds = new Set(includingTours.map((tour) => tour.id))
    return (placeScoped?.tours ?? []).filter((tour) => !includingIds.has(tour.id)).slice(0, 6)
  }, [cityPlace, includingTours, place, placeScoped])

  const recentlyViewed = useMemo(
    () => recentPlaces
      .filter((item) => item.slug !== place?.slug)
      .slice(0, 8)
      .map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
        type: item.placeType || ('attraction' as const),
        city: item.town,
        region: item.region,
        lat: null,
        lng: null,
        image: item.image,
        about: null,
        category: item.category,
        tourCount: 0,
        avgRating: item.avgRating ?? null,
        startingPrice: null,
      })),
    [place?.slug, recentPlaces],
  )

  const nearbyPhotos = useMemo(
    () => (data?.nearby ?? []).map((item) => item.heroImage).filter((value): value is string => !!value),
    [data?.nearby],
  )

  const galleryPhotos = useMemo(() => {
    const photos: string[] = []
    for (const tour of includingTours) {
      for (const photo of tour.photos ?? []) {
        if (photo && photo !== place?.heroImage && !photos.includes(photo)) photos.push(photo)
      }
      if (photos.length >= 4) break
    }
    return photos
  }, [includingTours, place?.heroImage])

  if (isLoading) {
    return (
      <>
        <div className="place-detail place-detail--loading" aria-busy="true">
          <div className="place-detail__inner">
            <div className="place-detail__skeleton place-detail__skeleton--crumb" />
            <div className="place-detail__skeleton place-detail__skeleton--title" />
            <div className="place-detail__skeleton place-detail__skeleton--gallery" />
          </div>
        </div>
        <Footer />
      </>
    )
  }

  if (isError || !place) return <NotFoundPage />

  const region = place.region ? `${place.region} Region` : null
  const location = [place.town, region].filter(Boolean).join(', ')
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

          <div className="place-detail__title-row">
            <div>
              <h1>{place.name}</h1>
              <div className="place-detail__meta">
                {place.avgRating != null && place.avgRating > 0 && (
                  <span className="place-detail__rating">
                    <Star size={15} aria-hidden="true" />
                    {place.avgRating.toFixed(1)}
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
            </div>
          </div>

          <div className="place-detail__body">
            <div className="place-detail__main">
              <PlaceGallery
                place={place}
                photos={galleryPhotos}
                fallbackPhotos={nearbyPhotos}
                gallery={place.gallery ?? []}
              />

              <section className="place-detail__section" aria-labelledby="place-about">
                <h2 id="place-about">About</h2>
                <p>{place.about || fallbackAbout(place)}</p>
                {place.category && (
                  <div className="place-detail__tags">
                    <PlaceTagChips tags={place.tags} />
                    <span>{place.category}</span>
                    {region && <span>{region}</span>}
                  </div>
                )}
              </section>

              <section className="place-detail__section" id="place-tours" aria-labelledby="place-tours-title">
                <div className="place-detail__section-head">
                  <div>
                    <h2 id="place-tours-title">
                      {cityPlace ? 'Nearby tours' : `Tours that include ${place.name}`}
                    </h2>
                    <p>
                      {includingTours.length > 0
                        ? 'Pick a guide and let them handle the route, the tickets and the timing.'
                        : 'We are still connecting guides to this place.'}
                    </p>
                  </div>
                </div>
                <TourGrid tours={includingTours} />
              </section>

              {!cityPlace && nearbyTours.length > 0 && (
                <section className="place-detail__section" aria-labelledby="place-nearby-tours">
                  <h2 id="place-nearby-tours">Nearby tours</h2>
                  <p className="place-detail__section-sub">
                    Experiences around {place.town || place.region || 'this part of Ghana'} that do not
                    necessarily stop at {place.name}.
                  </p>
                  <TourGrid tours={nearbyTours} />
                </section>
              )}

            </div>

            <aside className="place-detail__aside" aria-label="Plan your visit">
              <div className="place-detail__card">
                <h2>Tours &amp; experiences</h2>
                <p>Find a guided tour that includes this place.</p>
                <a href="#place-tours" className="place-detail__cta">
                  {includingTours.length > 0 ? 'See options' : 'Browse all tours'}
                </a>
              </div>

              <div className="place-detail__card place-detail__card--info">
                <h2>Good to know</h2>
                <ul className="place-detail__facts">
                  {location && (
                    <li>
                      <MapPin size={16} aria-hidden="true" />
                      <div>
                        <span className="place-detail__fact-label">Location</span>
                        <span className="place-detail__fact-value">{location}</span>
                      </div>
                    </li>
                  )}
                  {place.category && (
                    <li>
                      <Tag size={16} aria-hidden="true" />
                      <div>
                        <span className="place-detail__fact-label">Type</span>
                        <span className="place-detail__fact-value">{place.category}</span>
                      </div>
                    </li>
                  )}
                  <li>
                    <Ticket size={16} aria-hidden="true" />
                    <div>
                      <span className="place-detail__fact-label">Experiences</span>
                      <span className="place-detail__fact-value">
                        {place.tourCount > 0
                          ? `${place.tourCount} ${place.tourCount === 1 ? 'tour or activity' : 'tours and activities'}`
                          : 'None listed yet'}
                      </span>
                    </div>
                  </li>
                </ul>

                {place.startingPrice != null && (
                  <div className="place-detail__price">
                    <span className="place-detail__price-label">Tours from</span>
                    <span className="place-detail__price-value">
                      ${Math.round(place.startingPrice)}
                    </span>
                  </div>
                )}

                {place.latitude != null && place.longitude != null && (
                  <a
                    className="place-detail__map-btn"
                    href={`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open in Google Maps
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                )}
              </div>
            </aside>
          </div>

          {recentlyViewed.length > 0 && (
            <CardRail title="Recently viewed">
              {recentlyViewed.map((item) => (
                <div className="card-rail__item" key={item.slug}>
                  <PlaceCard place={item} />
                </div>
              ))}
            </CardRail>
          )}
        </div>
        <Footer />
      </main>
    </>
  )
}
