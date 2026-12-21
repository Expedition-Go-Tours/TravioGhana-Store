import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../lib/api'
import type { RestaurantVenue } from './useRestaurantVenues'

export type RestaurantHomepageSection = 'recommended' | 'likely-to-book-out' | 'offers'

export const RESTAURANT_HOMEPAGE_SECTIONS: RestaurantHomepageSection[] = [
  'recommended',
  'likely-to-book-out',
  'offers',
]

export interface RestaurantHomepageOptions {
  limit?: number
  city?: string
  lat?: number
  lng?: number
}

interface HomepageVenuesPayload {
  venues: RestaurantVenue[]
}

interface SectionVenueIdsPayload {
  venueIds: string[]
}

export interface RestaurantMood {
  key: string
  label: string
  count: number
  image: string | null
  filter: Record<string, string | string[] | number | boolean>
}

interface RestaurantMoodsPayload {
  moods: RestaurantMood[]
}

export interface RestaurantFacet {
  key: string
  label: string
  count: number
  /** Most common city in a region facet — "Accra · 22 restaurants". */
  city?: string | null
  image: string | null
  filter: Record<string, string | string[] | number | boolean>
}

export interface RestaurantFacets {
  cuisines: RestaurantFacet[]
  regions: RestaurantFacet[]
}

/** "Explore by Cuisine" / "Explore by Region" tiles, counted from the catalogue. */
export function useRestaurantFacets(enabled = true) {
  return useQuery<RestaurantFacets, Error>({
    queryKey: ['restaurant-venue-homepage', 'facets'],
    queryFn: () =>
      apiFetch<RestaurantFacets>('/v1/restaurant-venues/homepage/facets?brand=ghana'),
    enabled,
    staleTime: 10 * 60_000,
  })
}

const DEFAULT_LIMIT = 8
const STALE_TIME = 5 * 60 * 1000

/** Every themed rail on the restaurant home page, returned together. */
export type RestaurantHomeRailKey =
  | 'nearby'
  | 'topRated'
  | 'ghanaian'
  | 'trending'
  | 'waterfront'
  | 'fineDining'
  | 'brunch'
  | 'dateNight'
  | 'seafood'
  | 'budget'
  | 'bars'
  | 'offers'

export type RestaurantHomeRails = Record<RestaurantHomeRailKey, RestaurantVenue[]>

export interface RestaurantHomeRailsOptions {
  city?: string | null
  lat?: number | null
  lng?: number | null
  limit?: number
}

export function buildRestaurantHomeRailsPath(options: RestaurantHomeRailsOptions = {}) {
  const params = new URLSearchParams({
    brand: 'ghana',
    limit: String(options.limit ?? 10),
  })
  if (options.city) params.set('city', options.city)
  if (options.lat != null && options.lng != null) {
    params.set('lat', String(options.lat))
    params.set('lng', String(options.lng))
  }
  return `/v1/restaurant-venues/homepage/rails?${params.toString()}`
}

export function restaurantHomeRailsQueryKey(options: RestaurantHomeRailsOptions = {}) {
  return [
    'restaurant-venue-homepage',
    'rails',
    options.limit ?? 10,
    options.city ?? null,
    options.lat ?? null,
    options.lng ?? null,
  ] as const
}

/**
 * One compact request for all themed home rails. Replaces the old 12 parallel
 * `limit=50` list queries (~1.5 MB JSON); the server allocates/dedupes the
 * rails and returns compact venue cards.
 */
export function useRestaurantHomeRails(options: RestaurantHomeRailsOptions = {}) {
  return useQuery<{ rails: RestaurantHomeRails }, Error>({
    queryKey: restaurantHomeRailsQueryKey(options),
    queryFn: () => apiFetch<{ rails: RestaurantHomeRails }>(buildRestaurantHomeRailsPath(options)),
    staleTime: STALE_TIME,
  })
}

export function isRestaurantHomepageSection(
  value: string | null | undefined,
): value is RestaurantHomepageSection {
  return RESTAURANT_HOMEPAGE_SECTIONS.some((section) => section === value)
}

