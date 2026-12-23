import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import StayDetailPage from './StayDetailPage'

const stayState = vi.hoisted(() => ({
  current: { stay: undefined as unknown, loading: true },
}))

vi.mock('../hooks/useStays', () => ({
  useStay: () => stayState.current,
  useStaysVersion: () => 0,
}))
vi.mock('../lib/serpApiBooking', () => ({
  fetchBookingProperty: vi.fn(),
}))
vi.mock('../components/SEO', () => ({
  SITE_URL: 'https://www.travioghana.com',
  default: () => null,
  buildBreadcrumbSchema: () => ({ '@type': 'BreadcrumbList' }),
}))
vi.mock('../components/Footer', () => ({ default: () => <footer>FOOTER</footer> }))
vi.mock('../contexts/CurrencyContext', () => ({
  useCurrency: () => ({ currency: { code: 'USD', symbol: '$' } }),
}))
vi.mock('./tour-detail/TourImageGallery', () => ({
  default: () => <div data-testid="mobile-gallery" />,
}))
vi.mock('./stay-detail/StayLocationMap', () => ({
  default: () => <div data-testid="stay-map" />,
}))

beforeEach(() => {
  stayState.current = { stay: undefined, loading: true }
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
  window.scrollTo = vi.fn()
})

describe('StayDetailPage skeleton', () => {
  it('renders the property skeleton while the stay is loading', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/stays/loading-property']}>
          <Routes>
            <Route path="/stays/:slug" element={<StayDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('status', { name: 'Loading property' })).toBeInTheDocument()
    expect(document.querySelector('.stay-detail-skeleton')).not.toBeNull()
    expect(screen.queryByText('Stay not found')).not.toBeInTheDocument()
  })

  it('keeps the skeleton visible for at least 500ms when data is already cached', async () => {
    vi.useFakeTimers()
    stayState.current = { stay: undefined, loading: false }

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/stays/loading-property']}>
          <Routes>
            <Route path="/stays/:slug" element={<StayDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('status', { name: 'Loading property' })).toBeInTheDocument()

    await act(async () => {
      vi.advanceTimersByTime(499)
    })
    expect(screen.getByRole('status', { name: 'Loading property' })).toBeInTheDocument()

    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByRole('status', { name: 'Loading property' })).not.toBeInTheDocument()

    vi.useRealTimers()
  })
})
