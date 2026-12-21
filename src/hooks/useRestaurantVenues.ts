import {
  useInfiniteQuery,
  useQueries,
  useQuery,
  type InfiniteData,
  type UseQueryResult,
} from '@tanstack/react-query'
import { apiFetch } from '../lib/api'

export interface RestaurantVenueExternal {
  source: string
  rating: number | null
  reviewCount: number
}

export interface RestaurantVenueOffer {
  id: string
  title: string
  discountType: string
  discountValue: number
  promoCode: string | null
  endsAt: string | null
  terms?: string | null
}

export interface RestaurantVenueExternalStat extends RestaurantVenueExternal {
  distribution: Record<string, number> | null
  productUrl: string | null
  syncedAt: string
}

export interface RestaurantVenueRank {
  position: number
  of: number | null
}

export type RestaurantDistribution = Record<string, number> | null

/**
 * Public restaurant venue shape. Internal ranking fields stay on the server:
 * the storefront only receives the Travio rating, attributed outside scores,
 * and the display rank.
 */
export interface RestaurantVenue {
  id: string
  slug: string
  name: string
  status?: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'CLOSED'
  /** Coordinates returned by the public DTO; used for detail-page map pins. */
  latitude?: number | null
  longitude?: number | null
  /** Official TravioGhana restaurant catalogue classification. */
  listingGroup?: string | null
  primaryCategory?: string | null
  venueType?: string | null
  city: string | null
  region: string | null
  country: string | null
  neighbourhood: string | null
  addressLine: string | null
  cuisines: string[]
  dietary: string[]
  priceBand: number | null
  amenities: string[]
  coverPhoto: string | null
  photos: string[]
  rating: number | null
  reviewCount: number
  recentRating: number | null
  recentReviewCount: number
  external: RestaurantVenueExternal | null
  verifiedReviewCount: number
  rank: RestaurantVenueRank | null
  featured: boolean
  displayOrder: number
  highDemand: boolean
  offers: RestaurantVenueOffer[]
}

export interface RestaurantVenueDetail extends RestaurantVenue {
  latitude: number | null
  longitude: number | null
  hours: Record<string, unknown> | null
  timezone: string
  phone: string | null
  website: string | null
  description: string | null
  menuUrl: string | null
  mealTypes: string[]
  distribution: RestaurantDistribution
  externalStats: RestaurantVenueExternalStat[]
  /** Shared SEO quality gate from the API (sitemap + prerender parity). */
  seo?: { indexable: boolean; robots: string } | null
}

export interface RestaurantVenuePage {
  venues: RestaurantVenue[]
  pagination: {
    limit: number
    hasMore: boolean
    nextCursor: string | null
    /** Present for numbered results pages. */
    total?: number
    page?: number
    totalPages?: number
  }
}

export interface RestaurantVenueReview {
  id: string
  rating: number | null
  foodRating: number | null
  serviceRating: number | null
  atmosphereRating: number | null
  valueRating: number | null
  title: string | null
  body: string | null
  photos: string[]
  companions: string[]
  visitedAt: string | null
  source: string
  verified: boolean
  /** Set on imported saved guest excerpts: the external site they came from. */
  externalSource?: 'TRIPADVISOR' | 'GOOGLE_MAPS' | null
  /** The one selected entry featured for this restaurant. */
  isHighlight?: boolean
  /** True for AI-written fictional samples (illustrative only, never rated). */
  isSample?: boolean
  helpfulCount: number
  author: { name: string | null; photoURL: string | null }
  createdAt: string
}

export interface RestaurantVenueExternalReviewSummary {
  rating: number | null
  reviewCount: number
  sources: { TRIPADVISOR: number; GOOGLE_MAPS: number }
}

export interface RestaurantVenueReviewsPage {
  venueId: string
  reviews: RestaurantVenueReview[]
  /** Published saved guest excerpts, highlight first. Never includes samples. */
  externalReviews?: RestaurantVenueReview[]
  /** Fictional sample entries, labelled and excluded from every rating. */
  sampleReviews?: RestaurantVenueReview[]
  /** The selected highlight for this restaurant (published or sample). */
  highlight?: RestaurantVenueReview | null
  externalSummary?: RestaurantVenueExternalReviewSummary
  distribution: RestaurantDistribution
  pagination: {
    limit: number
    hasMore: boolean
    nextCursor: string | null
  }
}

export type RestaurantSort = 'rating' | 'reviews' | 'newest' | 'demand'

export interface RestaurantVenueFilters {
  q?: string
  city?: string
  region?: string
  /** One value or a group ("Seafood & Grills" = seafood, grill, barbecue). */
  cuisine?: string | string[]
  amenity?: string[]
  mealType?: string[]
  dietary?: string[]
  /** One band or a range ("Great food on a budget" = 1,2). */
  priceBand?: number | number[]
  minRating?: number
  minReviews?: number
  featured?: boolean
  highDemand?: boolean
  hasOffer?: boolean
  lat?: number
  lng?: number
  radiusKm?: number
  /** Display name of the map place that supplied lat/lng. */
  place?: string
  sort?: RestaurantSort
  /** Override the page size for small lookups (e.g. one venue per cuisine). */
  limit?: number
  /** 1-based numbered page for results with Page X of Y controls. */
  page?: number
}

const PAGE_SIZE = 12
const REVIEW_PAGE_SIZE = 10

