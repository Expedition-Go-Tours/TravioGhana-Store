import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { STAYS } from '../data/stays'
import type { ApiAvailability } from '../lib/staysApi'
import StayDetailPage from './StayDetailPage'

const getAvailabilityMock = vi.hoisted(() => vi.fn())
const getAvailabilityCalendarMock = vi.hoisted(() => vi.fn())

vi.mock('../lib/staysApi', () => ({
  getAvailability: getAvailabilityMock,
  getAvailabilityCalendar: getAvailabilityCalendarMock,
}))
vi.mock('../hooks/useStays', () => ({
  useStay: () => ({
    stay: {
      ...STAYS[0],
      id: 'live-stay',
      slug: 'live-stay',
      source: 'live-api',
      features: ['Free WiFi', 'Air conditioning'],
      rooms: [{
        id: 'room-1',
        name: 'Standard Room',
        kind: 'Standard',
        adults: 2,
        children: 0,
        beds: '1 King Bed',
        size: 30,
        bathroom: 'Private',
        meal: 'Room only',
        amenities: ['Flat-screen TV'],
        priceUsd: 200,
        ratePlans: [{ id: 'plan-1', name: 'Flexible rate', priceUsd: 200 }],
      }],
    },
    loading: false,
  }),
  useStaysVersion: () => 0,
}))
vi.mock('../components/BookingTransition', () => ({
  default: ({ onDone, caption }: { onDone: () => void; caption?: string }) => (
    <button type="button" onClick={onDone}>{caption || 'transition'}</button>
  ),
  warmBookingTransition: vi.fn(),
}))
vi.mock('@lottiefiles/dotlottie-react', async () => {
  const React = await import('react')
  return {
    setWasmUrl: () => {},
    DotLottieReact: ({ dotLottieRefCallback }: { dotLottieRefCallback?: (player: unknown) => void }) => {
      React.useEffect(() => {
        dotLottieRefCallback?.({
          isLoaded: true,
          addEventListener: () => {},
          removeEventListener: () => {},
        })
      }, [dotLottieRefCallback])
      return null
    },
  }
})
vi.mock('@lottiefiles/dotlottie-web/dotlottie-player.wasm?url', () => ({
  default: '/assets/dotlottie-player.test.wasm',
}))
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
    kind: 'Standard',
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
  getAvailabilityCalendarMock.mockReset()
  getAvailabilityCalendarMock.mockResolvedValue({
    propertyId: 'live-stay',
    slug: 'live-stay',
    from: '2026-12-01',
    to: '2027-01-31',
    currency: 'USD',
    days: [],
  })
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
  if (!('IntersectionObserver' in globalThis)) {
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() { return [] }
    })
  }
})

function CheckoutProbe() {
  const location = useLocation()
  return <div>CHECKOUT ROUTE {location.search}</div>
}

