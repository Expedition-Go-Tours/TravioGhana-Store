import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  handleBookingSearch,
  parseBookingSearchParams,
  searchBookingProperties,
  searchBookingProperty,
  SERPAPI_SEARCH_ENDPOINT,
  type BookingSearchParams,
} from '../../middleware'

const fetchMock = vi.fn()

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const params: BookingSearchParams = {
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

function property(overrides: Record<string, unknown> = {}) {
  return {
    property_id: 11780306,
    name: 'The Signature Hotel Apartment Accra Ghana',
    type: 'Condo hotel',
    hotel_class: 4,
    preferred_partner: true,
    link: 'https://www.booking.com/hotel/gh/the-signature-apartment-accra-ghana.html',
    location: 'Accra',
    address: '10 Boundary Road',
    distance: '2 miles from downtown',
    public_transport: 'Bus stop nearby',
    gps_coordinates: { latitude: 5.6263, longitude: -0.1744 },
    rating: 8.1,
    rating_text: 'Very Good',
    reviews: 512,
    location_rating: 9.2,
    price: '$83.92',
    extracted_price: 83.92,
    currency: 'USD',
    price_per_night: '$83.92',
    extracted_price_per_night: 83.92,
    taxes_and_fees: '$13.43',
    extracted_taxes_and_fees: 13.43,
    rooms: [{
      name: 'Studio with Balcony',
      type: 'Entire studio',
      beds: 1,
      bed_options: [{ queen_bed: 1 }],
      bathrooms: 1,
      kitchens: 1,
      size: '409 ft²',
    }],
    free_cancellation: true,
    free_cancellation_until: '2026-12-11T00:00:00Z',
    no_prepayment: true,
    availability: 'We have 2 left at this price',
    deals: ['Limited-time deal'],
    thumbnail: 'https://example.com/photo.jpg',
    ...overrides,
  }
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  process.env.VITE_SERP_API_KEY = 'test-key'
  delete process.env.SERPAPI_API_KEY
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.VITE_SERP_API_KEY
  delete process.env.SERPAPI_API_KEY
})

