import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import VerticalShell from '../components/VerticalShell'
import StaysPage from './StaysPage'

vi.mock('../components/SEO', () => ({ default: () => null }))
vi.mock('../components/Footer', () => ({ default: () => <footer>FOOTER</footer> }))
vi.mock('../contexts/CurrencyContext', () => ({
  useCurrency: () => ({
    currency: { code: 'USD', symbol: '$' },
    formatPrice: (value: number) => `$${Math.round(value).toLocaleString()}`,
  }),
}))
vi.mock('../components/StayCard', () => ({
  default: ({ stay }: { stay: { name: string; priceGhs: number } }) => (
    <article data-testid="stay-card">
      {stay.name}
      <span>{stay.priceGhs}</span>
    </article>
  ),
}))

const bookingState = vi.hoisted(() => ({
  properties: [{
    propertyId: 13299212,
    name: 'The Pelican Hotel Cantonments Accra',
    type: 'Hotel',
    hotelClass: 4,
    preferredPartner: true,
    link: 'https://www.booking.com/hotel/gh/the-pelican-cantonments-accra.html',
    location: 'Cantonments, Accra',
    address: 'Cantonments Road',
    distance: null,
    publicTransport: null,
    lat: 5.57,
    lng: -0.17,
    rating: 8.8,
    ratingText: 'Excellent',
    reviews: 120,
    locationRating: 9.1,
    externalRating: null,
    externalReviews: null,
    price: 181.82,
    pricePerNight: 181.82,
    oldPrice: null,
    taxesAndFees: null,
    currency: 'USD',
    rooms: [],
    mealPlan: null,
    freeCancellation: true,
    freeCancellationUntil: null,
    noPrepayment: true,
    availability: 'We have 2 left at this price',
    soldOut: false,
    deals: [],
    thumbnail: null,
  }],
}))

vi.mock('../hooks/useBookingStaySearch', () => ({
  useBookingStaySearch: () => ({
    properties: bookingState.properties,
    status: 'ok',
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
}))

function renderPage(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<VerticalShell />}>
            <Route path="/stays" element={<StaysPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StaysPage', () => {
  it('renders the landing page rails and category links', () => {
    renderPage('/stays')

    expect(screen.getByRole('heading', { name: 'Discover the Best Things to Do in Ghana' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What are you looking for?' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Recommended For You' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Likely To Sell Out' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What Travellers are Saying' })).toBeInTheDocument()
    const hotelsCategory = screen
      .getAllByRole('link', { name: /Hotels/ })
      .find((link) => link.getAttribute('href') === '/stays?category=hotels')
    expect(hotelsCategory).toBeInTheDocument()
    expect(screen.getAllByTestId('stay-card').length).toBeGreaterThan(5)
    expect(screen.getByText('FOOTER')).toBeInTheDocument()
  })

  it('shows the filtered results view for a place URL', () => {
    renderPage('/stays?place=Accra&category=hotels')

    expect(screen.getByRole('heading', { name: 'Stays in Accra' })).toBeInTheDocument()
    expect(screen.getAllByText(/\d+ stays? found/).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Travio stays' })).toBeInTheDocument()
    expect(screen.queryByText(/Live inventory:/)).not.toBeInTheDocument()
    expect(screen.getAllByTestId('stay-card').length).toBeGreaterThan(0)
  })

  it('shows an empty state when a place has no inventory', () => {
    renderPage('/stays?place=Nowhere')

    expect(screen.getByRole('heading', { name: 'Stays in Nowhere' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'No Travio stays match these filters' })).toBeInTheDocument()
  })

  it('renders the quick filters, active criteria and filter drawer', () => {
    renderPage('/stays?q=beach&category=beach-resorts')

    expect(screen.getByRole('heading', { name: 'Stays matching “beach”' })).toBeInTheDocument()
    expect(screen.getByLabelText('Destination')).toHaveValue('beach')
    expect(screen.getByRole('button', { name: 'Beach Resorts' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))

    const dialog = screen.getByRole('dialog', { name: /Filters/ })
    expect(within(dialog).getByRole('radio', { name: 'Beach Resorts' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Hotels' }))
    expect(within(dialog).getByRole('radio', { name: 'Hotels' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the full editable search bar on the results page', () => {
    renderPage(
      '/stays?place=Accra&checkIn=2027-01-10&checkOut=2027-01-12&guests=1%20room%20%C2%B7%202%20guests',
    )

    expect(screen.getByLabelText('Destination')).toHaveValue('Accra')
    expect(screen.getByRole('button', { name: 'Rooms & guests' })).toHaveTextContent(
      '1 room · 2 guests',
    )
    expect(screen.getByRole('button', { name: 'Search stays' })).toBeInTheDocument()
  })

  it('shows Booking.com live results separately when dates are selected', () => {
    renderPage('/stays?place=Accra&checkIn=2027-01-10&checkOut=2027-01-12&guests=1%20room%20%C2%B7%202%20guests')

    expect(screen.getByRole('heading', { name: 'Stays in Accra' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'More stays from Booking.com' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'The Pelican Hotel Cantonments Accra' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View on Booking.com/ })).toHaveAttribute(
      'href',
      'https://www.booking.com/hotel/gh/the-pelican-cantonments-accra.html',
    )
  })
})
