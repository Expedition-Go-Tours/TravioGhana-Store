import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '../lib/api'
import {
  buildRestaurantVenueHistoryPath,
  buildRestaurantVenuePath,
  useRestaurantVenuePage,
} from './useRestaurantVenues'

vi.mock('../lib/api', () => ({ apiFetch: vi.fn() }))

const mockFetch = vi.mocked(apiFetch)

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

function paramsOf(path: string): URLSearchParams {
  return new URLSearchParams(path.slice(path.indexOf('?') + 1))
}

describe('buildRestaurantVenuePath', () => {
  it('defaults to Ghana, rating order and a 12-item page', () => {
    const path = buildRestaurantVenuePath({})
    const params = paramsOf(path)

    expect(path.startsWith('/v1/restaurant-venues?')).toBe(true)
    expect(params.get('brand')).toBe('ghana')
    expect(params.get('sort')).toBe('rating')
    expect(params.get('limit')).toBe('12')
    expect(params.has('cursor')).toBe(false)
  })

  it('sends only filters the backend accepts', () => {
    const params = paramsOf(
      buildRestaurantVenuePath({
        q: 'rapids',
        city: 'Accra',
        cuisine: 'Ghanaian',
        priceBand: 2,
        minRating: 4.5,
        featured: true,
        sort: 'newest',
      }, 'next-page'),
    )

    expect(Object.fromEntries(params.entries())).toEqual({
      brand: 'ghana',
      limit: '12',
      sort: 'newest',
      q: 'rapids',
      city: 'Accra',
      cuisine: 'Ghanaian',
      priceBand: '2',
      minRating: '4.5',
      featured: 'true',
      cursor: 'next-page',
    })
  })

  it('sends the demand and offer homepage filters', () => {
    const params = paramsOf(
      buildRestaurantVenuePath({ highDemand: true, hasOffer: true, sort: 'demand' }),
    )

    expect(params.get('highDemand')).toBe('true')
    expect(params.get('hasOffer')).toBe('true')
    expect(params.get('sort')).toBe('demand')
  })

  it('allows a small lookup to override the page size', () => {
    const params = paramsOf(buildRestaurantVenuePath({ cuisine: 'ghanaian', limit: 1 }))

    expect(params.get('limit')).toBe('1')
    expect(params.get('cuisine')).toBe('ghanaian')
  })

  it('sends a numbered page without a cursor', () => {
    const params = paramsOf(buildRestaurantVenuePath({ page: 3, sort: 'reviews' }))

    expect(params.get('page')).toBe('3')
    expect(params.has('cursor')).toBe(false)
  })

  it('omits empty filter values instead of sending blank query keys', () => {
    const params = paramsOf(
      buildRestaurantVenuePath({ q: '', city: '', priceBand: undefined, featured: false }),
    )

    expect(params.has('q')).toBe(false)
    expect(params.has('city')).toBe(false)
    expect(params.has('priceBand')).toBe(false)
    expect(params.has('featured')).toBe(false)
  })
})

describe('buildRestaurantVenueHistoryPath', () => {
  it('searches the place index instead of requiring an exact city match', () => {
    const params = paramsOf(buildRestaurantVenueHistoryPath('Greater Accra'))

    expect(params.get('q')).toBe('Greater Accra')
    expect(params.has('city')).toBe(false)
    expect(params.get('limit')).toBe('12')
  })
})

describe('useRestaurantVenuePage', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('requests numbered page 1 on a first visit so the API returns a total', async () => {
    mockFetch.mockResolvedValueOnce({
      venues: [],
      pagination: {
        limit: 12,
        hasMore: true,
        nextCursor: null,
        total: 525,
        page: 1,
        totalPages: 44,
      },
    })

    const { result } = renderHook(() => useRestaurantVenuePage({ city: 'Accra' }), { wrapper })

    await waitFor(() => expect(result.current.data?.pagination.total).toBe(525))

    expect(mockFetch).toHaveBeenCalledWith(
      '/v1/restaurant-venues?brand=ghana&limit=12&sort=rating&city=Accra&page=1',
    )
  })

  it('keeps the page the visitor is on', async () => {
    mockFetch.mockResolvedValueOnce({
      venues: [],
      pagination: {
        limit: 12,
        hasMore: true,
        nextCursor: null,
        total: 525,
        page: 3,
        totalPages: 44,
      },
    })

    const { result } = renderHook(
      () => useRestaurantVenuePage({ city: 'Accra', page: 3 }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data?.pagination.page).toBe(3))

    expect(mockFetch).toHaveBeenCalledWith(
      '/v1/restaurant-venues?brand=ghana&limit=12&sort=rating&city=Accra&page=3',
    )
  })
})
