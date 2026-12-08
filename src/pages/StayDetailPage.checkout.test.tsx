import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { STAYS } from '../data/stays'
import type { ApiAvailability } from '../lib/staysApi'
import StayDetailPage from './StayDetailPage'

const getAvailabilityMock = vi.hoisted(() => vi.fn())

vi.mock('../lib/staysApi', () => ({
  getAvailability: getAvailabilityMock,
}))
vi.mock('../hooks/useStays', () => ({
  useStay: () => ({ stay: { ...STAYS[0], id: 'live-stay', slug: 'live-stay', source: 'live-api' }, loading: false }),
}))
vi.mock('../components/BookingTransition', () => ({
  default: ({ onDone, caption }: { onDone: () => void; caption?: string }) => (
    <button type="button" onClick={onDone}>{caption || 'transition'}</button>
  ),
  warmBookingTransition: vi.fn(),
}))
vi.mock('../components/SEO', () => ({
  default: () => null,
  buildBreadcrumbSchema: () => ({ '@type': 'BreadcrumbList' }),
}))
vi.mock('../components/Footer', () => ({ default: () => <footer>FOOTER</footer> }))
vi.mock('../components/FormattedPrice', () => ({
  default: ({ usdPrice }: { usdPrice: number }) => <span>${Math.round(usdPrice)}</span>,
}))
vi.mock('./tour-detail/TourImageGallery', () => ({
  default: () => <div data-testid="mobile-gallery" />,
}))
vi.mock('./stay-detail/StayLocationMap', () => ({
  default: () => <div data-testid="stay-map" />,
}))

const availability: ApiAvailability = {
  propertyId: 'live-stay',
  slug: 'live-stay',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  travellers: { adults: 2, childAges: [], totalGuests: 2 },
  rooms: [{
    id: 'room-1',
    name: 'Standard Room',
    available: true,
    ratePlans: [{
      ratePlanId: 'plan-1',
      ratePlanName: 'Flexible rate',
      available: true,
      amount: 200,
    }],
  }],
  currency: 'USD',
}

beforeEach(() => {
  getAvailabilityMock.mockReset()
  getAvailabilityMock.mockResolvedValue(availability)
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

function renderPage(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/stays/:slug" element={<StayDetailPage />} />
          <Route path="/stays/:slug/book" element={<div>CHECKOUT ROUTE</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StayDetailPage live checkout CTA', () => {
  it('shows Book Reservation after a live availability check', async () => {
    renderPage(
      '/stays/live-stay?checkIn=2026-12-20&checkOut=2026-12-22&guests=1%20room%20%C2%B7%202%20guests',
    )

    const book = await screen.findByRole('button', { name: 'Book Reservation' })
    expect(book).toBeEnabled()
    expect(getAvailabilityMock).toHaveBeenCalled()
  })

  it('does not offer booking until dates and guests are selected', async () => {
    renderPage('/stays/live-stay')

    expect(await screen.findByRole('button', { name: 'Select dates & guests' })).toBeDisabled()
    expect(getAvailabilityMock).not.toHaveBeenCalled()
  })
})
