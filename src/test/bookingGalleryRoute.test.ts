import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearBookingGalleryCache,
  handleBookingGallery,
  searchBookingGallery,
} from '../../middleware'

const fetchMock = vi.fn()
const PROPERTY_NAME = 'Kempinski Hotel Gold Coast City'
const CITY = 'Accra'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function galleryResponse() {
  return {
    search_metadata: { status: 'Success' },
    images_results: [
      {
        link: 'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
        source: 'www.booking.com',
        original: 'https://cf.bstatic.com/xdata/images/hotel/max300/111.jpg?k=one-small',
      },
      {
        link: 'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
        source: 'www.booking.com',
        original: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/111.jpg?k=one',
      },
      {
        link: 'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
        source: 'www.booking.com',
        original: 'https://cf.bstatic.com/xdata/images/hotel/max500/222.jpg?k=two',
      },
      {
        link: 'https://www.expedia.com/hotel',
        source: 'Expedia',
        original: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/333.jpg?k=wrong-source',
      },
      {
        link: 'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
        source: 'www.booking.com',
        original: 'https://images.example.com/not-booking.jpg',
      },
    ],
  }
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  clearBookingGalleryCache()
  process.env.VITE_SERP_API_KEY = 'test-serp-key'
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearBookingGalleryCache()
  delete process.env.VITE_SERP_API_KEY
  delete process.env.SERPAPI_API_KEY
})

describe('searchBookingGallery', () => {
  it('searches Booking.com images and keeps the best Booking CDN URLs', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(galleryResponse()))

    const result = await searchBookingGallery(PROPERTY_NAME, CITY, 'test-serp-key')

    const called = new URL(fetchMock.mock.calls[0][0] as string)
    expect(`${called.origin}${called.pathname}`).toBe('https://serpapi.com/search.json')
    expect(called.searchParams.get('engine')).toBe('google_images')
    expect(called.searchParams.get('q')).toContain('site:booking.com')
    expect(called.searchParams.get('q')).toContain(`"${PROPERTY_NAME}"`)
    expect(called.searchParams.get('q')).toContain(CITY)
    expect(called.searchParams.get('hl')).toBe('en')
    expect(called.searchParams.get('gl')).toBe('gh')
    expect(called.searchParams.get('api_key')).toBe('test-serp-key')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.propertyName).toBe(PROPERTY_NAME)
    expect(result.data.images).toEqual([
      'https://cf.bstatic.com/xdata/images/hotel/max1024x768/111.jpg?k=one',
      'https://cf.bstatic.com/xdata/images/hotel/max500/222.jpg?k=two',
    ])
    expect(result.data.thumbnail).toBe(result.data.images[0])
  })

  it('caches successful lookups per property and city', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(galleryResponse()))

    await searchBookingGallery(PROPERTY_NAME, CITY, 'test-serp-key')
    await searchBookingGallery(PROPERTY_NAME, CITY, 'test-serp-key')

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('caps a large Booking.com result set at 40 images', async () => {
    const images = Array.from({ length: 45 }, (_, index) => ({
      link: 'https://www.booking.com/hotel/gh/large-gallery.html',
      source: 'www.booking.com',
      original: `https://cf.bstatic.com/xdata/images/hotel/max500/${index + 1}.jpg?k=large-${index}`,
    }))
    fetchMock.mockResolvedValueOnce(jsonResponse({
      search_metadata: { status: 'Success' },
      images_results: images,
    }))

    const result = await searchBookingGallery('Large Gallery Hotel', 'Accra', 'test-serp-key')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.images).toHaveLength(40)
  })

  it('reports not_configured without a key and never calls the API', async () => {
    const result = await searchBookingGallery(PROPERTY_NAME, CITY, '')

    expect(result).toEqual({ ok: false, reason: 'not_configured' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('maps quota and config failures to friendly reasons', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'quota' }, 429))
    await expect(searchBookingGallery(PROPERTY_NAME, CITY, 'key')).resolves.toEqual({
      ok: false,
      reason: 'quota',
    })

    clearBookingGalleryCache()
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'auth' }, 401))
    await expect(searchBookingGallery(PROPERTY_NAME, CITY, 'key')).resolves.toEqual({
      ok: false,
      reason: 'not_configured',
    })
  })
})

describe('handleBookingGallery', () => {
  it('rejects missing names or cities', async () => {
    const missing = await handleBookingGallery(
      new Request('http://localhost/api/booking-gallery'),
      'key',
    )
    expect(missing.status).toBe(400)

    const noCity = await handleBookingGallery(
      new Request('http://localhost/api/booking-gallery?name=Kempinski'),
      'key',
    )
    expect(noCity.status).toBe(400)
  })

  it('returns 503 when SerpApi is not configured', async () => {
    const response = await handleBookingGallery(
      new Request(
        `http://localhost/api/booking-gallery?name=${encodeURIComponent(PROPERTY_NAME)}&city=${CITY}`,
      ),
      '',
    )

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'not_configured',
    })
  })

  it('returns the normalised gallery for a valid request', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(galleryResponse()))

    const response = await handleBookingGallery(
      new Request(
        `http://localhost/api/booking-gallery?name=${encodeURIComponent(PROPERTY_NAME)}&city=${CITY}`,
      ),
      'test-serp-key',
    )
    const body = await response.json() as { ok: boolean; data: { images: unknown[] } }

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=3600')
    expect(body.ok).toBe(true)
    expect(body.data.images).toHaveLength(2)
  })
})
