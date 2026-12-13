import { useState } from 'react'
import { useApproximateLocation } from './useApproximateLocation'
import { useLocationSharing } from './useLocationSharing'
import { useStoredCoordinates } from './useStoredCoordinates'

/**
 * The cities the "Nearby" picker offers, with the centroid the API ranks
 * around. City centroids are stable geographic facts; the API's own picklist
 * (`GET /places/cities`) carries the same values for the full set of region
 * capitals.
 */
export const NEARBY_CITIES: ReadonlyArray<{ name: string; lat: number; lng: number }> = [
  { name: 'Accra', lat: 5.6037, lng: -0.187 },
  { name: 'Kumasi', lat: 6.6885, lng: -1.6244 },
  { name: 'Takoradi', lat: 4.9048, lng: -1.7786 },
  { name: 'Cape Coast', lat: 5.1053, lng: -1.2466 },
  { name: 'Tamale', lat: 9.4034, lng: -0.8424 },
  { name: 'Ho', lat: 6.6115, lng: 0.4713 },
]

export const DEFAULT_NEARBY_CITY = 'Accra'

export interface NearbyPlaceState {
  /** The city the row is centred on while it is not centred on the traveller. */
  city: string
  /** Pick a city by hand; `null` goes back to the detected position. */
  setCity: (city: string | null) => void
  /** True when the traveller's own position is what the row measures from. */
  nearMe: boolean
  /** What every distance on the page is measured from. */
  position: { lat: number; lng: number }
}

function cityCoords(name: string): { lat: number; lng: number } {
  const match = NEARBY_CITIES.find((entry) => entry.name === name) ?? NEARBY_CITIES[0]
  return { lat: match.lat, lng: match.lng }
}

/** The picker entry a GeoIP city name corresponds to, if any. */
function matchingCity(name: string | null): string | null {
  if (!name) return null
  const needle = name.trim().toLowerCase()
  return NEARBY_CITIES.find((entry) => entry.name.toLowerCase() === needle)?.name ?? null
}

/**
 * Where the "Nearby" sections measure from — resolved without asking, the way
 * GetYourGuide and Viator do it. No button, no permission prompt.
 *
 * Three tiers, best first: the device position when the traveller has already
 * shared one (and when the browser has granted access, it is resolved silently
 * on mount), then the city their network address points at, then a city they
 * picked by hand. The picker stays to move the row somewhere else, which is
 * browse behaviour rather than a location request.
 */
export function useNearbyPlace(): NearbyPlaceState {
  const [chosen, setChosen] = useState<string | null>(null)
  // Mount the sharing hook for its silent resolve: when the browser has already
  // granted access the exact position lands in storage without any gesture.
  useLocationSharing()
  const shared = useStoredCoordinates()
  const approximate = useApproximateLocation()

  const detected = matchingCity(approximate?.city ?? null) ?? DEFAULT_NEARBY_CITY

  return {
    city: chosen ?? detected,
    setCity: setChosen,
    nearMe: shared != null && chosen == null,
    position: chosen ? cityCoords(chosen) : (shared ?? cityCoords(detected)),
  }
}
