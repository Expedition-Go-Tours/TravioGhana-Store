import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { StayDetailView } from '../../lib/stayDetailView'
import {
  searchGhanaLocations,
  type GhanaMapPlace,
} from '../../lib/serpApiMapsSearch'

/** Ignore a Google Maps match that is implausibly far from the known area. */
const MAX_MATCH_DISTANCE_KM = 30

function clean(value: string | null | undefined): string {
  return (value || '').trim().replace(/\s+/g, ' ')
}

function normalise(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Build the most precise address query available for this property. */
export function stayMapQuery(view: StayDetailView): string {
  const bookingAddress = clean(view.booking?.address)
  if (bookingAddress) {
    const bookingCity = clean(view.booking?.location)
    const parts = [bookingAddress]
    if (bookingCity && !normalise(bookingAddress).includes(normalise(bookingCity))) {
      parts.push(bookingCity)
    }
    if (!/ghana/i.test(bookingAddress)) parts.push('Ghana')
    return parts.join(', ')
  }

  const stayAddress = clean(view.stay.address)
  if (stayAddress) {
    const parts = [stayAddress]
    const city = clean(view.stay.city)
    if (city && !normalise(stayAddress).includes(normalise(city))) parts.push(city)
    if (!/ghana/i.test(stayAddress)) parts.push('Ghana')
    return parts.join(', ')
  }

  if (view.location.address) return clean(view.location.address)
  return [clean(view.stay.name), clean(view.stay.city), 'Ghana'].filter(Boolean).join(', ')
}

function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * Pick the SerpApi result that best represents the property. Results are
 * already Ghana-filtered and origin-biased by the server; this guard rejects
 * a same-named place far outside the property's area and then prefers results
 * whose title/address overlaps the property name.
 */
export function pickStayMapPlace(
  results: GhanaMapPlace[],
  origin: { lat: number; lng: number } | null,
  propertyName: string,
): GhanaMapPlace | null {
  if (results.length === 0) return null
  const nearby = origin
    ? results.filter((place) => distanceKm(place, origin) <= MAX_MATCH_DISTANCE_KM)
    : results
  if (nearby.length === 0) return null

  const tokens = normalise(propertyName)
    .split(/\W+/)
    .filter((token) => token.length >= 3)

  let best = nearby[0]
  let bestScore = Number.NEGATIVE_INFINITY
  for (const place of nearby) {
    const haystack = normalise(`${place.title} ${place.address}`)
    let score = place.placeId ? 1 : 0
    for (const token of tokens) {
      if (haystack.includes(token)) score += 2
    }
    if (score > bestScore) {
      best = place
      bestScore = score
    }
  }
  return best
}

/**
 * Google Maps URL for the resolved place. A place ID makes Google open the
 * actual place page; without one, a text search for the title/address is the
 * next best result. Coordinates are only a last resort.
 */
export function googleMapsUrlForStay(
  place: GhanaMapPlace | null,
  fallbackQuery: string,
  lat: number | null,
  lng: number | null,
): string | null {
  if (place) {
    const params = new URLSearchParams({ api: '1' })
    const query = [place.title, place.address].filter(Boolean).join(', ')
    if (query) params.set('query', query)
    if (place.placeId) params.set('query_place_id', place.placeId)
    if (query || place.placeId) {
      return `https://www.google.com/maps/search/?${params.toString()}`
    }
  }

  const query = clean(fallbackQuery)
  if (query) {
    return `https://www.google.com/maps/search/?${new URLSearchParams({
      api: '1',
      query,
    }).toString()}`
  }

  if (lat != null && lng != null) {
    return `https://www.google.com/maps/search/?${new URLSearchParams({
      api: '1',
      query: `${lat},${lng}`,
    }).toString()}`
  }

  return null
}

/**
 * Resolve the property through SerpApi only once the location section is near
 * the viewport. React Query keeps the result for a day, so opening the same
 * property again does not spend another SerpApi credit.
 */
export function useStayMapPlace(view: StayDetailView, enabled: boolean) {
  const query = useMemo(() => stayMapQuery(view), [view])
  const lat = view.location.lat
  const lng = view.location.lng
  const origin = useMemo(
    () => (lat != null && lng != null ? { lat, lng } : null),
    [lat, lng],
  )

  const { data, isLoading } = useQuery({
    queryKey: ['stay-map-place', query, lat, lng],
    queryFn: () => searchGhanaLocations(query, origin),
    enabled: enabled && query.trim().length >= 3,
    staleTime: 24 * 60 * 60 * 1000,
    retry: false,
  })

  const place = data?.status === 'ok'
    ? pickStayMapPlace(data.results, origin, view.stay.name)
    : null

  return { query, place, isLoading }
}
