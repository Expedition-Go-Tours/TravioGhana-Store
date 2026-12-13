import { useApproximateLocation } from './useApproximateLocation'
import { useStoredCoordinates } from './useStoredCoordinates'

export interface PlacePosition {
  lat: number
  lng: number
  /**
   * `exact` — the device position the traveller explicitly shared.
   * `approximate` — resolved from their network address (city-level, ~25 km),
   * which needs no prompt and therefore must be labelled wherever its
   * distances appear.
   */
  accuracy: 'exact' | 'approximate'
  city: string | null
}

/**
 * The best position available for ranking places: the traveller's shared
 * device fix when there is one, otherwise the network's city-level guess.
 *
 * Consumers must respect `accuracy`: a distance derived from an approximate
 * fix is useful for ordering and misleading if presented as precise.
 */
export function usePlacePosition(): PlacePosition | null {
  const exact = useStoredCoordinates()
  const approximate = useApproximateLocation()
  if (exact) return { lat: exact.lat, lng: exact.lng, accuracy: 'exact', city: null }
  if (approximate) {
    return {
      lat: approximate.lat,
      lng: approximate.lng,
      accuracy: 'approximate',
      city: approximate.city,
    }
  }
  return null
}
