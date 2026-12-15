import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { usePlacesDirectory } from './usePlaces'

const fetchMock = vi.hoisted(() => vi.fn())

vi.mock('../lib/api', () => ({
  fetchWithAuth: (...args: unknown[]) => fetchMock(...args),
}))

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

const places = [
  {
    name: 'Tripadvisor High',
    slug: 'tripadvisor-high',
    tripadvisorRating: 4.5,
    tripadvisorReviewCount: 100,
  },
  {
    name: 'Tripadvisor Low',
    slug: 'tripadvisor-low',
    tripadvisorRating: 4.1,
    tripadvisorReviewCount: 100,
  },
  {
    name: 'Travio High',
    slug: 'travio-high',
    reviewAvgRating: 4.6,
    reviewCount: 5,
  },
  {
    name: 'No Reviews',
    slug: 'no-reviews',
    reviewAvgRating: 4.9,
    reviewCount: 0,
  },
]

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string) => {
    const parsed = new URL(url, 'https://example.test')
    const page = Number(parsed.searchParams.get('page') || '1')
    return {
      ok: true,
      json: async () => ({
        data: {
          places: page === 1 ? places.slice(0, 2) : places.slice(2),
          total: places.length,
          page,
          pages: 2,
        },
      }),
    }
  })
})

describe('usePlacesDirectory rating filter', () => {
  it('filters by the rating shown on the card across all result pages', async () => {
    const { result } = renderHook(
      () => usePlacesDirectory({ limit: 1, minRating: 4.5, page: 1 }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data?.rows).toHaveLength(1))

    expect(result.current.data?.total).toBe(2)
    expect(result.current.data?.pages).toBe(2)
    expect(result.current.data?.rows[0].name).toBe('Tripadvisor High')

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const urls = fetchMock.mock.calls.map(([url]) => new URL(String(url), 'https://example.test'))
    for (const url of urls) {
      expect(url.searchParams.get('minRating')).toBeNull()
      expect(url.searchParams.get('sort')).toBe('recommended')
      expect(url.searchParams.get('limit')).toBe('100')
    }
    expect(urls.map((url) => url.searchParams.get('page'))).toEqual(['1', '2'])
  })

  it('keeps the server query path when no rating filter is active', async () => {
    const { result } = renderHook(
      () => usePlacesDirectory({ limit: 24, page: 1 }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data?.rows.length).toBeGreaterThan(0))

    const url = new URL(String(fetchMock.mock.calls[0][0]), 'https://example.test')
    expect(url.searchParams.get('limit')).toBe('24')
    expect(url.searchParams.get('sort')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
