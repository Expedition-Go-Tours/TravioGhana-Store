import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import VerticalShell from '../components/VerticalShell'
import { LocationSearchProvider, useLocationSearch } from '../context/LocationSearchContext'
import {
  RestaurantViewHistoryProvider,
  useRestaurantViewHistory,
} from '../context/RestaurantViewHistoryContext'
import { SearchInputProvider } from '../context/SearchInputContext'
import RestaurantsPage from './RestaurantsPage'
import {
  useRestaurantVenueHistoryQueries,
  useRestaurantVenuePage,
  useRestaurantVenues,
  type RestaurantVenue,
  type RestaurantVenuePage,
} from '../hooks/useRestaurantVenues'
import { useRestaurantSearch } from '../hooks/useRestaurantSearch'
import {
  useLikelyToBookOutRestaurants,
  useRecommendedRestaurants,
  useRestaurantSectionIds,
  useSpecialOfferRestaurants,
} from '../hooks/useRestaurantHomepage'
import { resetPendingWrites } from '../lib/consentGatedStorage'
import { clearConsent, writeConsent } from '../lib/cookieConsent'

vi.mock('../hooks/useRestaurantVenues', () => ({
  useRestaurantVenues: vi.fn(),
  useRestaurantVenuePage: vi.fn(),
  useRestaurantVenueHistoryQueries: vi.fn(),
}))

vi.mock('../hooks/useRestaurantHomepage', () => ({
  isRestaurantHomepageSection: (value: string | null) =>
    value === 'recommended' || value === 'likely-to-book-out' || value === 'offers',
  useRestaurantMoods: () => ({ data: [], isLoading: false }),
  useRecommendedRestaurants: vi.fn(),
  useLikelyToBookOutRestaurants: vi.fn(),
  useSpecialOfferRestaurants: vi.fn(),
  useRestaurantSectionIds: vi.fn(),
}))

vi.mock('../hooks/useRecentRestaurantReviews', () => {
  const review = (id: string, venueName: string) => ({
    id,
    venueId: `venue-${id}`,
    venueName,
    venueSlug: venueName.toLowerCase().replace(/\s+/g, '-'),
    venueCity: 'Accra',
    venueCoverPhoto: null,
    rating: 4.8,
    title: 'Worth the queue',
    body: 'The jollof arrived smoky and the service was quick even on a busy Friday evening.',
    createdAt: '2026-11-24T00:00:00.000Z',
    author: { name: 'Ama', photoURL: null },
    verified: true,
  })

  return {
    useRecentRestaurantReviews: () => ({
      data: {
        pages: [
          {
            reviews: [review('r1', 'Buka Restaurant'), review('r2', 'Chop Bar')],
            stats: { averageRating: 4.6, totalReviews: 24 },
            pagination: { hasMore: false, nextCursor: null, limit: 6 },
          },
        ],
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    }),
  }
})

vi.mock('../components/RestaurantCard', () => ({
  default: ({ venue }: { venue: { name: string } }) => <article>{venue.name}</article>,
}))

// The rail's Continue Planning card renders for real and now carries the
// wishlist heart — stub only the context hook, keep the snapshot helper real.
vi.mock('../context/WishlistContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../context/WishlistContext')>()
  return {
    ...actual,
    useWishlist: () => ({
      isInWishlist: () => false,
      addToWishlist: vi.fn(),
      removeFromWishlist: vi.fn(),
    }),
  }
})

vi.mock('../components/SEO', () => ({ default: () => null }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../hooks/useRestaurantSearch', () => ({
  useRestaurantSearch: vi.fn(() => ({
    restaurants: [],
    places: [],
    isSearching: false,
    hasQuery: false,
  })),
}))

