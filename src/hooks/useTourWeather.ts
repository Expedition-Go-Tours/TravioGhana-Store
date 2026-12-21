import { useQuery } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'

export interface TourWeatherLocation {
  name: string
  region?: string | null
  latitude: number
  longitude: number
  precision: 'tour' | 'meeting_point' | 'pickup' | 'itinerary' | 'city' | 'region'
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