function optionKeyParts(options: RestaurantHomepageOptions) {
  return [
    options.limit ?? null,
    options.city ?? null,
    options.lat ?? null,
    options.lng ?? null,
  ] as const
}

function homepageKey(section: string, options: RestaurantHomepageOptions) {
  return ['restaurant-venue-homepage', section, ...optionKeyParts(options)] as const
}

function sectionIdsKey(section: string | null, options: RestaurantHomepageOptions) {
  return ['restaurant-venue-homepage', 'section-venue-ids', section, ...optionKeyParts(options)] as const
}

function appendLocationParams(params: URLSearchParams, options: RestaurantHomepageOptions) {
  if (options.city) params.set('city', options.city)
  if (options.lat != null) params.set('lat', String(options.lat))
  if (options.lng != null) params.set('lng', String(options.lng))
}

function buildHomepageVenuesPath(
  section: RestaurantHomepageSection,
  options: RestaurantHomepageOptions,
): string {
  const params = new URLSearchParams()
  params.set('brand', 'ghana')
  params.set('limit', String(options.limit ?? DEFAULT_LIMIT))
  appendLocationParams(params, options)
  return `/v1/restaurant-venues/homepage/${section}?${params.toString()}`
}

function buildSectionVenueIdsPath(
  section: RestaurantHomepageSection,
  options: RestaurantHomepageOptions,
): string {
  const params = new URLSearchParams()
  params.set('brand', 'ghana')
  params.set('section', section)
  if (options.limit != null) params.set('limit', String(options.limit))
  appendLocationParams(params, options)
  return `/v1/restaurant-venues/homepage/section-venue-ids?${params.toString()}`
}

function useHomepageVenues(
  section: RestaurantHomepageSection,
  options: RestaurantHomepageOptions = {},
) {
  return useQuery<HomepageVenuesPayload, Error, RestaurantVenue[]>({
    queryKey: homepageKey(section, options),
    queryFn: () => apiFetch<HomepageVenuesPayload>(buildHomepageVenuesPath(section, options)),
    staleTime: STALE_TIME,
    select: (data) => data.venues,
  })
}

/** "What do you want to eat?" — curated facets with live counts. */
export function useRestaurantMoods(limit = 8) {
  const params = new URLSearchParams({ brand: 'ghana', limit: String(limit) })
  return useQuery<RestaurantMoodsPayload, Error, RestaurantMood[]>({
    queryKey: ['restaurant-venue-homepage', 'moods', limit],
    queryFn: () =>
      apiFetch<RestaurantMoodsPayload>(
        `/v1/restaurant-venues/homepage/moods?${params.toString()}`,
      ),
    staleTime: STALE_TIME,
    select: (data) => data.moods.filter((mood) => mood.count > 0),
  })
}

/** Recommended For You — ranked from diner interest, ratings and proximity. */
export function useRecommendedRestaurants(options: RestaurantHomepageOptions = {}) {
  return useHomepageVenues('recommended', options)
}

/** Likely To Book Out — recent Travio diner interest, not live availability. */
export function useLikelyToBookOutRestaurants(options: RestaurantHomepageOptions = {}) {
  return useHomepageVenues('likely-to-book-out', options)
}

/** Special Offers — venues with current restaurant or Travio team offers. */
export function useSpecialOfferRestaurants(options: RestaurantHomepageOptions = {}) {
  return useHomepageVenues('offers', options)
}

/**
 * Algorithmically curated ids for one homepage rail. Used by the results page
 * to reorder the venues it already loaded without changing the list query.
 */
export function useRestaurantSectionIds(
  section: string | null | undefined,
  options: RestaurantHomepageOptions = {},
) {
  const validSection = isRestaurantHomepageSection(section) ? section : null

  return useQuery<SectionVenueIdsPayload, Error, string[]>({
    queryKey: sectionIdsKey(validSection ?? section ?? null, options),
    queryFn: () =>
      apiFetch<SectionVenueIdsPayload>(
        buildSectionVenueIdsPath(validSection ?? 'recommended', options),
      ),
    enabled: validSection != null,
    staleTime: STALE_TIME,
    select: (data) => data.venueIds,
  })
}
