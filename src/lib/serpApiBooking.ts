/**
 * Client wrapper for the storefront's `/api/booking-search` route.
 *
 * The route proxies the SerpApi Booking.com engine; the key stays server-side
 * (SerpApi has no CORS support and the Vite build guard rejects a browser
 * reference). This wrapper only owns normalisation, caching and friendly
 * status mapping.
 *
 * Booking.com's search API returns one recommended room per property, not the
 * full room inventory. The detail page therefore uses this for live prices,
 * availability and policies and links out to Booking.com for every room type.
 */

export interface BookingRoom {
  name: string
  type: string | null
  beds: number | null
  bedOptions: string[]
  bedrooms: number | null
  bathrooms: number | null
  kitchens: number | null
  livingRooms: number | null
  size: string | null
}

export interface BookingProperty {
  propertyId: number | null
  name: string
  type: string | null
  hotelClass: number | null
  preferredPartner: boolean
  link: string | null
  location: string | null
  address: string | null
  distance: string | null
  publicTransport: string | null
  lat: number | null
  lng: number | null
  rating: number | null
  ratingText: string | null
  reviews: number | null
  locationRating: number | null
  externalRating: number | null
  externalReviews: number | null
  price: number | null
  pricePerNight: number | null
  oldPrice: number | null
  taxesAndFees: number | null
  currency: string | null
  rooms: BookingRoom[]
  mealPlan: string | null
  freeCancellation: boolean
  freeCancellationUntil: string | null
  noPrepayment: boolean
  availability: string | null
  soldOut: boolean
  deals: string[]
  thumbnail: string | null
}

export interface BookingSearchParams {
  query: string
  city: string
  propertyId?: number | null
  checkIn: string
  checkOut: string
  adults: number
  children: number
  childAges: number[]
  rooms: number
}

export type BookingSearchStatus =
  | 'ok'
  | 'empty'
  | 'not_configured'
  | 'quota'
  | 'not_found'
  | 'invalid'
  | 'unavailable'

export interface BookingSearchOutcome {
  status: BookingSearchStatus
  property: BookingProperty | null
}

export interface BookingListSearchOutcome {
  status: BookingSearchStatus
  properties: BookingProperty[]
}

const MAX_CACHE_SIZE = 50
const MAX_LIST_CACHE_SIZE = 20
const cache = new Map<string, BookingProperty>()
const listCache = new Map<string, BookingProperty[]>()

/** Clears the in-memory cache (tests, forced refresh, sign-out). */
export function clearSerpApiBookingCache(): void {
  cache.clear()
  listCache.clear()
}

function cacheKey(params: BookingSearchParams): string {
  return [
    params.query.trim().toLowerCase(),
    params.city.trim().toLowerCase(),
    params.propertyId ?? '',
    params.checkIn,
    params.checkOut,
    params.adults,
    params.children,
    params.childAges.join(','),
    params.rooms,
  ].join('|')
}

function getCached(key: string): BookingProperty | null {
  const hit = cache.get(key)
  if (!hit) return null
  cache.delete(key)
  cache.set(key, hit)
  return hit
}

function setCached(key: string, property: BookingProperty): void {
  if (cache.has(key)) {
    cache.delete(key)
  } else if (cache.size >= MAX_CACHE_SIZE) {
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
  cache.set(key, property)
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value))
}

function isBookingRoom(value: unknown): value is BookingRoom {
  if (!value || typeof value !== 'object') return false
  const room = value as Record<string, unknown>
  return (
    typeof room.name === 'string'
    && (room.type === null || typeof room.type === 'string')
    && isNullableNumber(room.beds)
    && Array.isArray(room.bedOptions)
    && room.bedOptions.every((bed) => typeof bed === 'string')
    && isNullableNumber(room.bedrooms)
    && isNullableNumber(room.bathrooms)
    && isNullableNumber(room.kitchens)
    && isNullableNumber(room.livingRooms)
    && (room.size === null || typeof room.size === 'string')
  )
}

function isBookingProperty(value: unknown): value is BookingProperty {
  if (!value || typeof value !== 'object') return false
  const property = value as Record<string, unknown>
  return (
    typeof property.name === 'string'
    && (property.propertyId === null || typeof property.propertyId === 'number')
    && (property.type === null || typeof property.type === 'string')
    && isNullableNumber(property.hotelClass)
    && typeof property.preferredPartner === 'boolean'
    && (property.link === null || typeof property.link === 'string')
    && (property.location === null || typeof property.location === 'string')
    && (property.address === null || typeof property.address === 'string')
    && (property.distance === null || typeof property.distance === 'string')
    && (property.publicTransport === null || typeof property.publicTransport === 'string')
    && isNullableNumber(property.lat)
    && isNullableNumber(property.lng)
    && isNullableNumber(property.rating)
    && (property.ratingText === null || typeof property.ratingText === 'string')
    && isNullableNumber(property.reviews)
    && isNullableNumber(property.locationRating)
    && isNullableNumber(property.externalRating)
    && isNullableNumber(property.externalReviews)
    && isNullableNumber(property.price)
    && isNullableNumber(property.pricePerNight)
    && isNullableNumber(property.oldPrice)
    && isNullableNumber(property.taxesAndFees)
    && (property.currency === null || typeof property.currency === 'string')
    && Array.isArray(property.rooms)
    && property.rooms.every(isBookingRoom)
    && (property.mealPlan === null || typeof property.mealPlan === 'string')
    && typeof property.freeCancellation === 'boolean'
    && (property.freeCancellationUntil === null || typeof property.freeCancellationUntil === 'string')
    && typeof property.noPrepayment === 'boolean'
    && (property.availability === null || typeof property.availability === 'string')
    && typeof property.soldOut === 'boolean'
    && Array.isArray(property.deals)
    && property.deals.every((deal) => typeof deal === 'string')
    && (property.thumbnail === null || typeof property.thumbnail === 'string')
  )
}

