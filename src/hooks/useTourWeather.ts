import { useQuery } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'

export interface TourWeatherLocation {
  name: string
  region?: string | null
  latitude: number
  longitude: number
  precision: 'tour' | 'meeting_point' | 'pickup' | 'itinerary' | 'city' | 'region' | 'point'
  timezone: string
}

export interface TourWeatherCurrent {
  temperatureC: number | null
  feelsLikeC: number | null
  condition: string
  conditionCode: number | null
  conditionText?: string | null
  isDay: boolean
  humidity: number | null
  windKph: number | null
  windDirection: string | null
  precipitationMm: number | null
  uvIndex: number | null
  observedAt: string | null
}

export interface TourWeatherHour {
  time: string | null
  temperatureC: number | null
  condition: string
  conditionCode: number | null
  conditionText?: string | null
  isDay: boolean
  precipitationChance: number | null
}

export interface TourWeatherDay {
  date: string
  condition: string
  conditionCode: number | null
  conditionText?: string | null
  highC: number | null
  lowC: number | null
  precipitationChance: number | null
  uvIndexMax: number | null
}

export interface TourWeatherData {
  available: boolean
  reason?: string
  location?: TourWeatherLocation
  current?: TourWeatherCurrent
  hourly?: TourWeatherHour[]
  daily?: TourWeatherDay[]
  fetchedAt?: string
  provider?: { name: string; url: string }
}

export function useTourWeather(slug?: string | null) {
  return useQuery({
    queryKey: ['weather', 'tour', slug],
    enabled: !!slug,
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
    queryFn: async () => {
      const res = await fetchWithAuth(`/tours/${encodeURIComponent(slug!)}/weather`)
      if (!res.ok) throw new Error(`Weather request failed (${res.status})`)
      const payload = await res.json().catch(() => ({}))
      return (payload.data ?? { available: false }) as TourWeatherData
    },
  })
}

/** Geo weather input for place / restaurant / any point (no tour slug). */
export interface GeoWeatherInput {
  kind: 'geo'
  lat: number
  lng: number
  name: string
  region?: string | null
}

export type EntityWeatherInput = { kind?: 'tour'; slug: string | null | undefined } | GeoWeatherInput

/**
 * One weather hook for any entity. Tours resolve through the smart
 * /tours/:slug/weather endpoint (meeting point / pickup / itinerary aware);
 * places and restaurants pass coordinates and use the geo endpoint. Returns the
 * same `TourWeatherData` DTO so `TourWeather` renders identically everywhere.
 */
export function useEntityWeather(input: EntityWeatherInput) {
  const isGeo = input.kind === 'geo'
  const geo = isGeo ? (input as GeoWeatherInput) : null
  const slug = isGeo ? null : (input as { slug: string | null | undefined }).slug

  return useQuery({
    queryKey: isGeo
      ? ['weather', 'geo', geo!.lat, geo!.lng, geo!.name, geo!.region ?? null]
      : ['weather', 'tour', slug],
    enabled: isGeo ? Number.isFinite(geo!.lat) && Number.isFinite(geo!.lng) : !!slug,
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
    queryFn: async () => {
      const url = isGeo
        ? `/weather?lat=${geo!.lat}&lng=${geo!.lng}&name=${encodeURIComponent(geo!.name)}${
            geo!.region ? `&region=${encodeURIComponent(geo!.region)}` : ''
          }`
        : `/tours/${encodeURIComponent(slug!)}/weather`
      const res = await fetchWithAuth(url)
      if (!res.ok) throw new Error(`Weather request failed (${res.status})`)
      const payload = await res.json().catch(() => ({}))
      return (payload.data ?? { available: false }) as TourWeatherData
    },
  })
}
