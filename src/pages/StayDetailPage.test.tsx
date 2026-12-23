import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { toast } from 'sonner'
import StayDetailPage from './StayDetailPage'
import type { BookingProperty } from '../lib/serpApiBooking'

const fetchBookingMock = vi.hoisted(() => vi.fn())
const fetchBookingGalleryMock = vi.hoisted(() => vi.fn())
const fetchGoogleReviewsMock = vi.hoisted(() => vi.fn())
const lookupStayGalleryMock = vi.hoisted(() => vi.fn())

vi.mock('../lib/serpApiBooking', () => ({
  fetchBookingProperty: fetchBookingMock,
  clearSerpApiBookingCache: vi.fn(),
}))
vi.mock('../lib/bookingGallery', () => ({
  fetchBookingGallery: fetchBookingGalleryMock,
}))
vi.mock('../lib/googleReviews', () => ({
  fetchGoogleReviews: fetchGoogleReviewsMock,
}))
vi.mock('../lib/stayGallery', () => ({
  lookupStayGallery: lookupStayGalleryMock,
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
vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))
vi.mock('./tour-detail/TourImageGallery', () => ({
  default: () => <div data-testid="mobile-gallery" />,
}))
vi.mock('./stay-detail/StayLocationMap', () => ({
  default: () => <div data-testid="stay-map" />,
}))

const liveProperty: BookingProperty = {
  propertyId: 1584216,
  name: 'Kempinski Hotel Gold Coast City',
  type: 'Hotel',
  hotelClass: 5,
  preferredPartner: true,
  link: 'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
  location: 'Accra',
  address: 'Ridge',
  distance: '1 mile from downtown',
  publicTransport: null,
  lat: 5.56,
  lng: -0.2,
  rating: 9.2,
  ratingText: 'Exceptional',
  reviews: 500,
  locationRating: 9.5,
  externalRating: null,
  externalReviews: null,
  price: 248,
  pricePerNight: 248,
  oldPrice: null,
  taxesAndFees: 30,
  currency: 'USD',
  rooms: [{
    name: 'Deluxe Room',
    type: 'Room',
    beds: 1,
    bedOptions: ['1 king bed'],
    bedrooms: null,
    bathrooms: 1,
    kitchens: null,
    livingRooms: null,
    size: '400 ft²',
  }],
  mealPlan: 'Breakfast included',
  freeCancellation: true,
  freeCancellationUntil: '2026-12-10T00:00:00Z',
  noPrepayment: true,
  availability: 'We have 2 left at this price',
  soldOut: false,
  deals: [],
  thumbnail: null,
}

const DEFAULT_PATH =
  '/stays/kempinski-hotel-gold-coast-city?checkIn=2026-12-08&checkOut=2026-12-11&guests=1%20room%20%C2%B7%202%20guests'

async function renderPage(path = DEFAULT_PATH) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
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

beforeEach(() => {
  fetchBookingMock.mockReset()
  fetchBookingMock.mockResolvedValue({ status: 'ok', property: liveProperty })
  fetchBookingGalleryMock.mockReset()
  fetchBookingGalleryMock.mockResolvedValue({ status: 'unavailable', data: null })
  fetchGoogleReviewsMock.mockReset()
  fetchGoogleReviewsMock.mockResolvedValue({ status: 'unavailable', data: null })
  lookupStayGalleryMock.mockReset()
  lookupStayGalleryMock.mockReturnValue(null)
  vi.mocked(toast.error).mockClear()
  vi.mocked(toast.success).mockClear()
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

describe('StayDetailPage', () => {
  it('renders the Booking.com-style sections and live rate state', async () => {
    await renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Kempinski Hotel Gold Coast City' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Property highlights' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'About this property' })).toBeInTheDocument()
    // Live Travio availability is the only availability section; Booking.com
    // reference stays keep their existing layout.
    expect(screen.queryByRole('heading', { name: 'Availability' })).not.toBeInTheDocument()
    expect(await screen.findByText('Live Booking.com rate', {}, { timeout: 3000 })).toBeInTheDocument()
    expect((await screen.findAllByText('Deluxe Room')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Breakfast included').length).toBeGreaterThan(0)
    expect(screen.getByText('FOOTER')).toBeInTheDocument()
  })

  it('renders the Booking.com gallery and caps the desktop tiles at five', async () => {
    const images = Array.from(
      { length: 7 },
      (_, index) => `https://cf.bstatic.com/xdata/images/hotel/max1024x768/${index + 1}.jpg?k=photo-${index + 1}`,
    )
    fetchBookingGalleryMock.mockResolvedValue({
      status: 'ok',
      data: {
        propertyName: 'Kempinski Hotel Gold Coast City',
        images,
        thumbnail: images[0],
      },
    })

    await renderPage()

    expect(await screen.findByText('View all 7 photos')).toBeInTheDocument()
    expect(document.querySelectorAll('.td-gallery figure')).toHaveLength(5)
    expect(screen.getByText('Photos from Booking.com')).toBeInTheDocument()
    expect(document.querySelector('.td-gallery figure img')?.getAttribute('alt')).toBe(
      'Kempinski Hotel Gold Coast City photo 1',
    )
  })

  it('renders a single precomputed Booking image without a view-all button', async () => {
    lookupStayGalleryMock.mockReturnValue({
      propertyName: 'Kempinski Hotel Gold Coast City',
      images: ['https://cf.bstatic.com/xdata/images/hotel/max1024x768/683730121.jpg?k=solo'],
    })

    await renderPage()

    expect(document.querySelector('.td-gallery--single')).not.toBeNull()
    expect(document.querySelectorAll('.td-gallery figure')).toHaveLength(1)
    expect(screen.queryByText(/View all .* photos/)).not.toBeInTheDocument()
  })

  it('shows an indicative fallback when live Booking.com data is unavailable', async () => {
    fetchBookingMock.mockResolvedValue({ status: 'unavailable', property: null })
    await renderPage()

    expect((await screen.findAllByText('Indicative rate', {}, { timeout: 3000 })).length).toBeGreaterThan(0)
    expect(screen.getByText(/Live Booking.com rates are unavailable/)).toBeInTheDocument()
  })

  it('starts with empty dates and guests and no availability warning', async () => {
    await renderPage('/stays/kempinski-hotel-gold-coast-city')

    expect(screen.getAllByText('Select dates').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Rooms & guests').length).toBeGreaterThan(0)
    expect(
      screen.queryByText(/No availability|No rooms are available|temporarily unavailable/i),
    ).not.toBeInTheDocument()
    expect(fetchBookingMock).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('keeps the request-ready state for a reference-catalogue card', async () => {
    await renderPage()

    const request = await screen.findByRole('button', { name: 'Request this stay' })
    const status = screen.getByText(/Stay request ready/).closest('[role="status"]')
    expect(status).not.toHaveClass('show')
    fireEvent.click(request)
    expect(status).toHaveClass('show')
  })

  it('removes the booking-card manage and Booking.com links but keeps the source link', async () => {
    await renderPage()

    const card = document.querySelector('.td-book-card')
    expect(card).not.toBeNull()
    const bookingCard = within(card as HTMLElement)

    expect(bookingCard.queryByText('Already booked? Manage your stay')).not.toBeInTheDocument()
    expect(bookingCard.queryByText('View all rooms on Booking.com')).not.toBeInTheDocument()
    expect(bookingCard.queryByText('Secure booking request')).not.toBeInTheDocument()
    expect(bookingCard.queryByText('Local support from Travio Ghana')).not.toBeInTheDocument()
    expect(bookingCard.queryByText('Final availability confirmed before payment')).not.toBeInTheDocument()

    expect(await bookingCard.findByRole('link', { name: 'Booking.com' })).toHaveAttribute(
      'href',
      'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
    )
  })

  it('shows the sold-out state from the live Booking.com response', async () => {
    fetchBookingMock.mockResolvedValue({
      status: 'ok',
      property: {
        ...liveProperty,
        price: null,
        pricePerNight: null,
        taxesAndFees: null,
        rooms: [],
        soldOut: true,
      },
    })
    await renderPage()

    expect(await screen.findByText('No Booking.com rate for these dates', {}, { timeout: 3000 }))
      .toBeInTheDocument()
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('No rooms are available for Tue, 8 Dec – Fri, 11 Dec'),
      )
    })
  })

  it('renders the Key Info, Reviews and Supplier tabs', async () => {
    await renderPage()

    const tabs = screen.getAllByRole('button')
    const keyInfo = tabs.find((button) => button.textContent === 'Key Info')
    const reviews = tabs.find((button) => button.textContent === 'Reviews')
    const supplier = tabs.find((button) => button.textContent === 'Supplier')
    expect(keyInfo).toBeDefined()
    expect(reviews).toBeDefined()
    expect(supplier).toBeDefined()

    if (keyInfo) fireEvent.click(keyInfo)
    expect(await screen.findByRole('heading', { name: /Facilities of/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'House rules' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Location & surroundings' })).toBeInTheDocument()

    if (reviews) fireEvent.click(reviews)
    expect(await screen.findByRole('heading', { name: 'Guest reviews' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Travellers are asking' })).toBeInTheDocument()

    if (supplier) fireEvent.click(supplier)
    expect(await screen.findByRole('heading', { name: 'Live data source' })).toBeInTheDocument()
  })
})
