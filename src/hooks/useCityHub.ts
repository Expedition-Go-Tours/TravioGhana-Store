import { useQuery } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'
import {
  cityDisplayFromSlug,
  HUB_THRESHOLDS,
  type CityHub,
  type CityHubPlaceCard,
  type CityHubRestaurantCard,
  type CityHubTourCard,
} from '../lib/cityHubs'

interface HubResponse {
  data?: { hub?: CityHub }
}

function roundOne(value: unknown): number | null {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null
}

function mapRestaurant(row: Record<string, unknown>): CityHubRestaurantCard {
  return {
    id: String(row.id || row.slug || ''),
    slug: String(row.slug || ''),
    name: String(row.name || ''),
    city: (row.city as string | null) ?? null,
    region: (row.region as string | null) ?? null,
    cuisines: Array.isArray(row.cuisines) ? (row.cuisines as string[]) : [],
    dietary: Array.isArray(row.dietary) ? (row.dietary as string[]) : [],
    priceBand: row.priceBand != null ? Number(row.priceBand) : null,
    rating: roundOne(row.rating ?? row.averageRating),
    reviewCount: Number(row.reviewCount) || 0,
    coverPhoto: (row.coverPhoto as string | null) ?? null,
    photos: Array.isArray(row.photos) ? (row.photos as string[]).slice(0, 4) : [],
    latitude: row.latitude != null ? Number(row.latitude) : null,
    longitude: row.longitude != null ? Number(row.longitude) : null,
  }
}

function mapPlace(row: Record<string, unknown>): CityHubPlaceCard {
  const image = (row.image as string | null) ?? (row.heroImage as string | null) ?? null
  const photos = Array.isArray(row.photos) ? (row.photos as string[]) : [image].filter(Boolean) as string[]
  return {
    id: String(row.id || row.slug || ''),
    slug: String(row.slug || ''),
    name: String(row.name || ''),
    town: (row.town as string | null) ?? (row.city as string | null) ?? null,
    city: (row.city as string | null) ?? (row.town as string | null) ?? null,
    region: (row.region as string | null) ?? null,
    category: (row.category as string | null) ?? null,
    placeType: (row.placeType as string | null) ?? null,
    image,
    photos,
    about: (row.about as string | null) ?? null,
    latitude: row.lat != null ? Number(row.lat) : row.latitude != null ? Number(row.latitude) : null,
    longitude: row.lng != null ? Number(row.lng) : row.longitude != null ? Number(row.longitude) : null,
    tourCount: Number(row.tourCount) || 0,
    avgRating: roundOne(row.avgRating),
    reviewAvgRating: roundOne(row.reviewAvgRating),
    reviewCount: Number(row.reviewCount) || 0,
  }
}

function mapTour(row: Record<string, unknown>): CityHubTourCard {
  const t = (row.tour as Record<string, unknown> | undefined) || row
  const title = String(t.title || t.name || '')
  const image = (t.coverPhoto as string | null) ?? (t.image as string | null) ?? null
  return {
    id: String(t.id || ''),
    slug: String(t.slug || ''),
    title,
    name: title,
    city: (t.destinationCity as string | null) ?? (t.city as string | null) ?? null,
    region: (t.region as string | null) ?? null,
    coverPhoto: image,
    image,
    startingPrice: t.startingPrice != null ? Number(t.startingPrice) : null,
    currency: String(t.currency || 'USD'),
    rating: roundOne(t.rating ?? t.averageRating),
    reviewCount: Number(t.reviewCount) || 0,
    durationMinutes: t.durationMinutes != null ? Number(t.durationMinutes) : null,
  }
}

/**
 * Preview-safe fallback: before the /city-hubs backend endpoint is deployed,
 * assemble the same hub shape from the existing public endpoints. Slugs map
 * back to display names (cape-coast -> "Cape Coast"), which matches all
 * high-volume city names.
 */
async function fetchFallbackHub(slug: string): Promise<CityHub> {
  const city = cityDisplayFromSlug(slug)
  const [restRes, placesRes, toursRes] = await Promise.all([
    fetchWithAuth(`/v1/restaurant-venues?brand=ghana&limit=48&sort=rating&city=${encodeURIComponent(city)}`),
    fetchWithAuth(`/places/search?limit=100&page=1&q=${encodeURIComponent(city)}`),
    fetchWithAuth(`/travioghana/tours?place=${encodeURIComponent(city)}&page=1&limit=24`),
  ])

  const restaurantsData = restRes.ok ? (await restRes.json().catch(() => ({}))).data : null
  const placesData = placesRes.ok ? (await placesRes.json().catch(() => ({}))).data : null
  const toursData = toursRes.ok ? (await toursRes.json().catch(() => ({}))).data : null

  const restaurants = ((restaurantsData?.venues ?? []) as Record<string, unknown>[])
    .map(mapRestaurant)
    .filter((r) => r.slug && r.name)
  const places = ((placesData?.places ?? []) as Record<string, unknown>[])
    .map(mapPlace)
    .filter((p) => p.slug && p.name && (p.city || '').toLowerCase() === city.toLowerCase())
  const tours = ((toursData?.tours ?? []) as Record<string, unknown>[])
    .map(mapTour)
    .filter((t) => t.id && t.slug && t.title)

  if (restaurants.length === 0 && places.length === 0 && tours.length === 0) {
    throw new Error('City hub not found')
  }

  const counts: CityHub['counts'] = {
    restaurants: restaurants.length,
    places: places.length,
    tours: tours.length,
    total: 0,
  }
  counts.total = counts.restaurants + counts.places + counts.tours
  const region = restaurants.find((r) => r.region)?.region || places.find((p) => p.region)?.region || null
  const blurb = `${city} is a destination in ${region ? `${region}, Ghana` : 'Ghana'} with ${counts.total} listed ${counts.total === 1 ? 'place' : 'places'} across dining, attractions and tours.`
  return {
    slug,
    city,
    region,
    counts,
    indexable: counts.total >= HUB_THRESHOLDS.overview,
    verticalIndexable: {
      restaurants: counts.restaurants >= HUB_THRESHOLDS.restaurants,
      places: counts.places >= HUB_THRESHOLDS.places,
      tours: counts.tours >= HUB_THRESHOLDS.tours,
    },
    blurb,
    travelTip: null,
    description: blurb,
    updatedAt: null,
    restaurants,
    places,
    tours,
  }
}

async function fetchCityHub(slug: string): Promise<CityHub> {
  const res = await fetchWithAuth(`/city-hubs/${encodeURIComponent(slug)}?brand=ghana`)
  if (res.ok) {
    const payload = (await res.json().catch(() => ({}))) as HubResponse
    const hub = payload.data?.hub
    if (hub && hub.slug) return hub
  }
  // Endpoint not deployed yet (404) or unavailable: fall back to existing APIs.
  return fetchFallbackHub(slug)
}

export function useCityHub(slug: string) {
  return useQuery<CityHub, Error>({
    queryKey: ['city-hub', slug],
    enabled: Boolean(slug),
    staleTime: 5 * 60_000,
    queryFn: () => fetchCityHub(slug),
  })
}