const mockHook = vi.mocked(useRestaurantVenues)
const mockPageHook = vi.mocked(useRestaurantVenuePage)
const mockHistoryHook = vi.mocked(useRestaurantVenueHistoryQueries)
const mockRestaurantSearch = vi.mocked(useRestaurantSearch)
const mockRecommended = vi.mocked(useRecommendedRestaurants)
const mockLikelyToBookOut = vi.mocked(useLikelyToBookOutRestaurants)
const mockSpecialOffers = vi.mocked(useSpecialOfferRestaurants)
const mockSectionIds = vi.mocked(useRestaurantSectionIds)

const venue: RestaurantVenue = {
  id: 'v1',
  slug: 'the-place',
  name: 'The Place',
  city: 'Accra',
  region: 'Greater Accra',
  country: 'Ghana',
  neighbourhood: 'Osu',
  addressLine: '1 Street',
  cuisines: ['Ghanaian'],
  dietary: [],
  priceBand: 2,
  amenities: [],
  coverPhoto: null,
  photos: [],
  rating: 4.6,
  reviewCount: 12,
  recentRating: null,
  recentReviewCount: 0,
  external: { source: 'GOOGLE', rating: 4.4, reviewCount: 80 },
  verifiedReviewCount: 3,
  rank: { position: 1, of: 20 },
  featured: true,
  displayOrder: 0,
  highDemand: false,
  offers: [],
}

function page(venues: RestaurantVenue[]): RestaurantVenuePage {
  return {
    venues,
    pagination: {
      limit: 12,
      hasMore: false,
      nextCursor: null,
      total: venues.length,
      page: 1,
      totalPages: 1,
    },
  }
}

