/**
 * Clean city hub URL helpers + thresholds.
 *
 * Mirrors Expedition-Go-Backend-v2/src/core/services/cityHubService.js
 * (slugifyCity, cityHubPath, HUB_THRESHOLDS) so the SPA links to the same
 * canonical paths the backend prerenders and sitemaps.
 */

export type CityHubVertical = 'restaurants' | 'places' | 'tours'

export const HUB_THRESHOLDS = {
  overview: 6,
  restaurants: 5,
  places: 3,
  tours: 2,
} as const

export interface CityHubRestaurantCard {
  id: string
  slug: string
  name: string
  city: string | null
  region: string | null
  cuisines: string[]
  dietary: string[]
  priceBand: number | null
  rating: number | null
  reviewCount: number
  coverPhoto: string | null
  photos: string[]
  latitude?: number | null
  longitude?: number | null
}

export interface CityHubPlaceCard {
  id: string
  slug: string
  name: string
  town: string | null
  city: string | null
  region: string | null
  category: string | null
  placeType?: string | null
  image: string | null
  photos: string[]
  about: string | null
  latitude?: number | null
  longitude?: number | null
  tourCount: number
  avgRating: number | null
  reviewAvgRating: number | null
  reviewCount: number
}

export interface CityHubTourCard {
  id: string
  slug: string
  title: string
  name: string
  city: string | null
  region: string | null
  coverPhoto: string | null
  image: string | null
  startingPrice: number | null
  currency: string
  rating: number | null
  reviewCount: number
  durationMinutes?: number | null
}

export interface CityHub {
  slug: string
  city: string
  region: string | null
  counts: { restaurants: number; places: number; tours: number; total: number }
  indexable: boolean
  verticalIndexable: Record<CityHubVertical, boolean>
  blurb: string
  travelTip: string | null
  description: string
  updatedAt: string | null
  restaurants: CityHubRestaurantCard[]
  places: CityHubPlaceCard[]
  tours: CityHubTourCard[]
}

/** URL-safe city slug — identical to the backend's slugifyCity. */
export function slugifyCity(value: string | null | undefined): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function cityHubPath(slug: string, vertical?: CityHubVertical | null): string {
  const base = `/ghana/${encodeURIComponent(slug)}`
  return vertical ? `${base}/${vertical}` : base
}

export function cityDisplayFromSlug(slug: string): string {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function isHubVerticalIndexable(
  hub: Pick<CityHub, 'indexable' | 'verticalIndexable'>,
  vertical?: CityHubVertical | null,
): boolean {
  if (!vertical) return Boolean(hub.indexable)
  return Boolean(hub.verticalIndexable && hub.verticalIndexable[vertical])
}