/** Exported for tests and for any server renderer that needs the same URL. */
export function buildRestaurantVenuePath(
  filters: RestaurantVenueFilters,
  cursor?: string | null,
): string {
  const params = new URLSearchParams()
  params.set('brand', 'ghana')
  params.set('limit', String(filters.limit ?? PAGE_SIZE))
  params.set('sort', filters.sort ?? 'rating')

  if (filters.q) params.set('q', filters.q)
  if (filters.city) params.set('city', filters.city)
  if (filters.region) params.set('region', filters.region)
  if (filters.cuisine) {
    params.set('cuisine', Array.isArray(filters.cuisine) ? filters.cuisine.join(',') : filters.cuisine)
  }
  if (filters.amenity?.length) params.set('amenity', filters.amenity.join(','))
  if (filters.mealType?.length) params.set('mealType', filters.mealType.join(','))
  if (filters.dietary?.length) params.set('dietary', filters.dietary.join(','))
  if (filters.priceBand) {
    params.set(
      'priceBand',
      Array.isArray(filters.priceBand) ? filters.priceBand.join(',') : String(filters.priceBand),
    )
  }
  if (filters.minRating) params.set('minRating', String(filters.minRating))
  if (filters.minReviews != null) params.set('minReviews', String(filters.minReviews))
  if (filters.featured) params.set('featured', 'true')
  if (filters.highDemand) params.set('highDemand', 'true')
  if (filters.hasOffer) params.set('hasOffer', 'true')
  if (filters.lat != null) params.set('lat', String(filters.lat))
  if (filters.lng != null) params.set('lng', String(filters.lng))
  if (filters.radiusKm != null) params.set('radiusKm', String(filters.radiusKm))
  if (filters.place) params.set('place', filters.place)
  if (filters.page != null) params.set('page', String(filters.page))
  if (cursor) params.set('cursor', cursor)

  return `/v1/restaurant-venues?${params.toString()}`
}

export function buildRestaurantVenueDetailPath(slugOrId: string): string {
  return `/v1/restaurant-venues/${encodeURIComponent(slugOrId)}?brand=ghana`
}

export function buildRestaurantVenueReviewsPath(
  slugOrId: string,
  cursor?: string | null,
): string {
  const params = new URLSearchParams()
  params.set('brand', 'ghana')
  params.set('limit', String(REVIEW_PAGE_SIZE))
  if (cursor) params.set('cursor', cursor)
  return `/v1/restaurant-venues/${encodeURIComponent(slugOrId)}/reviews?${params.toString()}`
}

export function useRestaurantVenues(
  filters: RestaurantVenueFilters,
  options?: { enabled?: boolean },
) {
  return useInfiniteQuery<
    RestaurantVenuePage,
    Error,
    InfiniteData<RestaurantVenuePage, string | undefined>,
    readonly unknown[],
    string | undefined
  >({
    queryKey: ['restaurant-venues', filters],
    queryFn: ({ pageParam }) =>
      apiFetch<RestaurantVenuePage>(buildRestaurantVenuePath(filters, pageParam)),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.nextCursor ?? undefined : undefined,
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  })
}

/**
 * Numbered page fetch for the results page. Homepage rails keep the infinite
 * query above; only the browsable catalogue needs a total for Page X of Y.
 *
 * The page number is always sent, including the first page. Without it the API
 * answers in cursor mode (`hasMore`/`nextCursor`, no `total`), so a first visit
 * rendered "Showing 12 places" and hid the pager — the visitor could never
 * reach the other 500-odd venues.
 */
export function useRestaurantVenuePage(
  filters: RestaurantVenueFilters,
  options?: { enabled?: boolean },
) {
  const page = filters.page ?? 1
  return useQuery<RestaurantVenuePage, Error>({
    queryKey: ['restaurant-venues-page', { ...filters, page }],
    queryFn: () => apiFetch<RestaurantVenuePage>(buildRestaurantVenuePath({ ...filters, page })),
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  })
}

export type RestaurantVenueHistoryQuery = UseQueryResult<RestaurantVenuePage, Error>

export function buildRestaurantVenueHistoryPath(location: string): string {
  return buildRestaurantVenuePath({ q: location, limit: 12, sort: 'rating' })
}

/**
 * Searches the shared location-history values against the full place index.
 * A plain `city` filter would miss region labels such as "Greater Accra" and
 * neighbourhoods such as "Accra New Town"; `q` matches both.
 */
export function useRestaurantVenueHistoryQueries(
  locations: string[],
): RestaurantVenueHistoryQuery[] {
  return useQueries({
    queries: locations.map((location) => ({
      queryKey: ['restaurant-venues-history', location] as const,
      queryFn: () =>
        apiFetch<RestaurantVenuePage>(buildRestaurantVenueHistoryPath(location)),
      staleTime: 60_000,
    })),
  })
}

export function useRestaurantVenue(slugOrId: string | undefined) {
  return useQuery<RestaurantVenueDetail, Error>({
    queryKey: ['restaurant-venue', slugOrId],
    queryFn: async () => {
      // The list endpoint returns the page directly; the detail endpoint wraps
      // the venue so future metadata can be added without a shape break.
      const payload = await apiFetch<{ venue: RestaurantVenueDetail }>(
        buildRestaurantVenueDetailPath(slugOrId!),
      )
      return payload.venue
    },
    enabled: Boolean(slugOrId),
    staleTime: 60_000,
  })
}

export function useRestaurantVenueReviews(slugOrId: string | undefined) {
  return useInfiniteQuery<
    RestaurantVenueReviewsPage,
    Error,
    InfiniteData<RestaurantVenueReviewsPage, string | undefined>,
    readonly unknown[],
    string | undefined
  >({
    queryKey: ['restaurant-venue-reviews', slugOrId],
    queryFn: ({ pageParam }) =>
      apiFetch<RestaurantVenueReviewsPage>(
        buildRestaurantVenueReviewsPath(slugOrId!, pageParam),
      ),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.nextCursor ?? undefined : undefined,
    enabled: Boolean(slugOrId),
    staleTime: 60_000,
  })
}
