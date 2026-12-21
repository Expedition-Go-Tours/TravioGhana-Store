/**
 * Shared SEO quality gate for indexable entity pages.
 *
 * Mirrors src/core/services/seoQualityGate.js in Expedition-Go-Backend-v2.
 * The backend applies this rule to sitemap endpoints and prerender HTML; the
 * storefront applies the same rule to the <SEO robots> prop so a browser and a
 * crawler always see the same directive. The parity test lives in
 * src/test/seoQualityGate.test.ts (same fixtures as the backend unit test).
 *
 * Thin entities get `noindex, follow`: their internal links stay crawlable
 * while the page waits for enrichment before entering the index or sitemap.
 */

export const INDEXABLE = 'index, follow'
export const NOINDEX = 'noindex, follow'

export const RESTAURANT_MIN_DESCRIPTION = 120
export const PLACE_MIN_DESCRIPTION = 150

export interface SeoDirective {
  indexable: boolean
  robots: typeof INDEXABLE | typeof NOINDEX
}

export interface RestaurantSeoInput {
  description?: string | null
  city?: string | null
  photos?: unknown[] | null
  coverPhoto?: string | null
  cuisines?: unknown[] | null
  priceBand?: number | null
  hours?: unknown
}

export interface PlaceSeoInput {
  about?: string | null
  town?: string | null
  city?: string | null
  region?: string | null
  latitude?: number | string | null
  longitude?: number | string | null
  heroImage?: string | null
  visitInfo?: { background?: string | null; visitorNotes?: string | null } | null
  visit?: { background?: string | null; visitorNotes?: string | null } | null
  hasGalleryImage?: boolean
  gallery?: unknown[] | null
  media?: unknown[] | null
}

export interface TourSeoInput {
  status?: string | null
}

function trimmedLength(value: string | null | undefined): number {
  return String(value ?? '').trim().length
}

function hasText(value: string | null | undefined): boolean {
  return trimmedLength(value) > 0
}

function hasCoordinate(value: number | string | null | undefined): boolean {
  if (value === null || value === undefined || value === '') return false
  return Number.isFinite(Number(value))
}

/**
 * Restaurants: city + real description + photo + practical metadata.
 * Neighbourhood is deliberately not required — most imported venues do not
 * carry one, and requiring it would noindex nearly the whole catalogue.
 */
export function evaluateRestaurantSeo(venue: RestaurantSeoInput = {}): SeoDirective {
  const hasPhotos =
    (Array.isArray(venue.photos) && venue.photos.length > 0) ||
    hasText(venue.coverPhoto)
  const hasPracticalMetadata =
    (Array.isArray(venue.cuisines) && venue.cuisines.length > 0) ||
    venue.priceBand != null ||
    venue.hours != null
  const indexable =
    trimmedLength(venue.description) >= RESTAURANT_MIN_DESCRIPTION &&
    hasText(venue.city) &&
    hasPhotos &&
    hasPracticalMetadata
  return { indexable, robots: indexable ? INDEXABLE : NOINDEX }
}

/**
 * Places: substantial description (about, falling back to the VisitInfo
 * background/visitor notes) + town/region anchor + coordinates + image
 * (heroImage or a matched gallery image).
 */
export function evaluatePlaceSeo(place: PlaceSeoInput = {}): SeoDirective {
  const visit = place.visitInfo || place.visit || null
  const descriptionText = hasText(place.about)
    ? place.about
    : (visit && (visit.background || visit.visitorNotes)) || ''
  const hasImage =
    hasText(place.heroImage) ||
    place.hasGalleryImage === true ||
    (Array.isArray(place.media) && place.media.length > 0) ||
    (Array.isArray(place.gallery) && place.gallery.length > 0)
  const hasAnchor = hasText(place.town) || hasText(place.city) || hasText(place.region)
  const hasCoordinates =
    hasCoordinate(place.latitude) && hasCoordinate(place.longitude)
  const indexable =
    trimmedLength(descriptionText) >= PLACE_MIN_DESCRIPTION &&
    hasAnchor &&
    hasCoordinates &&
    hasImage
  return { indexable, robots: indexable ? INDEXABLE : NOINDEX }
}

/** Every ACTIVE tour (35 today) stays indexable in Week 0. */
export function evaluateTourSeo(tour: TourSeoInput = {}): SeoDirective {
  const active = !tour.status || String(tour.status).toUpperCase() === 'ACTIVE'
  return { indexable: active, robots: active ? INDEXABLE : NOINDEX }
}
