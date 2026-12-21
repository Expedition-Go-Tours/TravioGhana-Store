import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'

export type PlaceTag = 'featured' | 'popular' | 'hidden-gem' | 'top-rated' | 'family' | 'scenic'

/** Semantic kind returned by the Places API; drives the type badge on cards. */
export type PlaceKind =
  | 'attraction'
  | 'city'
  | 'town'
  | 'nightlife'
  | 'transport'
  | 'landmark'
  | 'shopping'
  | 'leisure'
  | 'other'

export interface PlaceSummary {
  id?: string
  name: string
  type: string
  /** Curated semantic kind from the official catalogue classification. */
  placeKind?: PlaceKind | null
  /** Raw official catalogue fields (null for legacy/unimported rows). */
  placeType?: string | null
  listingGroup?: string | null
  primaryCategory?: string | null
  city: string | null
  region: string | null
  lat: number | null
  lng: number | null
  slug: string | null
  image: string | null
  /** Hero-first photo list for the card carousel (falls back to [image]). */
  photos?: string[]
  /** Compact prototype-style badge labels (up to 3). */
  chips?: string[]
  about: string | null
  category: string | null
  tourCount: number
  avgRating: number | null
  /** Mean of APPROVED Travio place reviews — the displayed star when > 0. */
  reviewAvgRating?: number | null
  reviewCount?: number
  /**
   * Tripadvisor rating for the place, when the catalogue has one. Present on
   * home cards once the API selects it; the card footer labels it as
   * Tripadvisor, and never blends it with the Travio review mean.
   */
  tripadvisorRating?: number | null
  tripadvisorReviewCount?: number | null
  startingPrice: number | null
  tags?: PlaceTag[]
  /**
   * Distance (km) from the position the search was resolved against, when the
   * catalogue is queried with lat/lng. The cross-vertical "near" modules sort
   * on it.
   */
  distanceKm?: number | null
}

export interface PlaceVisitInfo {
  phone: string | null
  email: string | null
  website: string | null
  address: string | null
  postalCode: string | null
  hours: string | null
  alternativeHours: string | null
  hoursAdvisory: string | null
  hoursStatus: string | null
  background: string | null
  visitorNotes: string | null
  accessNote: string | null
  bookingNotes: string | null
  mapsUrl: string | null
  social: Partial<Record<'facebook' | 'instagram' | 'tiktok' | 'youtube' | 'x' | 'linkedin', string>> | null
  tripadvisor: { rating: number; reviews: number | null; url?: string | null } | null
}

export interface PlaceDetailRecord {
  id: string
  name: string
  slug: string
  town: string | null
  region: string | null
  category: string | null
  placeType: string | null
  placeKind?: PlaceKind | null
  listingGroup?: string | null
  primaryCategory?: string | null
  about: string | null
  aliases: string | null
  latitude: number | null
  longitude: number | null
  heroImage: string | null
  /**
   * Attribution for the hero. The hero is not part of `gallery`, so without
   * these two the main photo renders unattributed — which CC BY / CC BY-SA
   * does not allow.
   */
  heroCredit?: string | null
  heroLicense?: string | null
  tourCount: number
  avgRating: number | null
  totalBookings: number
  startingPrice: number | null
  /**
   * Travio reviews written for the place itself. Distinct from `avgRating`,
   * which is tour-derived: the detail header shows the Travio mean once
   * `reviewCount > 0` and falls back to the tour mean until then.
   * Optional because prerendered payloads can predate the reviews feature.
   */
  reviewCount?: number
  reviewAvgRating?: number | null
  tags?: PlaceTag[]
  /** Attributed gallery media, rights-cleared for public display. */
  gallery?: { url: string; credit: string | null; license: string | null }[]
  /** Contact, hours and editorial notes merged from the places directory. */
  visit?: PlaceVisitInfo | null
  /** Shared SEO quality gate from the API (sitemap + prerender parity). */
  seo?: { indexable: boolean; robots: string } | null
}

export interface NearbyPlace {
  name: string
  slug: string | null
  town: string | null
  region: string | null
  category: string | null
  placeType: string | null
  placeKind?: PlaceKind | null
  listingGroup?: string | null
  primaryCategory?: string | null
  heroImage: string | null
  tourCount: number
  avgRating: number | null
  startingPrice: number | null
}

export interface PlaceDetail {
  place: PlaceDetailRecord
  nearby: NearbyPlace[]
}

export interface PlaceHomeCard extends PlaceSummary {
  distanceKm?: number | null
}

export interface PlaceRegionSummary {
  name: string
  count: number
  tourCount: number
  image: string | null
  slug: string | null
  topPlace: string | null
  /** Two highest-ranked places, used as the tile's context line. */
  topPlaces?: string[]
}

export interface PlaceMood {
  key: string
  label: string
  count: number
  image: string | null
}

export interface PlaceRail {
  key: string
  title: string
  places: PlaceHomeCard[]
}

export interface PlacesHomeData {
  /** Ordered content rails, one per homepage section. */
  rails: PlaceRail[]
  regions: PlaceRegionSummary[]
  moods: PlaceMood[]
  cities: PlaceHomeCard[]
}

export async function fetchPlacesHome(lat: number | null, lng: number | null): Promise<PlacesHomeData> {
  const params = new URLSearchParams()
  if (lat != null && lng != null) {
    params.set('lat', String(lat))
    params.set('lng', String(lng))
  }
  const qs = params.toString()
  const res = await fetchWithAuth(`/places/home${qs ? `?${qs}` : ''}`)
  if (!res.ok) throw new Error(`Places home request failed (${res.status})`)
  const payload = await res.json().catch(() => ({}))
  return payload.data ?? { rails: [], regions: [], moods: [], cities: [] }
}

