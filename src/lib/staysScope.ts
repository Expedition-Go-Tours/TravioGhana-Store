import {
  STAY_AMENITIES,
  STAY_CATEGORIES,
  STAYS,
  type Stay,
  type StayCategoryId,
} from '../data/stays'

export type StayPriceBand = 'under-2000' | '2000-3500' | 'over-3500'
export type StaySort = 'recommended' | 'rating' | 'price-asc' | 'price-desc' | 'newest'

export interface StayFilters {
  /** Free-text place scope (city, area or region). */
  place?: string
  /** Free-text keyword scope (property name, type or feature). */
  q?: string
  category?: StayCategoryId
  amenities?: string[]
  priceBand?: StayPriceBand
  minRating?: number
  sort?: StaySort
}

export const STAY_SORTS: { value: StaySort; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Top rated' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
]

export const STAY_PRICE_BANDS: { value: StayPriceBand; label: string }[] = [
  { value: 'under-2000', label: 'Under GHS 2,000' },
  { value: '2000-3500', label: 'GHS 2,000 – 3,500' },
  { value: 'over-3500', label: 'GHS 3,500+' },
]

export const STAY_AMENITY_FILTERS = STAY_AMENITIES

const CATEGORY_IDS = new Set(STAY_CATEGORIES.map((category) => category.id))
const PRICE_BAND_IDS = new Set(STAY_PRICE_BANDS.map((band) => band.value))
const SORT_IDS = new Set(STAY_SORTS.map((sort) => sort.value))
const AMENITY_KEYS = new Set(STAY_AMENITIES.map((amenity) => normalise(amenity)))

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function isStayCategoryId(value: string | null | undefined): value is StayCategoryId {
  return value != null && CATEGORY_IDS.has(value as StayCategoryId)
}

function isStayPriceBand(value: string | null | undefined): value is StayPriceBand {
  return value != null && PRICE_BAND_IDS.has(value as StayPriceBand)
}

function isStaySort(value: string | null | undefined): value is StaySort {
  return value != null && SORT_IDS.has(value as StaySort)
}

export function stayLocationLabel(stay: Stay): string {
  return [stay.area, stay.city, stay.region]
    .filter((part, index, parts) => Boolean(part) && parts.indexOf(part) === index)
    .join(', ')
}

/** Card-sized location: no region, matching the reference's "Ridge, Accra, Ghana". */
export function stayCardLocation(stay: Stay): string {
  const place = stay.area && stay.area !== stay.city ? `${stay.area}, ${stay.city}` : stay.city
  return `${place}, Ghana`
}

export function stayPlaceScore(stay: Stay, place: string): number {
  const needle = normalise(place)
  if (!needle) return 0
  const city = normalise(stay.city)
  const area = normalise(stay.area)
  const region = normalise(stay.region)
  if (city === needle || area === needle) return 3
  if (region === needle || normalise(`${stay.region} Region`) === needle) return 2
  return 0
}

function matchesKeyword(stay: Stay, query: string): boolean {
  const needle = normalise(query)
  if (!needle) return true
  return normalise(
    [stay.name, stay.city, stay.area, stay.region, stay.type, ...stay.features].join(' '),
  ).includes(needle)
}

function matchesAmenities(stay: Stay, amenities: string[]): boolean {
  if (amenities.length === 0) return true
  const features = stay.features.map(normalise)
  return amenities.every((amenity) =>
    features.some((feature) => feature.includes(normalise(amenity))),
  )
}

function matchesPriceBand(stay: Stay, band: StayPriceBand): boolean {
  if (band === 'under-2000') return stay.priceGhs <= 2000
  if (band === '2000-3500') return stay.priceGhs > 2000 && stay.priceGhs <= 3500
  return stay.priceGhs > 3500
}

function stayTimestamp(stay: Stay): number | null {
  const value = stay.updatedAt || stay.createdAt
  if (!value) return null
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? timestamp : null
}

/**
 * Newest-first ordering for the Stays catalogue.
 *
 * The public Stays API returns live properties ordered by `updatedAt` desc.
 * Using the timestamps makes that explicit and keeps a newly published
 * property at the front of the home rail. The reference catalogue has no
 * timestamps, so it keeps its existing "last seeded is newest" behavior.
 */
export function newestStaysFirst(stays: Stay[]): Stay[] {
  const hasTimestamps = stays.some((stay) => stayTimestamp(stay) != null)
  if (!hasTimestamps) return [...stays].reverse()

  return [...stays].sort((a, b) => {
    const aTime = stayTimestamp(a)
    const bTime = stayTimestamp(b)
    if (aTime != null && bTime != null && aTime !== bTime) return bTime - aTime
    if (aTime != null && bTime == null) return -1
    if (aTime == null && bTime != null) return 1
    return 0
  })
}

