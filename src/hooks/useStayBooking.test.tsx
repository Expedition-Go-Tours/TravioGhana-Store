import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { STAYS } from '../data/stays'
import { useStayBooking, type StayBookingQuery } from './useStayBooking'

const fetchBookingMock = vi.hoisted(() => vi.fn())

vi.mock('../lib/serpApiBooking', () => ({
  fetchBookingProperty: fetchBookingMock,
}))

const liveStay = {
  ...STAYS[0],
  source: 'live-api' as const,
}

const query: StayBookingQuery = {
  checkIn: '2026-12-10',
  checkOut: '2026-12-12',
  adults: 2,
  children: 0,
  childAges: [],
  rooms: 1,
}

beforeEach(() => {
  fetchBookingMock.mockReset()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('useStayBooking', () => {
  it('never queries Booking.com for live TravioGhana inventory', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const { result } = renderHook(() => useStayBooking(liveStay, query), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    })

    await waitFor(() => expect(result.current.view).not.toBeNull())

    expect(fetchBookingMock).not.toHaveBeenCalled()
    expect(result.current.view?.booking).toBeNull()
    expect(result.current.view?.bookingUrl).toBeNull()
    expect(result.current.view?.rate.source).toBe('indicative')
    expect(result.current.view?.rate.sourceLabel).toBe('Travio Ghana rate')
    expect(result.current.view?.rating.source).toBe('Travio Ghana')
    expect(result.current.view?.location.source).toBe('Travio Ghana')
    expect(result.current.status).toBe('fallback')
  })
})