function queryResult(overrides: Record<string, unknown> = {}) {
  return {
    data: { pages: [page([venue])] },
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    hasNextPage: true,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useRestaurantVenues>
}

function pageResult(overrides: Record<string, unknown> = {}) {
  return {
    data: page([venue]),
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useRestaurantVenuePage>
}

function historyResult(
  venues: RestaurantVenue[],
  overrides: Record<string, unknown> = {},
) {
  return {
    data: page(venues),
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useRestaurantVenueHistoryQueries>[number]
}

function rankedResult(venues: RestaurantVenue[]) {
  return {
    data: venues,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useRecommendedRestaurants>
}

function sectionIdsResult(ids?: string[]) {
  return {
    data: ids,
    isPending: false,
    isError: false,
  } as unknown as ReturnType<typeof useRestaurantSectionIds>
}

function railVenue(id: string, name: string): RestaurantVenue {
  return { ...venue, id, name, slug: name.toLowerCase().replace(/\s+/g, '-') }
}

function railSection(title: string): HTMLElement {
  const section = screen.getByRole('heading', { name: title }).closest('section')
  if (!section) throw new Error(`No rail section found for ${title}`)
  return section
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

const DEFAULT_HISTORY = ['Kumasi', 'Accra']

function LocationHistorySeed({ locations = DEFAULT_HISTORY }: { locations?: string[] }) {
  const { setLocation } = useLocationSearch()
  useEffect(() => {
    locations.forEach(setLocation)
  }, [locations, setLocation])
  return null
}

function LocationHistoryProbe() {
  const { currentLocation, previousLocations } = useLocationSearch()
  return (
    <div data-testid="location-history">
      {JSON.stringify({ currentLocation, previousLocations })}
    </div>
  )
}

function ViewedRestaurantSeed() {
  const { addViewedRestaurant } = useRestaurantViewHistory()
  useEffect(() => {
    addViewedRestaurant(venue)
  }, [addViewedRestaurant])
  return null
}

function renderPage(
  entry = '/restaurants',
  seedHistory = false,
  seedLocations?: string[],
  seedViewed = false,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[entry]}>
        <LocationSearchProvider>
          <RestaurantViewHistoryProvider>
            <SearchInputProvider>
              <LocationProbe />
              <LocationHistoryProbe />
              {seedHistory && <LocationHistorySeed locations={seedLocations} />}
              {seedViewed && <ViewedRestaurantSeed />}
              <Routes>
                <Route element={<VerticalShell />}>
                  <Route path="/restaurants" element={<RestaurantsPage />} />
                </Route>
              </Routes>
            </SearchInputProvider>
          </RestaurantViewHistoryProvider>
        </LocationSearchProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function mockMobileViewport() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 768px'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

beforeEach(() => {
  resetPendingWrites()
  clearConsent()
  window.localStorage.removeItem('expedition_go_location_search')
  window.localStorage.removeItem('travio_viewed_restaurants')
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
  mockHook.mockReset()
  mockHook.mockReturnValue(queryResult())
  mockPageHook.mockReset()
  mockPageHook.mockReturnValue(pageResult())
  mockHistoryHook.mockReset()
  mockHistoryHook.mockReturnValue([])
  mockRestaurantSearch.mockReset()
  mockRestaurantSearch.mockReturnValue({
    restaurants: [],
    places: [],
    isSearching: false,
    hasQuery: false,
  })
  mockRecommended.mockReset()
  mockRecommended.mockReturnValue(rankedResult([railVenue('v-rec', 'Recommended Pick')]))
  mockLikelyToBookOut.mockReset()
  mockLikelyToBookOut.mockReturnValue(rankedResult([railVenue('v-demand', 'Demand Pick')]))
  mockSpecialOffers.mockReset()
  mockSpecialOffers.mockReturnValue(rankedResult([railVenue('v-offer', 'Offer Pick')]))
  mockSectionIds.mockReset()
  mockSectionIds.mockReturnValue(sectionIdsResult())
})

describe('RestaurantsPage home', () => {
  it('renders the full prototype-style landing view', () => {
    renderPage('/restaurants')

    expect(screen.getByRole('heading', { name: 'Discover Your Next Favourite Table' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Recommended For You' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Popular Restaurants' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Top Rated' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Likely To Book Out' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Special Offers' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'New Listings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Top Restaurants in Accra' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What Diners Are Saying' })).toBeInTheDocument()

    // Rail descriptions were removed so each title sits closer to its cards.
    for (const removed of [
      'Picked from diner interest, ratings and places near you.',
      'Restaurants with the most diner reviews.',
      'Places with the strongest Travio diner ratings.',
      'Based on recent Travio diner interest, not live table availability.',
      'Current offers added by the restaurant or Travio team.',
      'New restaurants added to the Ghana guide.',
      'Enable your location to see places near you.',
    ]) {
      expect(screen.queryByText(removed)).not.toBeInTheDocument()
    }
    expect(mockHook).toHaveBeenCalledTimes(4)
    expect(mockHook).toHaveBeenNthCalledWith(1, { sort: 'reviews' })
    expect(mockHook).toHaveBeenNthCalledWith(2, { sort: 'rating' })
    expect(mockHook).toHaveBeenNthCalledWith(3, { sort: 'newest' })
    expect(mockHook).toHaveBeenNthCalledWith(4, { city: 'Accra', sort: 'rating' })
    expect(mockRecommended).toHaveBeenCalledOnce()
    expect(mockLikelyToBookOut).toHaveBeenCalledOnce()
    expect(mockSpecialOffers).toHaveBeenCalledOnce()
  })

  it('renders the recently explored rail from recently viewed restaurants', () => {
    renderPage('/restaurants', false, undefined, true)

    const section = railSection('Recently Explored')
    expect(within(section).getByText('The Place')).toBeInTheDocument()
    expect(within(section).queryByRole('link', { name: 'See all' })).not.toBeInTheDocument()
    expect(section.querySelector('.cp-card.restaurant-cp-card')).toBeInTheDocument()
    // The rail card carries the same wishlist heart as the tour counterpart —
    // restaurants share the one wishlist now. Still no price column.
    expect(within(section).getByRole('button', { name: /wishlist/i })).toBeInTheDocument()
    expect(within(section).queryByText(/from/i)).not.toBeInTheDocument()
    expect(mockHook).toHaveBeenCalledTimes(4)
  })

  it('uses the tagged compact card for recently explored on mobile', () => {
    mockMobileViewport()
    renderPage('/restaurants', false, undefined, true)

    const section = railSection('Recently Explored')
    expect(section.querySelector('.tour-card.tour-card-clean')).toBeInTheDocument()
    expect(section.querySelector('.cp-card')).not.toBeInTheDocument()
    expect(section.querySelector('.restaurant-card')).not.toBeInTheDocument()
    expect(within(section).getByText('#1')).toBeInTheDocument()
    expect(within(section).getByText('3 verified')).toBeInTheDocument()
    expect(within(section).getByText('Featured')).toBeInTheDocument()
    expect(within(section).getByText('Google 4.4 · 80 external reviews')).toBeInTheDocument()
    expect(within(section).queryByRole('button', { name: /wishlist/i })).not.toBeInTheDocument()
  })

  it('hides the recently explored rail when no restaurant has been viewed', () => {
    renderPage('/restaurants')

    expect(
      screen.queryByRole('heading', { name: 'Recently Explored' }),
    ).not.toBeInTheDocument()
  })

  it('renders restaurant pick-up rails from the shared location history', () => {
    mockHistoryHook.mockReturnValue([historyResult([railVenue('v-kumasi', 'Kumasi Pick')])])
    const { container } = renderPage('/restaurants', true)

    expect(mockHistoryHook).toHaveBeenCalledWith(['Kumasi'])
    expect(
      screen.getByRole('heading', { name: 'Continue your search in Kumasi' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Pick up where you left off.')).toBeInTheDocument()
    expect(within(container.querySelector('.previous-search')!).getByText('Kumasi Pick')).toBeInTheDocument()
    expect(
      within(container.querySelector('.previous-search')!).getByRole('link', { name: 'See all' }),
    ).toHaveAttribute('href', '/restaurants?q=Kumasi')
  })

  it('hides the history section when no searched place has restaurants', () => {
    mockHistoryHook.mockReturnValue([historyResult([])])
    const { container } = renderPage('/restaurants', true)

    expect(container.querySelector('.previous-search')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Continue your search in Kumasi' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('No restaurants in Kumasi yet.')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Browse all restaurants' })).not.toBeInTheDocument()
  })

  it('keeps only populated history rails when one search resolves empty', () => {
    mockHistoryHook.mockReturnValue([
      historyResult([]),
      historyResult([railVenue('v-kumasi', 'Kumasi Pick')]),
    ])
    const { container } = renderPage('/restaurants', true, [
      'Kumasi',
      'Greater Accra',
      'Accra New Town',
    ])

    expect(mockHistoryHook).toHaveBeenCalledWith(['Greater Accra', 'Kumasi'])
    expect(container.querySelector('.previous-search')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Continue your search in Kumasi' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Previously searched in Greater Accra' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('No restaurants in Greater Accra yet.')).not.toBeInTheDocument()
    expect(screen.getAllByText('Kumasi Pick')).toHaveLength(1)
  })

  it('shows recently searched pills when no location is active', () => {
    mockHistoryHook.mockReturnValue([historyResult([railVenue('v-accra', 'Accra Pick')])])
    writeConsent({ functional: true }, 'preferences')
    window.localStorage.setItem(
      'expedition_go_location_search',
      JSON.stringify({ currentLocation: null, previousLocations: ['Kumasi', 'Accra'] }),
    )

    renderPage('/restaurants')

    expect(screen.getByRole('heading', { name: /recently searched/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Kumasi' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?q=Kumasi')
    expect(screen.getByTestId('location-history')).toHaveTextContent('"currentLocation":"Kumasi"')
  })

  it('records a resolved place when the hero search is submitted', () => {
    mockRestaurantSearch.mockReturnValue({
      restaurants: [],
      places: [
        {
          name: 'Kumasi',
          subtitle: 'Ashanti',
          region: 'Ashanti',
          latitude: 6.69,
          longitude: -1.62,
          restaurantCount: 8,
          radiusKm: 10,
          source: 'directory',
        },
      ],
      isSearching: false,
      hasQuery: true,
    })

    renderPage('/restaurants')

    const search = screen.getByRole('combobox', { name: 'Search restaurants by name or place' })
    fireEvent.focus(search)
    fireEvent.change(search, { target: { value: 'Kumasi' } })
    fireEvent.submit(search.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?city=Kumasi')
    expect(screen.getByTestId('location-history')).toHaveTextContent('"currentLocation":"Kumasi"')
  })

  it('renders the ranked rails from their dedicated hooks with section links', () => {
    renderPage('/restaurants')

    const recommended = railSection('Recommended For You')
    expect(within(recommended).getByText('Recommended Pick')).toBeInTheDocument()
    expect(
      within(recommended).queryByText('Picked from diner interest, ratings and places near you.'),
    ).not.toBeInTheDocument()
    expect(within(recommended).getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/restaurants?section=recommended',
    )

    const demand = railSection('Likely To Book Out')
    expect(within(demand).getByText('Demand Pick')).toBeInTheDocument()
    expect(
      within(demand).queryByText(
        'Based on recent Travio diner interest, not live table availability.',
      ),
    ).not.toBeInTheDocument()
    expect(within(demand).getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/restaurants?section=likely-to-book-out',
    )

    const offers = railSection('Special Offers')
    expect(within(offers).getByText('Offer Pick')).toBeInTheDocument()
    expect(within(offers).getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/restaurants?section=offers',
    )
  })

  it('presents diner reviews in a tours-style stats rail with a read-more modal', () => {
    const originalScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight')
    const originalClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, value: 300 })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 60 })

    try {
      renderPage('/restaurants')

      const reviews = railSection('What Diners Are Saying')
      expect(within(reviews).getByRole('link', { name: 'View All' })).toHaveAttribute(
        'href',
        '/restaurants?sort=reviews',
      )
      expect(within(reviews).getByRole('button', { name: 'Scroll left' })).toBeInTheDocument()
      expect(within(reviews).getByRole('button', { name: 'Scroll right' })).toBeInTheDocument()
      expect(within(reviews).getByText(/From/)).toHaveTextContent('From 24 reviews')
      expect(reviews.querySelectorAll('.rh-diner-reviews-card-wrap[aria-hidden="true"]')).toHaveLength(4)

      const cta = within(reviews).getAllByRole('link', { name: 'View Restaurant' })[0]
      expect(cta).toHaveAttribute('href', '/restaurants/buka-restaurant#reviews')

      const readMore = within(reviews).getAllByRole('button', { name: 'Read more' })[0]
      fireEvent.click(readMore)

      const dialog = screen.getByRole('dialog', { name: 'Review of Buka Restaurant' })
      expect(within(dialog).getByText('The jollof arrived smoky and the service was quick even on a busy Friday evening.')).toBeInTheDocument()
      expect(within(dialog).getByRole('link', { name: 'View Restaurant' })).toHaveAttribute(
        'href',
        '/restaurants/buka-restaurant#reviews',
      )

      fireEvent.click(within(dialog).getByRole('button', { name: 'Close review' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    } finally {
      if (originalScrollHeight) {
        Object.defineProperty(HTMLElement.prototype, 'scrollHeight', originalScrollHeight)
      } else {
        delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight
      }
      if (originalClientHeight) {
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalClientHeight)
      } else {
        delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight
      }
    }
  })

  it('uses the shared hero shell and keeps Restaurants active in the switch', () => {
    const { container } = renderPage('/restaurants')

    expect(container.querySelector('.hero')).toBeInTheDocument()
    expect(container.querySelector('.rh-home-hero')).not.toBeInTheDocument()
    expect(
      screen.getByText('Reserve restaurants, rooftop spots and authentic local dining experiences.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Find a table' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).not.toHaveAttribute('aria-current')
  })

  it('turns a home search into URL filters', () => {
    renderPage('/restaurants')

    const search = screen.getByRole('combobox', { name: 'Search restaurants by name or place' })
    fireEvent.change(search, { target: { value: 'kumasi' } })
    fireEvent.submit(search.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?q=kumasi')
  })

  it('shows a graceful message when a rail has no venues', () => {
    mockHook.mockReturnValue(queryResult({ data: { pages: [page([])] }, hasNextPage: false }))
    mockRecommended.mockReturnValue(rankedResult([]))
    mockLikelyToBookOut.mockReturnValue(rankedResult([]))
    mockSpecialOffers.mockReturnValue(rankedResult([]))
    renderPage('/restaurants')

    expect(screen.getAllByText('No restaurants here yet. New places are added as we verify them.')).toHaveLength(7)
  })
})

describe('RestaurantsPage results', () => {
  it('keeps the results layout and offers the vertical switch without a hero', () => {
    const { container } = renderPage('/restaurants?city=Accra')

    expect(container.querySelector('.hero')).not.toBeInTheDocument()
    expect(container.querySelector('.rh-results-layout')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('href', '/')
  })

  it('seeds location history from a shared place URL', () => {
    renderPage('/restaurants?place=Osu&lat=5.56&lng=-0.19&radiusKm=10')

    expect(screen.getByTestId('location-history')).toHaveTextContent('"currentLocation":"Osu"')
  })

  it('seeds location history from a city URL', () => {
    renderPage('/restaurants?city=Kumasi')

    expect(screen.getByTestId('location-history')).toHaveTextContent('"currentLocation":"Kumasi"')
  })

  it('does not record GPS or a plain text search as a searched place', () => {
    const nearby = renderPage('/restaurants?place=My location&lat=5.56&lng=-0.19&radiusKm=10')

    expect(screen.getByTestId('location-history')).toHaveTextContent(
      '{"currentLocation":null,"previousLocations":[]}',
    )
    nearby.unmount()

    renderPage('/restaurants?q=jollof')
    expect(screen.getByTestId('location-history')).toHaveTextContent(
      '{"currentLocation":null,"previousLocations":[]}',
    )
  })

  it('names the scope in the heading instead of always saying Ghana', () => {
    const { unmount } = renderPage('/restaurants?city=Kumasi')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Restaurants in Kumasi')
    unmount()

    renderPage('/restaurants?lat=5.56&lng=-0.19&radiusKm=10&place=Osu')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Restaurants near Osu')
  })

  it('names a text search in the heading and count', () => {
    renderPage('/restaurants?q=jollof')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Restaurants matching “jollof”',
    )
    expect(screen.getByText(/Showing 1 of 1 place matching “jollof”/)).toBeInTheDocument()
  })

  it('says "near you" for the geolocation scope', () => {
    renderPage('/restaurants?lat=5.56&lng=-0.19&radiusKm=10&place=My location')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Restaurants near you')
  })

  it('keeps one search field in the sidebar instead of a search box and a location box', () => {
    const { container } = renderPage('/restaurants?city=Accra')

    const inputs = container.querySelectorAll('.rh-filters input#restaurant-search-input')
    expect(inputs).toHaveLength(1)
    expect(screen.getByRole('combobox', { name: 'Search restaurants or places' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox', { name: 'Search restaurants' })).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox', { name: 'Location' })).not.toBeInTheDocument()
  })

  it('reorders the loaded list by section ids when a section is requested', () => {
    const second = railVenue('v2', 'Second Place')
    mockPageHook.mockReturnValue(pageResult({ data: page([venue, second]) }))
    mockSectionIds.mockReturnValue(sectionIdsResult(['v2', 'v1']))

    const { container } = renderPage('/restaurants?section=recommended')

    expect(mockSectionIds).toHaveBeenCalledWith('recommended', {
      city: undefined,
      lat: undefined,
      lng: undefined,
    })
    const names = Array.from(container.querySelectorAll('.restaurants-grid article')).map(
      (article) => article.textContent,
    )
    expect(names).toEqual(['Second Place', 'The Place'])
    expect(screen.queryByText(/Page \d+ of \d+/)).not.toBeInTheDocument()
  })

  it('shows the normal list while section ids are still loading', () => {
    const second = railVenue('v2', 'Second Place')
    mockPageHook.mockReturnValue(pageResult({ data: page([venue, second]) }))
    mockSectionIds.mockReturnValue(sectionIdsResult())

    const { container } = renderPage('/restaurants?section=offers')

    const names = Array.from(container.querySelectorAll('.restaurants-grid article')).map(
      (article) => article.textContent,
    )
    expect(names).toEqual(['The Place', 'Second Place'])
  })

  it('clears the section parameter with the other filters', () => {
    renderPage('/restaurants?section=offers&city=Accra')

    fireEvent.click(screen.getAllByRole('button', { name: 'Clear all' })[0])

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants')
  })

  it('passes URL filters to the venue hook and renders the venue list', () => {
    renderPage('/restaurants?city=Accra&cuisine=Ghanaian&sort=newest&featured=true')

    expect(mockPageHook).toHaveBeenCalledWith({
      q: undefined,
      city: 'Accra',
      cuisine: 'ghanaian',
      dietary: undefined,
      priceBand: undefined,
      minRating: undefined,
      minReviews: undefined,
      featured: true,
      lat: undefined,
      lng: undefined,
      radiusKm: undefined,
      place: undefined,
      sort: 'newest',
      page: undefined,
    })
    expect(screen.getByRole('heading', { name: 'Restaurants in Accra' })).toBeInTheDocument()
    expect(screen.getByText('The Place')).toBeInTheDocument()
  })

  it('passes a map place point and radius to the venue hook', () => {
    renderPage('/restaurants?lat=5.56&lng=-0.19&radiusKm=10&place=Osu')

    expect(mockPageHook).toHaveBeenCalledWith({
      q: undefined,
      city: undefined,
      cuisine: undefined,
      dietary: undefined,
      priceBand: undefined,
      minRating: undefined,
      minReviews: undefined,
      featured: undefined,
      lat: 5.56,
      lng: -0.19,
      radiusKm: 10,
      place: 'Osu',
      sort: undefined,
      page: undefined,
    })
    expect(screen.getByText('Showing 1 of 1 place near Osu')).toBeInTheDocument()
  })

  it('submits the filter search box as a URL filter', () => {
    renderPage('/restaurants?city=Accra')

    const search = screen.getByRole('combobox', { name: 'Search restaurants or places' })
    fireEvent.change(search, { target: { value: 'jollof' } })
    fireEvent.submit(search.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?city=Accra&q=jollof')
  })

  it('resolves a typed city to the City facet instead of a text search', () => {
    mockRestaurantSearch.mockReturnValue({
      restaurants: [],
      places: [
        {
          name: 'Accra',
          subtitle: 'Ghana',
          region: 'Greater Accra',
          latitude: 5.6,
          longitude: -0.19,
          restaurantCount: 12,
          radiusKm: 10,
          source: 'directory',
        },
      ],
      isSearching: false,
      hasQuery: true,
    })

    renderPage('/restaurants?q=jollof')

    const search = screen.getByRole('combobox', { name: 'Search restaurants or places' })
    fireEvent.change(search, { target: { value: 'Accra' } })
    fireEvent.submit(search.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?city=Accra')
    expect(screen.getByTestId('location-history')).toHaveTextContent('"currentLocation":"Accra"')
    expect(screen.queryByText('Search: jollof')).not.toBeInTheDocument()
  })

  it('opens a venue from the combined search dropdown', () => {
    mockRestaurantSearch.mockReturnValue({
      restaurants: [venue],
      places: [],
      isSearching: false,
      hasQuery: true,
    })

    renderPage('/restaurants?city=Accra')

    const search = screen.getByRole('combobox', { name: 'Search restaurants or places' })
    fireEvent.change(search, { target: { value: 'the place' } })
    fireEvent.click(screen.getByRole('option', { name: /The Place/ }))

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants/the-place')
  })

  it('removes an active filter chip', () => {
    renderPage('/restaurants?city=Accra&cuisine=Ghanaian')

    fireEvent.click(screen.getByRole('button', { name: 'Remove Accra filter' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?cuisine=Ghanaian')
  })

  it('toggles dietary filters without losing existing filters', () => {
    renderPage('/restaurants?city=Accra')

    const dietary = screen.getByRole('group', { name: 'Dietary needs' })
    fireEvent.click(within(dietary).getByLabelText('Vegetarian'))

    expect(screen.getByTestId('location')).toHaveTextContent(
      '/restaurants?city=Accra&dietary=vegetarian',
    )
  })

  it('shows Page X of Y controls and moves between numbered pages', () => {
    const data = page([venue])
    data.pagination = { limit: 12, hasMore: true, nextCursor: null, total: 25, page: 2, totalPages: 3 }
    mockPageHook.mockReturnValue(pageResult({ data }))
    window.scrollTo = vi.fn()

    const { container } = renderPage('/restaurants?city=Accra&page=2')

    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
    expect(container.querySelector('.restaurants-count')).toHaveTextContent(
      'Showing 1 of 25 places in Accra',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?city=Accra&page=3')

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?city=Accra&page=2')
  })

  it('shows the full total and the pager on the first page', () => {
    const venues = Array.from({ length: 12 }, (_, index) => ({
      ...venue,
      id: `v${index + 1}`,
      slug: `the-place-${index + 1}`,
    }))
    const data = page(venues)
    data.pagination = {
      limit: 12,
      hasMore: true,
      nextCursor: null,
      total: 525,
      page: 1,
      totalPages: 44,
    }
    mockPageHook.mockReturnValue(pageResult({ data }))
    window.scrollTo = vi.fn()

    const { container } = renderPage('/restaurants?city=Accra')

    expect(container.querySelector('.restaurants-count')).toHaveTextContent(
      'Showing 12 of 525 places in Accra',
    )
    expect(screen.getByText('Page 1 of 44')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?city=Accra&page=2')
  })

  it('adds a location suggestion filter that records location history', () => {
    mockRestaurantSearch.mockReturnValue({
      restaurants: [],
      places: [
        {
          name: 'Teshie',
          subtitle: 'Greater Accra',
          region: 'Greater Accra',
          latitude: 5.57,
          longitude: -0.11,
          restaurantCount: 4,
          radiusKm: 10,
          source: 'directory',
        },
      ],
      isSearching: false,
      hasQuery: true,
    })

    renderPage('/restaurants?city=Accra')

    const input = screen.getByRole('combobox', { name: 'Search restaurants or places' })
    fireEvent.change(input, { target: { value: 'tesh' } })
    fireEvent.click(screen.getByRole('option', { name: /Teshie/ }))

    expect(screen.getByTestId('location')).toHaveTextContent(
      '/restaurants?place=Teshie&lat=5.57&lng=-0.11&radiusKm=10',
    )
    expect(screen.getByTestId('location-history')).toHaveTextContent('"currentLocation":"Teshie"')
  })

  it('shows a retry action when the API fails', () => {
    const refetch = vi.fn()
    mockPageHook.mockReturnValue(
      pageResult({ data: undefined, isError: true, error: new Error('Network down'), refetch }),
    )
    renderPage('/restaurants?city=Accra')

    expect(screen.getByText('We could not load restaurants')).toBeInTheDocument()
    expect(screen.getByText('Network down')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(refetch).toHaveBeenCalledOnce()
  })

  it('offers a clear action for an empty filtered result', () => {
    mockPageHook.mockReturnValue(pageResult({ data: page([]) }))
    renderPage('/restaurants?city=Accra')

    expect(screen.getByText('No restaurants match yet')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants')
  })

  it('reveals filters on small screens', () => {
    renderPage('/restaurants?city=Accra')

    const toggle = screen.getByRole('button', { name: /Show filters/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: /Hide filters/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('complementary', { name: 'Restaurant filters' })).toHaveAttribute(
      'data-lenis-prevent',
    )
  })
})
