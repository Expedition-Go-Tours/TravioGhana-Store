import { useQuery } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'

export interface ApproximateLocation {
  lat: number
  lng: number
  /** The town the GeoIP database places the address in, when it knows one. */
  city: string | null
  /** ISO country code from GeoIP (e.g. "GH"), when the database knows it. */
  country?: string | null
}

async function fetchApproximateLocation(): Promise<ApproximateLocation | null> {
  const res = await fetchWithAuth('/places/my-location')
  if (!res.ok) return null
  const payload = await res.json().catch(() => ({}))
  const location = payload?.data?.location
  if (!location || !Number.isFinite(location.lat) || !Number.isFinite(location.lng)) {
    return null
  }
  return {
    lat: location.lat,
    lng: location.lng,
    city: location.city ?? null,
    country: location.country ?? null,
  }
}

/**
 * Where the traveller probably is, from their network address.
 *
 * The device position needs a gesture the browser accepts as consent, so a
 * "Use my location" button can never be the only route to a Nearby section.
 * This is the prompt-free half: the API resolves the request IP through a
 * city-level GeoIP database (~25 km), which is honest enough to rank places by
 * distance as long as the storefront labels the result approximate.
 *
 * It is never stored — not even consent-gated storage. The lookup lives in the
 * query cache for the session and disappears with it, and the exact fix always
 * replaces it. A failed or blocked lookup resolves to null and the section
 * falls back to asking.
 */
export function useApproximateLocation(): ApproximateLocation | null {
  const { data } = useQuery({
    queryKey: ['places', 'my-location'],
    queryFn: fetchApproximateLocation,
    // The network's idea of where the traveller is changes rarely; one lookup
    // per hour keeps a long browsing session honest without re-asking.
    staleTime: 60 * 60_000,
    retry: false,
  })
  return data ?? null
}