function statusFromReason(reason: unknown): BookingSearchStatus {
  switch (reason) {
    case 'not_configured':
    case 'quota':
    case 'not_found':
    case 'invalid':
      return reason
    default:
      return 'unavailable'
  }
}

/**
 * Fetches a property's live Booking.com rate. Never throws: callers switch on
 * `status` to decide between live data, an indicative fallback and a date
 * change prompt.
 */
export async function fetchBookingProperty(
  params: BookingSearchParams,
  signal?: AbortSignal,
): Promise<BookingSearchOutcome> {
  const query = params.query.trim()
  if (query.length < 3) return { status: 'empty', property: null }

  const key = cacheKey({ ...params, query })
  const cached = getCached(key)
  if (cached) return { status: 'ok', property: cached }

  const search = new URLSearchParams({
    q: query,
    city: params.city.trim(),
    checkIn: params.checkIn,
    checkOut: params.checkOut,
    adults: String(params.adults),
    children: String(params.children),
    rooms: String(params.rooms),
  })
  if (params.propertyId) search.set('propertyId', String(params.propertyId))
  if (params.children > 0 && params.childAges.length > 0) {
    search.set('childAges', params.childAges.join(','))
  }

  let response: Response
  try {
    response = await fetch(`/api/booking-search?${search.toString()}`, {
      headers: { accept: 'application/json' },
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { status: 'unavailable', property: null }
    }
    return { status: 'unavailable', property: null }
  }

  if (!response.ok) {
    return {
      status: response.status === 429 ? 'quota' : 'unavailable',
      property: null,
    }
  }

  const body = (await response.json().catch(() => null)) as
    | { ok?: boolean; reason?: string; property?: unknown }
    | null
  if (!body || body.ok !== true) {
    return { status: statusFromReason(body?.reason), property: null }
  }
  if (!isBookingProperty(body.property)) {
    return { status: 'unavailable', property: null }
  }

  setCached(key, body.property)
  return { status: 'ok', property: body.property }
}

function getCachedList(key: string): BookingProperty[] | null {
  const hit = listCache.get(key)
  if (!hit) return null
  listCache.delete(key)
  listCache.set(key, hit)
  return hit
}

function setCachedList(key: string, properties: BookingProperty[]): void {
  if (listCache.has(key)) {
    listCache.delete(key)
  } else if (listCache.size >= MAX_LIST_CACHE_SIZE) {
    const oldest = listCache.keys().next().value
    if (oldest) listCache.delete(oldest)
  }
  listCache.set(key, properties)
}

/**
 * Searches Booking.com's live inventory for the stays results page. The route
 * returns many properties (unlike `fetchBookingProperty`, which resolves one
 * property for a detail page), normalized and already limited to Ghana.
 */
export async function fetchBookingProperties(
  params: BookingSearchParams,
  signal?: AbortSignal,
): Promise<BookingListSearchOutcome> {
  const query = params.query.trim()
  if (query.length < 3) return { status: 'empty', properties: [] }

  const key = `list|${cacheKey({ ...params, query })}`
  const cached = getCachedList(key)
  if (cached) return { status: cached.length ? 'ok' : 'empty', properties: cached }

  const search = new URLSearchParams({
    list: '1',
    q: query,
    city: params.city.trim(),
    checkIn: params.checkIn,
    checkOut: params.checkOut,
    adults: String(params.adults),
    children: String(params.children),
    rooms: String(params.rooms),
  })
  if (params.children > 0 && params.childAges.length > 0) {
    search.set('childAges', params.childAges.join(','))
  }

  let response: Response
  try {
    response = await fetch(`/api/booking-search?${search.toString()}`, {
      headers: { accept: 'application/json' },
      signal,
    })
  } catch {
    return { status: 'unavailable', properties: [] }
  }

  if (!response.ok) {
    return {
      status: response.status === 429 ? 'quota' : 'unavailable',
      properties: [],
    }
  }

  const body = (await response.json().catch(() => null)) as
    | { ok?: boolean; reason?: string; properties?: unknown }
    | null
  if (!body || body.ok !== true) {
    return { status: statusFromReason(body?.reason), properties: [] }
  }
  if (!Array.isArray(body.properties)) {
    return { status: 'unavailable', properties: [] }
  }

  const properties = body.properties.filter(isBookingProperty)
  if (properties.length !== body.properties.length) {
    return { status: 'unavailable', properties: [] }
  }

  setCachedList(key, properties)
  return { status: properties.length ? 'ok' : 'empty', properties }
}
