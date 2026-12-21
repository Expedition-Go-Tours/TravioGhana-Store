/**
 * Shared entity JSON-LD builders mirrored from
 * Expedition-Go-Backend-v2/src/core/services/entitySchema.js.
 *
 * Keep both sides identical — src/test/entityContent.test.ts and the backend's
 * __tests__/unit/entityContent.test.js assert the same fixture outputs.
 */

import {
  priceRangeLabel,
  openingHoursSpecification,
  amenityLabel,
  type CrawlerReview,
  type FaqItem,
} from './entityContent'

type JsonLdNode = Record<string, unknown>

function compact(obj: Record<string, unknown>): JsonLdNode {
  const out: JsonLdNode = {}
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined || value === null) continue
    if (Array.isArray(value) && value.length === 0) continue
    out[key] = value
  }
  return out
}

export interface RestaurantSchemaVenue {
  slug?: string | null
  name?: string | null
  description?: string | null
  latitude?: number | null
  longitude?: number | null
  cuisines?: string[] | null
  amenities?: string[] | null
  hours?: unknown
  coverPhoto?: string | null
  photos?: string[] | null
  rating?: number | null
  reviewCount?: number | null
  addressLine?: string | null
  city?: string | null
  region?: string | null
  country?: string | null
  phone?: string | null
  priceBand?: number | null
  menuUrl?: string | null
}

export interface PlaceSchemaPlace {
  slug?: string | null
  name?: string | null
  about?: string | null
  placeType?: string | null
  category?: string | null
  town?: string | null
  city?: string | null
  region?: string | null
  latitude?: number | null
  longitude?: number | null
  heroImage?: string | null
  gallery?: Array<{ url?: string | null } | string> | null
  visit?: {
    background?: string | null
    hours?: string | null
    hoursAdvisory?: string | null
    address?: string | null
    visitorNotes?: string | null
    accessNote?: string | null
    bookingNotes?: string | null
  } | null
  visitInfo?: {
    background?: string | null
    hours?: string | null
    hoursAdvisory?: string | null
    address?: string | null
    visitorNotes?: string | null
    accessNote?: string | null
    bookingNotes?: string | null
  } | null
  reviewAvgRating?: number | null
  reviewCount?: number | null
}

export interface NearbyPlaceRef {
  name?: string | null
  slug?: string | null
}

export interface CityHubSchemaHub {
  slug?: string | null
  city?: string | null
  region?: string | null
  description?: string | null
}

export interface CityHubSchemaItem {
  name: string
  url: string
  image?: string
}

export function isCityPlace(place: PlaceSchemaPlace = {}): boolean {
  return (
    place.placeType === 'Major City' ||
    place.placeType === 'Town' ||
    place.category === 'City / Town'
  )
}

function regionLabel(region?: string | null): string | undefined {
  const value = String(region || '').trim()
  if (!value) return undefined
  return /region$/i.test(value) ? value : `${value} Region`
}

export function buildFaqSchema(faqs: FaqItem[] = []): JsonLdNode | null {
  if (!Array.isArray(faqs) || faqs.length === 0) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  }
}