describe('searchBookingProperty', () => {
  it('searches by city first and builds the Booking.com request', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ properties: [property()] }))

    const result = await searchBookingProperty(params, 'test-key')

    expect(result.ok).toBe(true)
    const url = new URL(fetchMock.mock.calls[0][0] as string)
    expect(`${url.origin}${url.pathname}`).toBe(SERPAPI_SEARCH_ENDPOINT)
    expect(url.searchParams.get('engine')).toBe('booking')
    expect(url.searchParams.get('q')).toBe('Accra')
    expect(url.searchParams.get('check_in_date')).toBe('2026-12-12')
    expect(url.searchParams.get('check_out_date')).toBe('2026-12-13')
    expect(url.searchParams.get('adults')).toBe('2')
    expect(url.searchParams.get('children')).toBe('0')
    expect(url.searchParams.get('rooms')).toBe('1')
    expect(url.searchParams.get('currency')).toBe('USD')
    expect(url.searchParams.get('hl')).toBe('en-us')
    expect(url.searchParams.get('limit')).toBe('100')
    expect(url.searchParams.get('api_key')).toBe('test-key')
    expect(url.searchParams.get('children_ages')).toBeNull()
  })

  it('normalizes the live property, room and policy fields', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ properties: [property()] }))

    const result = await searchBookingProperty(params, 'test-key')

    expect(result).toMatchObject({
      ok: true,
      property: {
        propertyId: 11780306,
        name: 'The Signature Hotel Apartment Accra Ghana',
        type: 'Condo hotel',
        hotelClass: 4,
        preferredPartner: true,
        rating: 8.1,
        ratingText: 'Very Good',
        reviews: 512,
        price: 83.92,
        pricePerNight: 83.92,
        taxesAndFees: 13.43,
        freeCancellation: true,
        noPrepayment: true,
        soldOut: false,
        rooms: [{
          name: 'Studio with Balcony',
          type: 'Entire studio',
          bedOptions: ['1 queen bed'],
          size: '409 ft²',
        }],
        deals: ['Limited-time deal'],
      },
    })
  })

  it('sends child ages when children are present', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ properties: [property()] }))
    const withChildren = { ...params, children: 2, childAges: [5, 9], rooms: 2 }

    await searchBookingProperty(withChildren, 'test-key')

    const url = new URL(fetchMock.mock.calls[0][0] as string)
    expect(url.searchParams.get('children')).toBe('2')
    expect(url.searchParams.get('children_ages')).toBe('5,9')
    expect(url.searchParams.get('rooms')).toBe('2')
  })

  it('falls back to the exact-name search when the city result has no live price', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        properties: [property({ sold_out: true, extracted_price: undefined, extracted_price_per_night: undefined })],
      }))
      .mockResolvedValueOnce(jsonResponse({ properties: [property()] }))

    const result = await searchBookingProperty(params, 'test-key')

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.property.pricePerNight).toBe(83.92)
    const secondUrl = new URL(fetchMock.mock.calls[1][0] as string)
    expect(secondUrl.searchParams.get('q')).toBe(params.query)
    expect(secondUrl.searchParams.get('limit')).toBe('25')
  })

  it('matches by property id even when the search query is a city', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({
      properties: [
        property({ property_id: 999, name: 'Another Hotel', price_per_night: '$10', extracted_price_per_night: 10 }),
        property(),
      ],
    }))

    const result = await searchBookingProperty(params, 'test-key')

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.property.propertyId).toBe(11780306)
  })

  it('returns not_found when no property matches', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ properties: [] }))
      .mockResolvedValueOnce(jsonResponse({ properties: [] }))

    expect(await searchBookingProperty(params, 'test-key')).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })

  it('rejects fuzzy names that are not a safe full-name extension', async () => {
    const fuzzy = property({
      property_id: 12784844,
      name: "Cape Coast Travellers' Inn",
      location: 'Cape Coast',
      address: 'Third Ridge Cape Coast',
      link: 'https://www.booking.com/hotel/gh/cape-coast-travellers-inn.html',
    })
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ properties: [fuzzy] }))
      .mockResolvedValueOnce(jsonResponse({ properties: [fuzzy] }))

    const result = await searchBookingProperty({
      ...params,
      query: 'Cape Coast Heritage Inn',
      city: 'Cape Coast',
      propertyId: null,
    }, 'test-key')

    expect(result).toEqual({ ok: false, reason: 'not_found' })
  })

  it('maps upstream failures safely', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Invalid API key' }, 401))
    expect(await searchBookingProperty(params, 'test-key')).toEqual({
      ok: false,
      reason: 'not_configured',
    })

    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'quota' }, 429))
    expect(await searchBookingProperty(params, 'test-key')).toEqual({
      ok: false,
      reason: 'quota',
    })
  })

  it('falls back to the platform API when the booking key is missing', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 503))
    expect(await searchBookingProperty(params, '')).toEqual({
      ok: false,
      reason: 'not_configured',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('parseBookingSearchParams', () => {
  function url(overrides: Record<string, string> = {}) {
    const search = new URLSearchParams({
      q: 'The Signature Hotel Apartment Accra Ghana',
      city: 'Accra',
      propertyId: '11780306',
      checkIn: '2026-12-12',
      checkOut: '2026-12-13',
      adults: '2',
      children: '0',
      rooms: '1',
      ...overrides,
    })
    return new URL(`https://www.travioghana.com/api/booking-search?${search.toString()}`)
  }

  it('accepts a valid request', () => {
    expect(parseBookingSearchParams(url())).toMatchObject({
      ok: true,
      params: {
        query: 'The Signature Hotel Apartment Accra Ghana',
        city: 'Accra',
        propertyId: 11780306,
        adults: 2,
        rooms: 1,
      },
    })
  })

  it('rejects invalid dates, guest mixes and child ages', () => {
    expect(parseBookingSearchParams(url({ checkOut: '2026-12-12' })).ok).toBe(false)
    expect(parseBookingSearchParams(url({ rooms: '3' })).ok).toBe(false)
    expect(parseBookingSearchParams(url({ children: '1' })).ok).toBe(false)
    expect(parseBookingSearchParams(url({ children: '1', childAges: '18' })).ok).toBe(false)
    expect(parseBookingSearchParams(url({ adults: '0' })).ok).toBe(false)
  })
})

describe('searchBookingProperties', () => {
  it('returns multiple Ghana properties, deduplicated and ordered', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({
      properties: [
        property(),
        property({
          property_id: 11780306,
          name: 'Duplicate Signature',
        }),
        property({
          property_id: 999,
          name: 'Nairobi Hotel',
          link: 'https://www.booking.com/hotel/ke/nairobi.html',
          location: 'Nairobi',
          address: 'Kenya',
          gps_coordinates: { latitude: -1.29, longitude: 36.82 },
        }),
        property({
          property_id: 777,
          name: 'Cape Coast Beach Resort',
          location: 'Cape Coast',
          address: 'Cape Coast, Ghana',
          link: 'https://www.booking.com/hotel/gh/cape-coast-beach.html',
        }),
      ],
    }))

    const result = await searchBookingProperties(params, 'test-key')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.properties.map((entry) => entry.propertyId)).toEqual([11780306, 777])
    const called = new URL(fetchMock.mock.calls[0][0] as string)
    expect(called.searchParams.get('q')).toBe('Accra, Ghana')
    expect(called.searchParams.get('limit')).toBe('100')
  })

  it('reports upstream failures without pretending the list is empty', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 429 }))
    const result = await searchBookingProperties(params, 'test-key')
    expect(result).toEqual({ ok: false, reason: 'quota' })
  })

  it('falls back to the platform API when the Vercel runtime has no key', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({
      status: 'success',
      data: { properties: [property()] },
    }))

    const result = await searchBookingProperties(params, '')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.properties[0].name).toBe('The Signature Hotel Apartment Accra Ghana')
    const called = new URL(fetchMock.mock.calls[0][0] as string)
    expect(called.pathname).toBe('/api/travioghana/booking-search')
    expect(called.searchParams.get('q')).toBe(params.query)
    expect(called.searchParams.get('checkIn')).toBe('2026-12-12')
  })
})

