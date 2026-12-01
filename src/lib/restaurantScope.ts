import type { RestaurantPlaceSuggestion } from '../hooks/useRestaurantSearch'

/**
 * The city facets the restaurants sidebar exposes. Typing a city into the
 * search field must land on the same filter the City radio sets, not a radius
 * drawn around the first map match — otherwise "Accra" produces a place chip
 * ("Near Accra") that contradicts the "in Accra" city filter beside it.
 */
export const RESTAURANT_CITIES = [
  'Accra',
  'Kumasi',
  'Cape Coast',
  'Takoradi',
  'Tamale',
  'Elmina',
]

/** Returns the canonical city label when the name is one of the facets. */
export function matchRestaurantCity(name: string): string | null {
  const needle = name.trim().toLowerCase()
  return RESTAURANT_CITIES.find((city) => city.toLowerCase() === needle) ?? null
}

export type RestaurantScopePatch = Record<string, string>

/**
 * The URL filters a place suggestion should apply. A city becomes the City
 * facet; any other place becomes a radius scope around its map point. A
 * suggestion the location service returned without coordinates still produces
 * a text search — it never invents a centre point.
 */
export function restaurantPlacePatch(place: RestaurantPlaceSuggestion): RestaurantScopePatch {
  const city = matchRestaurantCity(place.name)
  if (city) return { city }
  if (place.latitude == null || place.longitude == null) return { q: place.name }
  return {
    place: place.name,
    lat: String(place.latitude),
    lng: String(place.longitude),
    radiusKm: String(place.radiusKm ?? 10),
  }
}

/** Full URL for a place suggestion, used by the hero and navbar searches. */
export function restaurantPlaceHref(place: RestaurantPlaceSuggestion): string {
  return `/restaurants?${new URLSearchParams(restaurantPlacePatch(place)).toString()}`
}

export type RestaurantSearchResolution =
  | { kind: 'place'; place: RestaurantPlaceSuggestion }
  | { kind: 'text'; q: string }

/**
 * Resolve typed text the way the tours search does: prefer a place whose name
 * matches the query, and only fall back to a text search when nothing does.
 * Without this the restaurant field always wrote `?q=`, so "Accra" became a
 * text search even though the server knew Accra as a place.
 *
 * An exact name match wins over a longer namesake: typing "Accra" must not
 * resolve to "Accra New Town" just because the map ranks it first.
 */
export function resolveRestaurantSearch(
  query: string,
  places: RestaurantPlaceSuggestion[],
): RestaurantSearchResolution {
  const q = query.trim()
  const needle = q.toLowerCase()
  const named = places.map((place) => ({
    place,
    name: place.name.trim().toLowerCase(),
  }))

  const exact = named.find((candidate) => candidate.name === needle)
  if (exact) return { kind: 'place', place: exact.place }

  const prefixed = named.find((candidate) => candidate.name.startsWith(needle))
  if (prefixed) return { kind: 'place', place: prefixed.place }

  const extended = named.find((candidate) => needle.startsWith(candidate.name))
  if (extended) return { kind: 'place', place: extended.place }

  return { kind: 'text', q }
}

/** `/restaurants` URL for a typed query, shared by the hero and navbar. */
export function restaurantSearchHref(
  query: string,
  places: RestaurantPlaceSuggestion[],
): string {
  const q = query.trim()
  if (!q) return '/restaurants'
  const resolution = resolveRestaurantSearch(q, places)
  if (resolution.kind === 'place') return restaurantPlaceHref(resolution.place)
  return `/restaurants?q=${encodeURIComponent(q)}`
}