function renderPage(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/stays/:slug" element={<StayDetailPage />} />
          <Route path="/stays/:slug/book" element={<CheckoutProbe />} />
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
    expect(screen.getByRole('heading', { name: 'Availability' })).toBeInTheDocument()
    expect(await screen.findByText(/1 of 1 room type available for 2 nights/)).toBeInTheDocument()
    expect(screen.getAllByText('Standard Room').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Flexible rate').length).toBeGreaterThan(0)
    // The booking widget is the single date/guest control surface.
    expect(screen.getAllByRole('button', { name: 'Select dates' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Rooms & guests' })).toHaveLength(1)
    // Live room features are shown in the available-room card.
    expect(screen.getAllByText('Private bathroom').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Flat-screen TV').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Free WiFi').length).toBeGreaterThan(0)
    expect(screen.getAllByText('30 m²').length).toBeGreaterThan(0)

    const bookingCard = document.querySelector<HTMLElement>('.td-book-card')!
    expect(within(bookingCard).getByText('Selected room')).toBeInTheDocument()
    expect(within(bookingCard).getByText('Standard Room')).toBeInTheDocument()
    expect(bookingCard.querySelector('.td-selected-room span')?.textContent)
      .toMatch(/Flexible rate.*Standard/)
    // Live plan total is $200 for 2 nights → $100/night, not the $248 base rate.
    expect(within(bookingCard).getByText('$100')).toBeInTheDocument()
    expect(within(bookingCard).getByText('$200')).toBeInTheDocument()
    expect(within(bookingCard).queryByText('$248')).not.toBeInTheDocument()
  })

  it('updates the booking widget price when another live room plan is selected', async () => {
    getAvailabilityMock.mockResolvedValue({
      ...availability,
      rooms: [
        availability.rooms[0],
        {
          id: 'room-2',
          name: 'Master Private Room',
          kind: 'Private Room',
          adults: 3,
          children: 0,
          available: true,
          ratePlans: [{
            ratePlanId: 'plan-2',
            ratePlanName: 'Deluxe rate',
            available: true,
            amount: 900,
          }],
        },
      ],
    })
    renderPage(
      '/stays/live-stay?checkIn=2026-12-20&checkOut=2026-12-22&guests=1%20room%20%C2%B7%202%20guests',
    )

    await screen.findByRole('button', { name: 'Book Reservation' })
    const bookingCard = document.querySelector<HTMLElement>('.td-book-card')!
    expect(within(bookingCard).getByText('$100')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Deluxe rate/ }))

    await waitFor(() => {
      expect(within(bookingCard).getByText('$450')).toBeInTheDocument()
      expect(within(bookingCard).getByText('$900')).toBeInTheDocument()
      expect(within(bookingCard).getByText('Master Private Room')).toBeInTheDocument()
      expect(bookingCard.querySelector('.td-selected-room span')?.textContent)
        .toMatch(/Deluxe rate.*Private Room/)
    })

    fireEvent.click(screen.getByRole('button', { name: 'Continue to booking' }))
    const probe = await screen.findByText(/CHECKOUT ROUTE/, {}, { timeout: 6000 })
    expect(probe.textContent).toContain('roomId=room-2')
    expect(probe.textContent).toContain('ratePlanId=plan-2')
    expect(probe.textContent).toContain('room=Master+Private+Room')
  })

  it('books the selected room directly from its availability card', async () => {
    renderPage(
      '/stays/live-stay?checkIn=2026-12-20&checkOut=2026-12-22&guests=1%20room%20%C2%B7%202%20guests',
    )

    await screen.findByRole('button', { name: 'Book Reservation' })
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to booking' }))

    const probe = await screen.findByText(/CHECKOUT ROUTE/, {}, { timeout: 6000 })
    expect(probe.textContent).toContain('checkIn=2026-12-20')
    expect(probe.textContent).toContain('checkOut=2026-12-22')
    expect(probe.textContent).toContain('adults=2')
    expect(probe.textContent).toContain('children=0')
    expect(probe.textContent).toContain('rooms=1')
    expect(probe.textContent).toContain('roomId=room-1')
    expect(probe.textContent).toContain('room=Standard+Room')
    expect(probe.textContent).toContain('ratePlanId=plan-1')
  })

  it('fetches live calendar availability when the date picker opens', async () => {
    renderPage(
      '/stays/live-stay?checkIn=2026-12-20&checkOut=2026-12-22&guests=1%20room%20%C2%B7%202%20guests',
    )

    await screen.findByRole('button', { name: 'Book Reservation' })
    fireEvent.click(screen.getByRole('button', { name: 'Select dates' }))

    await waitFor(() => {
      expect(getAvailabilityCalendarMock).toHaveBeenCalledWith(
        'live-stay',
        expect.objectContaining({ adults: 2, children: 0, rooms: 1 }),
      )
    })
  })

  it('does not offer booking until dates and guests are selected', async () => {
    renderPage('/stays/live-stay')

    expect(await screen.findByRole('button', { name: 'Select dates & guests' })).toBeDisabled()
    expect(getAvailabilityMock).not.toHaveBeenCalled()
  })
})
