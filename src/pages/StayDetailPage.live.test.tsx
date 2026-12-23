import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import StayDetailPage from './StayDetailPage'

const fetchBookingMock = vi.hoisted(() => vi.fn())

vi.mock('../lib/serpApiBooking', () => ({
  fetchBookingProperty: fetchBookingMock,
  clearSerpApiBookingCache: vi.fn(),
}))
vi.mock('../hooks/useStays', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useStays')>()
  const live = {
    ...actual.STAYS[0],
    id: 'live-property',
    slug: 'live-property',
    source: 'live-api' as const,
    booking: undefined,
    rating: 0,
    reviewCount: 0,
  }
  return { ...actual, useStay: () => ({ stay: live, loading: false }) }
})
vi.mock('../components/SEO', () => ({
  SITE_URL: 'https://www.travioghana.com',
  default: () => null,
  buildBreadcrumbSchema: () => ({ '@type': 'BreadcrumbList' }),
}))
vi.mock('../components/Footer', () => ({ default: () => <footer>FOOTER</footer> }))
vi.mock('../components/FormattedPrice', () => ({
  default: ({ usdPrice }: { usdPrice: number }) => <span>${Math.round(usdPrice)}</span>,
}))
vi.mock('../contexts/CurrencyContext', () => ({
  useCurrency: () => ({ currency: { code: 'USD', symbol: '$' } }),
}))
vi.mock('./tour-detail/TourImageGallery', () => ({
  default: () => <div data-testid="mobile-gallery" />,
}))
vi.mock('./stay-detail/StayLocationMap', () => ({
  default: () => <div data-testid="stay-map" />,
}))

async function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/stays/live-property']}>
        <Routes>
          <Route path="/stays/:slug" element={<StayDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByRole(
    'heading',
    { level: 1, name: 'Kempinski Hotel Gold Coast City' },
    { timeout: 3000 },
  )
  return result
}

function expectNoBookingCom() {
  expect(screen.queryByText(/Booking\.com/)).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Booking\.com/ })).not.toBeInTheDocument()
}

beforeEach(() => {
  fetchBookingMock.mockReset()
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

afterEach(() => {
  vi.clearAllMocks()
})

describe('StayDetailPage live Travio inventory', () => {
  it('never calls Booking.com and shows no Booking.com data', async () => {
    await renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Kempinski Hotel Gold Coast City' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Property highlights' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Availability' })).toBeInTheDocument()
    expect(screen.getAllByText(/Travio Ghana rate/).length).toBeGreaterThan(0)
    expect(fetchBookingMock).not.toHaveBeenCalled()
    expectNoBookingCom()
  })

  it('keeps every detail tab free of Booking.com copy', async () => {
    await renderPage()

    const tabs = screen.getAllByRole('button')
    const keyInfo = tabs.find((button) => button.textContent === 'Key Info')
    const reviews = tabs.find((button) => button.textContent === 'Reviews')
    const supplier = tabs.find((button) => button.textContent === 'Supplier')

    expect(keyInfo).toBeDefined()
    expect(reviews).toBeDefined()
    expect(supplier).toBeDefined()

    if (keyInfo) fireEvent.click(keyInfo)
    expect(await screen.findByRole('heading', { name: 'House rules' })).toBeInTheDocument()
    expectNoBookingCom()

    if (reviews) fireEvent.click(reviews)
    expect(await screen.findByRole('heading', { name: 'Guest reviews' })).toBeInTheDocument()
    expectNoBookingCom()

    if (supplier) fireEvent.click(supplier)
    expect(await screen.findByRole('heading', { name: 'Live data source' })).toBeInTheDocument()
    expect(screen.getByText('Rates and availability from Travio Ghana')).toBeInTheDocument()
    expectNoBookingCom()
  })
})
