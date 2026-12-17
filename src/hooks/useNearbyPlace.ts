import { useApproximateLocation, type ApproximateLocation } from './useApproximateLocation'
import { useLocationSharing } from './useLocationSharing'
import { useStoredCoordinates } from './useStoredCoordinates'
import { getStoredLocation } from '../lib/analytics'

/**
 * The cities the "Nearby" sections know how to centre on, with the centroid
 * the API ranks around. City centroids are stable geographic facts; the API's
 * own picklist (`GET /places/cities`) carries the same values for the full set
 * of region capitals. This is also the set a GeoIP city name is matched
 * against — there is no picker, the row simply resolves to the traveller's own
 * network location.
 */
export const NEARBY_CITIES: ReadonlyArray<{ name: string; lat: number; lng: number; aliases?: string[] }> = [
  { name: 'Accra', lat: 5.6037, lng: -0.187 },
  { name: 'Kumasi', lat: 6.6885, lng: -1.6244 },
  { name: 'Takoradi', lat: 4.9048, lng: -1.7786, aliases: ['Sekondi-Takoradi', 'Sekondi'] },
  { name: 'Cape Coast', lat: 5.1053, lng: -1.2466 },
  { name: 'Tamale', lat: 9.4034, lng: -0.8424 },
  { name: 'Ho', lat: 6.6115, lng: 0.4713 },
  { name: 'Koforidua', lat: 6.094, lng: -0.2591 },
  { name: 'Sunyani', lat: 7.3399, lng: -2.3268 },
  { name: 'Dambai', lat: 8.0667, lng: 0.1833 },
  { name: 'Techiman', lat: 7.5909, lng: -1.9344 },
  { name: 'Goaso', lat: 6.8036, lng: -2.5172 },
  { name: 'Damongo', lat: 9.0833, lng: -1.8167 },
  { name: 'Nalerigu', lat: 10.5236, lng: -0.3694 },
  { name: 'Bolgatanga', lat: 10.7856, lng: -0.8514 },
  { name: 'Wa', lat: 10.0601, lng: -2.5099 },
  { name: 'Sefwi Wiawso', lat: 6.2167, lng: -2.4833 },
]

export const DEFAULT_NEARBY_CITY = 'Accra'

export type NearbyPlaceSource = 'exact' | 'approximate' | 'fallback'

export interface NearbyPlaceState {
  /** The city the row is centred on when there is no shared position. */
  city: string
  /** True when the traveller's own position is what the row measures from. */
  nearMe: boolean
  /** What every distance on the page is measured from. */
  position: { lat: number; lng: number }
  /**
   * Where the fix came from:
   *  - exact       — the traveller explicitly shared their device position
   *  - approximate — GeoIP network location inside Ghana
   *  - fallback    — no usable network location / outside Ghana; Accra default
   */
  source: NearbyPlaceSource
  /** True when `city` matched one of Ghana's canonical regional capitals. */
  cityKnown: boolean
  /** Raw GeoIP city, when the network lookup returned one. */
  approximateCity: string | null
}

function normalizeCityKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function cityCoords(name: string): { lat: number; lng: number } {
  const match = NEARBY_CITIES.find((entry) => entry.name.toLowerCase() === name.toLowerCase()) ?? NEARBY_CITIES[0]
  return { lat: match.lat, lng: match.lng }
}

/** The picker entry a GeoIP city name corresponds to, if any. */
function matchingCity(name: string | null): string | null {
  if (!name) return null
  const needle = normalizeCityKey(name)
  if (!needle) return null
  for (const entry of NEARBY_CITIES) {
    if (normalizeCityKey(entry.name) === needle) return entry.name
    if (entry.aliases?.some((alias) => normalizeCityKey(alias) === needle)) return entry.name
  }
  return null
}

/** Ghana bounding box used only when GeoIP omitted a country code. */
function withinGhanaBounds(lat: number, lng: number): boolean {
  return lat >= 4.4 && lat <= 11.3 && lng >= -3.4 && lng <= 1.4
}

function usableApproximateLocation(value: ApproximateLocation | null): value is ApproximateLocation {
  if (!value) return false
  if (!Number.isFinite(value.lat) || !Number.isFinite(value.lng)) return false
  const country = value.country?.trim().toUpperCase()
  if (country) return country === 'GH'
  return withinGhanaBounds(value.lat, value.lng)
}

/**
 * Where the "Nearby" sections measure from — resolved without asking, the way
 * GetYourGuide and Viator do it. No button, no permission prompt, no picker.
 *
 * Three explicit states: exact device position when the traveller has already
 * shared one; otherwise a usable GeoIP fix inside Ghana; otherwise an honest
 * Accra fallback. The source is carried so surfaces can label approximate and
 * fallback results truthfully instead of calling Accra "Near You".
 */
export function resolveNearbyPlace(
  approximate: ApproximateLocation | null | undefined,
  shared: { lat: number; lng: number } | null,
): NearbyPlaceState {
  const approx = usableApproximateLocation(approximate ?? null) ? approximate : null
  const detected = matchingCity(approx?.city ?? null)
  const rawCity = approx?.city?.trim() || null

  if (shared) {
    return {
      city: detected ?? rawCity ?? DEFAULT_NEARBY_CITY,
      nearMe: true,
      position: shared,
      source: 'exact',
      cityKnown: Boolean(detected),
      approximateCity: rawCity,
    }
  }

  if (approx) {
    return {
      city: detected ?? rawCity ?? DEFAULT_NEARBY_CITY,
      nearMe: false,
      position: { lat: approx.lat, lng: approx.lng },
      source: 'approximate',
      cityKnown: Boolean(detected),
      approximateCity: rawCity,
    }
  }

  return {
    city: DEFAULT_NEARBY_CITY,
    nearMe: false,
    position: cityCoords(DEFAULT_NEARBY_CITY),
    source: 'fallback',
    cityKnown: false,
    approximateCity: null,
  }
}

/**
 * Synchronous snapshot for prefetching outside React. Mirrors the hook's
 * initial state (stored coordinates when shared, else the approximate/default
 * location) so prefetched query keys match the page's first render.
 */
export function getNearbyPlaceSnapshot(
  approximate?: ApproximateLocation | null,
): NearbyPlaceState {
  const stored = getStoredLocation()
  const shared = stored ? { lat: stored.lat, lng: stored.lng } : null
  return resolveNearbyPlace(approximate ?? null, shared)
}

export function useNearbyPlace(): NearbyPlaceState {
  // Mount the sharing hook for its silent resolve: when the browser has already
  // granted access the exact position lands in storage without any gesture.
  useLocationSharing()
  const shared = useStoredCoordinates()
  const approximate = useApproximateLocation()

  return resolveNearbyPlace(approximate, shared)
}
