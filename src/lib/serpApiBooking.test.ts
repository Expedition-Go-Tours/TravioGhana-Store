import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearSerpApiBookingCache,
  fetchBookingProperties,
  fetchBookingProperty,
  type BookingProperty,
} from './serpApiBooking'

const fetchMock = vi.fn()

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const property: BookingProperty = {
  propertyId: 11780306,
  name: 'The Signature Hotel Apartment Accra Ghana',
  type: 'Condo hotel',
  hotelClass: 4,
  preferredPartner: true,
  link: 'https://www.booking.com/hotel/gh/the-signature-apartment-accra-ghana.html',
  location: 'Accra',
  address: '10 Boundary Road',
  distance: '2 miles from downtown',
  publicTransport: null,
  lat: 5.6263,
  lng: -0.1744,
  rating: 8.1,
  ratingText: 'Very Good',
  reviews: 512,
  locationRating: 9.2,
  externalRating: null,
  externalReviews: null,
  price: 83.92,
  pricePerNight: 83.92,
  oldPrice: null,
  taxesAndFees: 13.43,
  currency: 'USD',
  rooms: [{
    name: 'Studio with Balcony',
    type: 'Entire studio',
    beds: 1,
    bedOptions: ['1 queen bed'],
    bedrooms: null,
    bathrooms: 1,
    kitchens: 1,
    livingRooms: null,
    size: '409 ft²',
  }],
  mealPlan: null,
  freeCancellation: true,
  freeCancellationUntil: '2026-12-11T00:00:00Z',
  noPrepayment: true,
  availability: 'We have 2 left at this price',
  soldOut: false,
  deals: [],
  thumbnail: null,
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  clearSerpApiBookingCache()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const params = {
  query: 'The Signature Hotel Apartment Accra Ghana',
  city: 'Accra',
  propertyId: 11780306,
  checkIn: '2026-12-12',
  checkOut: '2026-12-13',
  adults: 2,
  children: 0,
  childAges: [],
  rooms: 1,
}

describe('fetchBookingProperty', () => {  it('calls the same-origin route with the live search parameters', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, property }))

    const result = await fetchBookingProperty(params)

    expect(result).toEqual({ status: 'ok', property })
    const called = new URL(fetchMock.mock.calls[0][0] as string, 'https://www.travioghana.com')
    expect(called.pathname).toBe('/api/booking-search')
    expect(called.searchParams.get('q')).toBe(params.query)
    expect(called.searchParams.get('city')).toBe('Accra')
    expect(called.searchParams.get('propertyId')).toBe('11780306')
    expect(called.searchParams.get('checkIn')).toBe('2026-12-12')
    expect(called.searchParams.get('rooms')).toBe('1')
  })

  it('sends child ages when children are selected', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, property }))

    await fetchBookingProperty({ ...params, children: 2, childAges: [5, 9], rooms: 2 })

    const called = new URL(fetchMock.mock.calls[0][0] as string, 'https://www.travioghana.com')
    expect(called.searchParams.get('children')).toBe('2')
    expect(called.searchParams.get('childAges')).toBe('5,9')
  })

  it('caches a successful property by query', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, property }))

    await fetchBookingProperty(params)
    const second = await fetchBookingProperty(params)

    expect(second.status).toBe('ok')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('maps route failures to friendly statuses', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: false, reason: 'not_found' }))
    expect((await fetchBookingProperty(params)).status).toBe('not_found')

    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: false, reason: 'quota' }))
    expect((await fetchBookingProperty(params)).status).toBe('quota')

    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: false, reason: 'not_configured' }))
    expect((await fetchBookingProperty(params)).status).toBe('not_configured')
  })

  it('maps HTTP and network failures to unavailable', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
    expect((await fetchBookingProperty(params)).status).toBe('unavailable')

    fetchMock.mockRejectedValueOnce(new Error('offline'))
    expect((await fetchBookingProperty(params)).status).toBe('unavailable')
  })

  it('rejects malformed properties instead of rendering them', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, property: { name: 'Only a name' } }))
    expect((await fetchBookingProperty(params)).status).toBe('unavailable')
  })

  it('does not call the route for a short query', async () => {
    expect((await fetchBookingProperty({ ...params, query: 'ab' })).status).toBe('empty')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('fetchBookingProperties', () => {
  it('requests the list route and returns normalized properties', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, properties: [property] }))

    const result = await fetchBookingProperties(params)

    expect(result.status).toBe('ok')
    expect(result.properties).toHaveLength(1)
    const called = new URL(fetchMock.mock.calls[0][0] as string, 'https://www.travioghana.com')
    expect(called.pathname).toBe('/api/booking-search')
    expect(called.searchParams.get('list')).toBe('1')
    expect(called.searchParams.get('q')).toBe(params.query)
    expect(called.searchParams.get('city')).toBe('Accra')
  })

  it('caches an empty and a populated list separately from the detail cache', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, properties: [property] }))

    await fetchBookingProperties(params)
    const second = await fetchBookingProperties(params)

    expect(second.status).toBe('ok')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('maps list failures and malformed payloads', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: false, reason: 'quota' }))
    expect((await fetchBookingProperties(params)).status).toBe('quota')

    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, properties: [{ name: 'bad' }] }))
    expect((await fetchBookingProperties(params)).status).toBe('unavailable')
  })

  it('returns empty for a short query without calling the route', async () => {
    expect((await fetchBookingProperties({ ...params, query: 'ab' })).status).toBe('empty')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
