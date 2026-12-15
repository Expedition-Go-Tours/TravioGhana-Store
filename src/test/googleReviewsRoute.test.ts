import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearGoogleReviewsCache,
  handleGoogleReviews,
  searchGoogleReviews,
} from '../../middleware'

const fetchMock = vi.fn()
const TOKEN = 'ChgIl__FyJP_vIxqGgwvZy8xcTZqNDJ3a2oQAQ'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function reviewsResponse() {
  return {
    search_metadata: { status: 'Success' },
    reviews: [
      {
        user: { name: 'Ama' },
        rating: 5,
        best_rating: 5,
        date: 'a week ago',
        snippet: 'Wonderful staff and a beautiful pool.',
      },
      {
        user: { name: 'Kofi' },
        rating: 4,
        best_rating: 5,
        date: '2 months ago',
        snippet: 'Great location and a very comfortable room.',
      },
      {
        user: { name: 'Esi' },
        rating: 3,
        best_rating: 5,
        date: '3 months ago',
        snippet: 'This three-star review should be filtered out.',
      },
      {
        user: { name: 'No text' },
        rating: 5,
        best_rating: 5,
        date: '4 months ago',
        snippet: '',
      },
      {
        user: { name: 'Kwame' },
        rating: 5,
        best_rating: 5,
        date: '5 months ago',
        snippet: 'Excellent breakfast and very helpful front desk.',
      },
    ],
  }
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  clearGoogleReviewsCache()
  process.env.VITE_SERP_API_KEY = 'test-serp-key'
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearGoogleReviewsCache()
  delete process.env.VITE_SERP_API_KEY
  delete process.env.SERPAPI_API_KEY
})

describe('searchGoogleReviews', () => {
  it('requests the most helpful Google Hotels reviews and keeps 5-star reviews with text', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(reviewsResponse()))

    const result = await searchGoogleReviews(TOKEN, 'test-serp-key')

    const called = new URL(fetchMock.mock.calls[0][0] as string)
    expect(`${called.origin}${called.pathname}`).toBe('https://serpapi.com/search.json')
    expect(called.searchParams.get('engine')).toBe('google_hotels_reviews')
    expect(called.searchParams.get('property_token')).toBe(TOKEN)
    expect(called.searchParams.get('hl')).toBe('en')
    expect(called.searchParams.get('sort_by')).toBe('1')
    expect(called.searchParams.get('api_key')).toBe('test-serp-key')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.reviews).toHaveLength(2)
    expect(result.data.reviews[0]).toMatchObject({
      quote: 'Wonderful staff and a beautiful pool.',
      score: 5,
      author: 'Ama',
      date: 'a week ago',
    })
  })

  it('caches successful lookups per property token', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(reviewsResponse()))

    await searchGoogleReviews(TOKEN, 'test-serp-key')
    await searchGoogleReviews(TOKEN, 'test-serp-key')

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('reports not_configured without a key and never calls the API', async () => {
    const result = await searchGoogleReviews(TOKEN, '')

    expect(result).toEqual({ ok: false, reason: 'not_configured' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('maps quota and config failures to friendly reasons', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'quota' }, 429))
    await expect(searchGoogleReviews(TOKEN, 'key')).resolves.toEqual({
      ok: false,
      reason: 'quota',
    })

    clearGoogleReviewsCache()
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'auth' }, 401))
    await expect(searchGoogleReviews(TOKEN, 'key')).resolves.toEqual({
      ok: false,
      reason: 'not_configured',
    })
  })
})

describe('handleGoogleReviews', () => {
  it('rejects missing or invalid property tokens', async () => {
    const missing = await handleGoogleReviews(
      new Request('http://localhost/api/google-reviews'),
      'key',
    )
    expect(missing.status).toBe(400)
  })

  it('returns 503 when SerpApi is not configured', async () => {
    const response = await handleGoogleReviews(
      new Request(`http://localhost/api/google-reviews?propertyToken=${TOKEN}`),
      '',
    )

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'not_configured',
    })
  })

  it('returns normalised reviews for a valid request', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(reviewsResponse()))

    const response = await handleGoogleReviews(
      new Request(`http://localhost/api/google-reviews?propertyToken=${TOKEN}`),
      'test-serp-key',
    )
    const body = await response.json() as { ok: boolean; data: { reviews: unknown[] } }

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=600')
    expect(body.ok).toBe(true)
    expect(body.data.reviews).toHaveLength(2)
  })
})
