import { describe, expect, it, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useNearbyTours } from './useExpeditionTours'

const fetchMock = vi.hoisted(() => vi.fn())

vi.mock('../lib/api', () => ({
  fetchWithAuth: (...args: unknown[]) => fetchMock(...args),
}))

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({
      data: {
        tours: [
          {
            id: 'tour-1',
            title: 'Accra Walk',
            slug: 'accra-walk',
            city: 'Accra',
            country: 'Ghana',
            averageRating: 4.8,
            reviewCount: 10,
            schedulesAndPricing: {},
            bookingAndTickets: {},
            categorization: {},
            productContent: {},
            photos: [],
            coverPhoto: null,
          },
        ],
      },
    }),
  })
})

const tourPayload = {
  data: {
    tours: [
      {
        id: 'tour-1',
        title: 'Accra Walk',
        slug: 'accra-walk',
        city: 'Accra',
        country: 'Ghana',
        averageRating: 4.8,
        reviewCount: 10,
        schedulesAndPricing: {},
        bookingAndTickets: {},
        categorization: {},
        productContent: {},
        photos: [],
        coverPhoto: null,
      },
    ],
  },
}

describe('useNearbyTours', () => {
  it('queries the exact position with a radius first when coordinates are exact', async () => {
    const { result } = renderHook(
      () => useNearbyTours({ lat: 5.6037, lng: -0.187, exact: true, city: 'Accra' }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data).toHaveLength(1))

    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain('/tours?')
    expect(url).toContain('lat=5.6037')
    expect(url).toContain('lng=-0.187')
    expect(url).toContain('radius=50')
    expect(url).toContain('sortBy=nearest')
    expect(url).not.toContain('near=')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('falls back to proximity-only coordinates when the exact radius is empty', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { tours: [] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => tourPayload })

    const { result } = renderHook(
      () => useNearbyTours({ lat: 6.6885, lng: -1.6244, exact: true, city: 'Kumasi' }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data).toHaveLength(1))

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const first = String(fetchMock.mock.calls[0][0])
    const second = String(fetchMock.mock.calls[1][0])
    expect(first).toContain('radius=50')
    expect(second).toContain('nearLat=6.6885')
    expect(second).toContain('nearLng=-1.6244')
    expect(second).not.toContain('radius=')
    expect(second).not.toContain('near=')
  })

  it('uses proximity-only coordinates for an approximate fix', async () => {
    const { result } = renderHook(
      () => useNearbyTours({ lat: 5.6037, lng: -0.187, exact: false, city: 'Accra' }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data).toHaveLength(1))

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain('nearLat=5.6037')
    expect(url).toContain('nearLng=-0.187')
    expect(url).not.toContain('radius=')
    expect(url).not.toContain('near=')
  })

  it('falls back to the city centroid without inventing an exact position', async () => {
    const { result } = renderHook(() => useNearbyTours({ lat: null, lng: null, city: 'Kumasi' }), { wrapper })

    await waitFor(() => expect(result.current.data).toHaveLength(1))

    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain('near=Kumasi')
    expect(url).toContain('sortBy=nearest')
    expect(url).not.toContain('lat=')
  })
})
