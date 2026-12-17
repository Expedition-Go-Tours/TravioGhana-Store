import { queryClient } from './queryClient'
import { apiFetch } from './api'
import {
  buildRestaurantVenuePath,
  type RestaurantVenueFilters,
  type RestaurantVenuePage,
} from '../hooks/useRestaurantVenues'
import { fetchPlacesHome } from '../hooks/usePlaces'
import { fetchHomepageData } from '../hooks/useHomepageSections'
import { getNearbyPlaceSnapshot } from '../hooks/useNearbyPlace'
import type { ApproximateLocation } from '../hooks/useApproximateLocation'
import {
  AllToursPage,
  PlacesPage,
  RestaurantsPage,
  StaysPage,
} from './storefrontPages'

/**
 * Warm the storefront verticals before a tab or home logo is clicked.
 *
 * Every home page is a preloadable lazy route: calling preload() resolves the
 * route component synchronously for the next render, and the queries warmed
 * here use the exact keys the pages read on their first render. That way a
 * prefetched home paints populated instead of flashing a route fallback, then
 * a page skeleton, then content.
 */

function currentApproximateLocation(): ApproximateLocation | null {
  return queryClient.getQueryData<ApproximateLocation | null>(['places', 'my-location']) ?? null
}

/**
 * Tours home (`/`) — the unified homepage payload. HomePage itself is in the
 * main bundle; warming the payload keeps the hero and top rails populated when
 * returning from a detail page.
 */
let toursHomeWarmed = false
export function prefetchToursHome(): void {
  if (toursHomeWarmed) return
  toursHomeWarmed = true
  void queryClient
    .prefetchQuery({
      queryKey: ['homepage', 'all'],
      queryFn: fetchHomepageData,
      staleTime: 5 * 60_000,
    })
    .catch(() => {
      /* a failed warmup must never break navigation */
    })
}

/** Tours filter page (`/tours`) — preload the lazy AllToursPage chunk. */
let toursBrowseWarmed = false
export function prefetchToursBrowse(): void {
  if (toursBrowseWarmed) return
  toursBrowseWarmed = true
  void AllToursPage.preload().catch(() => {
    /* best-effort warmup — navigation still loads the chunk itself */
  })
}

/** Stays home (`/stays`) — bundled reference data, so only the chunk warms. */
let staysWarmed = false
export function prefetchStaysHome(): void {
  if (staysWarmed) return
  staysWarmed = true
  void StaysPage.preload().catch(() => {
    /* best-effort warmup — navigation still loads the chunk itself */
  })
}

/**
 * Places home (`/places`) — route chunk plus the scored home payload keyed on
 * the same nearby snapshot the page uses on first render.
 */
let placesWarmed = false
export function prefetchPlacesHome(): void {
  if (placesWarmed) return
  placesWarmed = true

  void PlacesPage.preload().catch(() => {
    /* best-effort warmup — navigation still loads the chunk itself */
  })

  const snapshot = getNearbyPlaceSnapshot(currentApproximateLocation())
  const lat = snapshot.position.lat
  const lng = snapshot.position.lng
  void queryClient
    .prefetchQuery({
      queryKey: ['places', 'home', lat, lng],
      queryFn: () => fetchPlacesHome(lat, lng),
      staleTime: 10 * 60_000,
    })
    .catch(() => {
      /* a failed warmup must never break the tab switch */
    })
}

/**
 * Restaurants home (`/restaurants`) — route chunk, facets and the first rails,
 * using the exact query keys RestaurantHome reads so they paint populated.
 */
let restaurantsWarmed = false
export function prefetchRestaurantHome(): void {
  if (restaurantsWarmed) return
  restaurantsWarmed = true

  void RestaurantsPage.preload().catch(() => {
    /* best-effort warmup — navigation still loads the chunk itself */
  })

  // Explore by Cuisine / Explore Restaurants by Region tiles.
  void queryClient
    .prefetchQuery({
      queryKey: ['restaurant-venue-homepage', 'facets'],
      queryFn: () =>
        apiFetch<unknown>('/v1/restaurant-venues/homepage/facets?brand=ghana'),
      staleTime: 10 * 60_000,
    })
    .catch(() => {
      /* a failed warmup must never break the tab switch */
    })

  const snapshot = getNearbyPlaceSnapshot(currentApproximateLocation())
  const nearbyFilters: RestaurantVenueFilters = snapshot.nearMe
    ? {
        lat: snapshot.position.lat,
        lng: snapshot.position.lng,
        radiusKm: 10,
        sort: 'rating',
        limit: 50,
      }
    : { city: snapshot.city, sort: 'rating', limit: 50 }

  const rails: RestaurantVenueFilters[] = [
    nearbyFilters,
    { sort: 'rating', minReviews: 5, limit: 50 },
    { cuisine: 'ghanaian', sort: 'rating', limit: 50 },
    { sort: 'demand', limit: 50 },
  ]

  for (const filters of rails) {
    void queryClient
      .prefetchInfiniteQuery({
        queryKey: ['restaurant-venues', filters],
        queryFn: ({ pageParam }) =>
          apiFetch<RestaurantVenuePage>(
            buildRestaurantVenuePath(filters, pageParam as string | undefined),
          ),
        initialPageParam: undefined as string | undefined,
        staleTime: 60_000,
      })
      .catch(() => {
        /* a failed warmup must never break the tab switch */
      })
  }
}