export function buildReviewNodes(reviews: CrawlerReview[] = []): JsonLdNode[] {
  return (reviews || [])
    .filter((review) => review && String(review.body || '').trim())
    .map((review) =>
      compact({
        '@type': 'Review',
        author: {
          '@type': 'Person',
          name: review.author || 'Travio traveller',
        },
        ...(review.date ? { datePublished: String(review.date) } : {}),
        reviewBody: String(review.body).trim(),
        ...(review.rating != null
          ? {
              reviewRating: {
                '@type': 'Rating',
                ratingValue: Number(review.rating),
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
      }),
    )
}

export function buildRestaurantSchema({
  siteUrl,
  venue = {},
  reviews = [],
}: {
  siteUrl: string
  venue?: RestaurantSchemaVenue
  reviews?: CrawlerReview[]
}): JsonLdNode {
  const slug = venue.slug || ''
  const url = `${String(siteUrl || '').replace(/\/+$/, '')}/restaurants/${encodeURIComponent(slug)}`
  const lat = venue.latitude != null && Number.isFinite(Number(venue.latitude)) ? Number(venue.latitude) : null
  const lng = venue.longitude != null && Number.isFinite(Number(venue.longitude)) ? Number(venue.longitude) : null
  const cuisines = (Array.isArray(venue.cuisines) ? venue.cuisines : []).map(String).filter(Boolean)
  const amenities = (Array.isArray(venue.amenities) ? venue.amenities : [])
    .map((item) => String(item || '').trim())
    .filter(Boolean)
  const hoursSpecs = openingHoursSpecification(venue.hours)
  const images = [venue.coverPhoto, ...(Array.isArray(venue.photos) ? venue.photos : [])]
    .map((img) => String(img || '').trim())
    .filter(Boolean)
  const image = images.length ? [...new Set(images)] : undefined
  const rating = venue.rating != null ? Number(venue.rating) : null
  const reviewCount = Number(venue.reviewCount) || 0
  const reviewNodes = buildReviewNodes(reviews)

  return compact({
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: venue.name,
    description: venue.description ? String(venue.description).slice(0, 155) : undefined,
    url,
    image,
    ...(lat != null && lng != null
      ? { geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng } }
      : {}),
    address: compact({
      '@type': 'PostalAddress',
      streetAddress: venue.addressLine || undefined,
      addressLocality: venue.city || undefined,
      addressRegion: venue.region || undefined,
      addressCountry: venue.country || 'GH',
    }),
    telephone: venue.phone || undefined,
    servesCuisine: cuisines.length ? cuisines : undefined,
    priceRange: priceRangeLabel(venue.priceBand) || undefined,
    openingHoursSpecification: hoursSpecs.length ? hoursSpecs : undefined,
    amenityFeature: amenities.length
      ? amenities.map((a) => ({
          '@type': 'LocationFeatureSpecification',
          name: amenityLabel(a),
        }))
      : undefined,
    hasMenu: venue.menuUrl || undefined,
    ...(rating != null && reviewCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: rating,
            reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    review: reviewNodes.length ? reviewNodes : undefined,
  })
}

export function buildPlaceSchema({
  siteUrl,
  place = {},
  reviews = [],
  nearbyPlaces = [],
}: {
  siteUrl: string
  place?: PlaceSchemaPlace
  reviews?: CrawlerReview[]
  nearbyPlaces?: NearbyPlaceRef[]
}): JsonLdNode {
  const slug = place.slug || ''
  const base = String(siteUrl || '').replace(/\/+$/, '')
  const url = `${base}/places/${encodeURIComponent(slug)}`
  const lat = place.latitude != null && Number.isFinite(Number(place.latitude)) ? Number(place.latitude) : null
  const lng = place.longitude != null && Number.isFinite(Number(place.longitude)) ? Number(place.longitude) : null
  const cityPlace = isCityPlace(place)
  const region = regionLabel(place.region)
  const description = String(place.about || place.visit?.background || place.visitInfo?.background || '').trim()
  const gallery = Array.isArray(place.gallery)
    ? place.gallery.map((entry) => (typeof entry === 'string' ? entry : entry && entry.url)).filter(Boolean)
    : []
  const images = [place.heroImage, ...gallery].map((img) => String(img || '').trim()).filter(Boolean)
  const reviewNodes = buildReviewNodes(reviews)
  const avg = place.reviewAvgRating != null ? Number(place.reviewAvgRating) : null
  const reviewCount = Number(place.reviewCount) || 0

  return compact({
    '@context': 'https://schema.org',
    '@type': cityPlace ? 'TouristDestination' : 'TouristAttraction',
    name: place.name,
    description: description || undefined,
    url,
    image: images.length ? [...new Set(images)] : undefined,
    ...(lat != null && lng != null
      ? { geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng } }
      : {}),
    address: compact({
      '@type': 'PostalAddress',
      addressLocality: place.town || place.city || undefined,
      addressRegion: region,
      addressCountry: 'GH',
    }),
    ...(cityPlace && Array.isArray(nearbyPlaces) && nearbyPlaces.length
      ? {
          includesAttraction: nearbyPlaces.slice(0, 10).map((item) => ({
            '@type': 'TouristAttraction',
            name: item.name,
            url: `${base}/places/${encodeURIComponent(item.slug || '')}`,
          })),
        }
      : {}),
    ...(avg != null && reviewCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: avg,
            reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    review: reviewNodes.length ? reviewNodes : undefined,
  })
}

export function buildCityHubSchema({
  siteUrl,
  hub = {},
  vertical,
  items = [],
  faqs = [],
}: {
  siteUrl: string
  hub?: CityHubSchemaHub
  vertical?: string | null
  items?: CityHubSchemaItem[]
  faqs?: FaqItem[]
}): JsonLdNode[] {
  const base = String(siteUrl || '').replace(/\/+$/, '')
  const slug = hub.slug || ''
  const isOverview = !vertical || vertical === 'overview'
  const url = `${base}/ghana/${encodeURIComponent(slug)}${isOverview ? '' : `/${vertical}`}`
  const verticalLabel = isOverview
    ? null
    : vertical === 'restaurants' ? 'Restaurants'
      : vertical === 'places' ? 'Places to visit'
        : vertical === 'tours' ? 'Tours and activities' : null
  const name = verticalLabel ? `${verticalLabel} in ${hub.city}` : `${hub.city} travel guide`
  const description = hub.description || `Restaurants, places to visit and tours in ${hub.city}, Ghana.`

  const breadcrumb = [
    { name: 'Home', url: `${base}/` },
    { name: 'Ghana', url: `${base}/ghana/${encodeURIComponent(slug)}` },
    ...(isOverview ? [] : [{ name: verticalLabel as string, url }]),
  ]

  const faqNode = buildFaqSchema(faqs)
  return [
    compact({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name,
      description,
      url,
      about: compact({
        '@type': 'City',
        name: hub.city,
        ...(hub.region ? { containedInPlace: { '@type': 'AdministrativeArea', name: hub.region } } : {}),
      }),
      mainEntity: items.length
        ? {
            '@type': 'ItemList',
            numberOfItems: items.length,
            itemListElement: items.map((item, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: item.name,
              url: item.url,
            })),
          }
        : undefined,
    }),
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumb.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.name,
        item: item.url,
      })),
    },
    ...(faqNode ? [faqNode] : []),
  ]
}