/**
 * The 21 scored sections behind the Places index — region tiles, a nearby
 * rail, ten themed rails, two curated lists and seven ranking rails. The
 * position the caller passes (the traveller's device fix, or a city centroid
 * from `useNearbyPlace`) feeds the Nearby rail and re-ranks the rest.
 */
export function usePlacesHome(
  position: { lat: number; lng: number } | null,
  enabled = true,
) {
  const lat = position?.lat ?? null
  const lng = position?.lng ?? null
  return useQuery({
    queryKey: ['places', 'home', lat, lng],
    queryFn: () => fetchPlacesHome(lat, lng),
    staleTime: 10 * 60_000,
    // The location key changes once geolocation resolves; keep the rails on
    // screen instead of flashing empty between the two keys.
    placeholderData: keepPreviousData,
    enabled,
  })
}

export interface PlacesDirectoryPage {
  rows: PlaceSummary[]
  total: number
  page: number
  pages: number
}

/** The rating a place card actually shows: Tripadvisor first, then Travio. */
function displayedRating(row: PlaceSummary): number {
  const tripadvisor = Number(row.tripadvisorRating)
  if (Number.isFinite(tripadvisor) && tripadvisor > 0) return tripadvisor
  const travio = Number(row.reviewAvgRating)
  if (Number.isFinite(travio) && travio > 0 && (row.reviewCount ?? 0) > 0) return travio
  return Number(row.avgRating) || 0
}

async function fetchDirectory(
  limit: number,
  q: string,
  region: string,
  category: string,
  sort: string,
  minRating: number,
  page: number,
  lat: number | null,
  lng: number | null,
): Promise<PlacesDirectoryPage> {
  const fetchPage = async (
    targetPage: number,
    pageLimit: number,
    querySort: string,
  ): Promise<PlacesDirectoryPage> => {
    const params = new URLSearchParams({ limit: String(pageLimit), page: String(targetPage) })
    if (q) params.set('q', q)
    // Tours expose regions as "Central Region"/"Greater Accra Region", while
    // the places catalogue stores them without the "Region" suffix.
    if (region) params.set('region', region.replace(/\s+Region$/i, '').trim())
    if (category) params.set('category', category)
    if (querySort) params.set('sort', querySort)
    if (lat != null && lng != null) {
      params.set('lat', String(lat))
      params.set('lng', String(lng))
    }
    const res = await fetchWithAuth(`/places/search?${params.toString()}`)
    if (!res.ok) return { rows: [], total: 0, page: 1, pages: 1 }
    const payload = await res.json().catch(() => ({}))
    const data = payload.data ?? {}
    const rows = (data.places ?? []).filter((row: PlaceSummary) => !!row.slug)
    return {
      rows,
      total: data.total ?? rows.length,
      page: data.page ?? targetPage,
      pages: data.pages ?? 1,
    }
  }

  if (minRating <= 0) return fetchPage(page, limit, sort)

  // `/places/search?minRating=` currently filters on the legacy avgRating
  // column, which is empty for the catalogue, and the default response shape
  // omits the card ratings entirely. Load the matching set with a ranked sort
  // (whose rows carry Tripadvisor/Travio ratings) and apply the same rating
  // the card displays, then paginate the filtered rows here.
  const querySort = sort || 'recommended'
  const rawLimit = 100
  const first = await fetchPage(1, rawLimit, querySort)
  if (first.rows.length === 0) return { rows: [], total: 0, page: 1, pages: 1 }
  const rest =
    first.pages > 1
      ? await Promise.all(
          Array.from({ length: first.pages - 1 }, (_, index) =>
            fetchPage(index + 2, rawLimit, querySort),
          ),
        )
      : []
  const matched = [first, ...rest]
    .flatMap((part) => part.rows)
    .filter((row) => displayedRating(row) >= minRating)
  const total = matched.length
  const pages = Math.max(1, Math.ceil(total / limit))
  const start = (page - 1) * limit
  return {
    rows: matched.slice(start, start + limit),
    total,
    page,
    pages,
  }
}

/** The full Places directory (cities, towns and attractions) for the index. */
export function usePlacesDirectory({
  limit = 100,
  q = '',
  region = '',
  category = '',
  sort = '',
  minRating = 0,
  page = 1,
  enabled = true,
  position = null,
}: {
  limit?: number
  q?: string
  region?: string
  category?: string
  sort?: string
  minRating?: number
  page?: number
  enabled?: boolean
  position?: { lat: number; lng: number } | null
} = {}) {
  return useQuery({
    queryKey: ['places', 'directory', limit, q, region, category, sort, minRating, page, position?.lat, position?.lng],
    queryFn: () => fetchDirectory(limit, q, region, category, sort, minRating, page, position?.lat ?? null, position?.lng ?? null),
    // Keep the current page on screen while the next one loads — avoids the
    // skeleton flash and the empty-state flicker on every filter change.
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
    enabled,
  })
}

async function fetchPlaceDetail(slug: string): Promise<PlaceDetail | null> {
  const res = await fetchWithAuth(`/places/${encodeURIComponent(slug)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Place request failed (${res.status})`)
  const payload = await res.json().catch(() => ({}))
  const data = payload.data
  if (!data?.place) return null
  return data as PlaceDetail
}

/** One place plus the nearby places rail. */
export function usePlaceDetail(slug: string | undefined) {
  return useQuery({
    queryKey: ['places', 'detail', slug],
    queryFn: () => fetchPlaceDetail(slug as string),
    staleTime: 10 * 60_000,
    enabled: !!slug,
  })
}