describe('GET /api/booking-search', () => {
  it('returns normalized JSON from the route', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ properties: [property()] }))
    const request = new Request(
      'https://www.travioghana.com/api/booking-search?q=The+Signature+Hotel+Apartment+Accra+Ghana&city=Accra&propertyId=11780306&checkIn=2026-12-12&checkOut=2026-12-13&adults=2&children=0&rooms=1',
    )

    const response = await handleBookingSearch(request)
    const body = await response.json() as { ok: boolean; property?: { name: string } }

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.property?.name).toBe('The Signature Hotel Apartment Accra Ghana')
    expect(response.headers.get('cache-control')).toContain('s-maxage=3600')
  })

  it('returns the live list when list=1', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ properties: [property()] }))
    const request = new Request(
      'https://www.travioghana.com/api/booking-search?list=1&q=Accra&city=Accra&checkIn=2026-12-12&checkOut=2026-12-13&adults=2&children=0&rooms=1',
    )

    const response = await handleBookingSearch(request)
    const body = await response.json() as { ok: boolean; properties?: Array<{ name: string }> }

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.properties?.[0]?.name).toBe('The Signature Hotel Apartment Accra Ghana')
    expect(response.headers.get('cache-control')).toContain('s-maxage=3600')
  })

  it('rejects non-GET and invalid requests without calling SerpApi', async () => {
    const post = await handleBookingSearch(new Request(
      'https://www.travioghana.com/api/booking-search',
      { method: 'POST' },
    ))
    expect(post.status).toBe(405)

    const invalid = await handleBookingSearch(new Request(
      'https://www.travioghana.com/api/booking-search?q=ab',
    ))
    expect(invalid.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
