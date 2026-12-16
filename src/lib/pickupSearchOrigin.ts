/**
 * Geographic bias point for the Google Maps (SerpApi) fallback search on the
 * shared combo pickup picker.
 *
 * Mirrors the booking page's pickup picker: the meeting point is the primary
 * anchor, followed by the first pickup area (centre, then first polygon
 * vertex) and finally a pickup location. Only the first tour with usable
 * coordinates is needed — the server search is already Ghana-biased and the
 * origin merely keeps results close to the combo's pickup region.
 */

export interface PickupSearchOriginTour {
  meetingPointLat?: number | null
  meetingPointLng?: number | null
  pickupAreas?: ReadonlyArray<{
    lat?: number | null
    lng?: number | null
    polygon?: ReadonlyArray<readonly [number, number]> | null
  }> | null
  pickupLocations?: ReadonlyArray<{
    lat?: number | null
    lng?: number | null
  }> | null
}

function finiteCoord(value: unknown): number | null {
  if (value == null || value === '') return null
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : null
}

export function pickupSearchOriginFor(
  tours: readonly PickupSearchOriginTour[],
): { lat: number; lng: number } | null {
  for (const tour of tours) {
    const lat = finiteCoord(tour.meetingPointLat)
    const lng = finiteCoord(tour.meetingPointLng)
    if (lat != null && lng != null) return { lat, lng }
  }
  for (const tour of tours) {
    for (const area of tour.pickupAreas ?? []) {
      const lat = finiteCoord(area.lat)
      const lng = finiteCoord(area.lng)
      if (lat != null && lng != null) return { lat, lng }
      const vertex = area.polygon?.[0]
      const vLat = finiteCoord(vertex?.[0])
      const vLng = finiteCoord(vertex?.[1])
      if (vLat != null && vLng != null) return { lat: vLat, lng: vLng }
    }
    for (const loc of tour.pickupLocations ?? []) {
      const lat = finiteCoord(loc.lat)
      const lng = finiteCoord(loc.lng)
      if (lat != null && lng != null) return { lat, lng }
    }
  }
  return null
}