/**
 * Combine the live Stays API catalogue with the reference cards.
 *
 * Live inventory leads so a newly published property stays prominent, while
 * the reference catalogue keeps the page useful until enough suppliers have
 * published. A live row that shares an id or slug with a reference row wins,
 * so the same property is never shown twice.
 */
export function mergeStayCatalogues(live: Stay[], references: Stay[] = STAYS): Stay[] {
  if (live.length === 0) return [...references]

  const liveIds = new Set(live.map((stay) => stay.id))
  const liveSlugs = new Set(live.map((stay) => stay.slug))
  const referenceOnly = references.filter(
    (stay) => !liveIds.has(stay.id) && !liveSlugs.has(stay.slug),
  )

  return [...live, ...referenceOnly]
}

/** Filters and sorts the catalogue. The reference keeps the base order. */
export function filterStays(filters: StayFilters, catalogue: Stay[] = STAYS): Stay[] {
  const place = filters.place?.trim()
  const keyword = filters.q?.trim()
  const amenities = filters.amenities ?? []
  const sort = filters.sort ?? 'recommended'
  const newestOrder = sort === 'newest'
    ? new Map(newestStaysFirst(catalogue).map((stay, index) => [stay.id, index]))
    : null

  const rows = catalogue.map((stay, index) => ({
    stay,
    index,
    placeScore: place ? stayPlaceScore(stay, place) : 0,
  }))

  const filtered = rows.filter(({ stay, placeScore }) => {
    if (place && placeScore === 0) return false
    if (keyword && !matchesKeyword(stay, keyword)) return false
    if (filters.category && !stay.categories.includes(filters.category)) return false
    if (!matchesAmenities(stay, amenities)) return false
    if (filters.priceBand && !matchesPriceBand(stay, filters.priceBand)) return false
    if (filters.minRating != null && stay.rating < filters.minRating) return false
    return true
  })

  filtered.sort((a, b) => {
    // A place search leads with exact city/area matches, then the region.
    if (place && b.placeScore !== a.placeScore) return b.placeScore - a.placeScore
    switch (sort) {
      case 'rating':
        return b.stay.rating - a.stay.rating || b.stay.reviewCount - a.stay.reviewCount
      case 'price-asc':
        return a.stay.priceGhs - b.stay.priceGhs
      case 'price-desc':
        return b.stay.priceGhs - a.stay.priceGhs
      case 'newest':
        return (newestOrder?.get(a.stay.id) ?? 0) - (newestOrder?.get(b.stay.id) ?? 0)
      default:
        return a.index - b.index
    }
  })

  return filtered.map(({ stay }) => stay)
}

export function parseStayFilters(params: URLSearchParams): StayFilters {
  const category = params.get('category')
  const price = params.get('price')
  const sort = params.get('sort')
  const rating = Number(params.get('rating'))
  const amenities = (params.get('amenity') ?? '')
    .split(',')
    .map((amenity) => amenity.trim())
    .filter((amenity) => AMENITY_KEYS.has(normalise(amenity)))

  return {
    place: params.get('place')?.trim() || undefined,
    q: params.get('q')?.trim() || undefined,
    category: isStayCategoryId(category) ? category : undefined,
    amenities: amenities.length ? amenities : undefined,
    priceBand: isStayPriceBand(price) ? price : undefined,
    minRating: Number.isFinite(rating) && rating > 0 ? rating : undefined,
    sort: isStaySort(sort) ? sort : undefined,
  }
}

const SEARCH_KEYS = [
  'place',
  'q',
  'category',
  'amenity',
  'price',
  'rating',
  'sort',
  'checkIn',
  'checkOut',
  'guests',
] as const

/** True when the URL asks for the results view rather than the landing page. */
export function hasStaySearchParams(params: URLSearchParams): boolean {
  return SEARCH_KEYS.some((key) => params.has(key))
}

/** Build a shareable `/stays` URL, dropping empty values. */
export function buildStaySearchHref(
  values: Record<string, string | null | undefined> = {},
): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value != null && value !== '') params.set(key, value)
  }
  const query = params.toString()
  return query ? `/stays?${query}` : '/stays'
}

export function formatStayDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return value
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date)
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric' }).format(date)
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(date)
  return `${weekday}, ${day} ${month}`
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export function addDaysIso(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00`)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}
