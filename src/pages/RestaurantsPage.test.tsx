import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  useRestaurantFacets,
  useRestaurantSectionIds,
  useSpecialOfferRestaurants,
} from '../hooks/useRestaurantHomepage'
import { resetPendingWrites } from '../lib/consentGatedStorage'
import { clearConsent } from '../lib/cookieConsent'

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
  useRestaurantFacets: vi.fn(),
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
    mixRecentReviews: (rows: unknown[]) => rows,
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
const mockFacets = vi.mocked(useRestaurantFacets)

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
  mockFacets.mockReset()
  mockFacets.mockReturnValue({
    data: {
      cuisines: [
        { key: 'seafood', label: 'Seafood', count: 5, image: 'https://cdn.example/seafood.jpg', filter: { cuisine: 'seafood' } },
        { key: 'ghanaian', label: 'Ghanaian', count: 13, image: null, filter: { cuisine: 'ghanaian' } },
      ],
      regions: [
        { key: 'Greater Accra', label: 'Greater Accra', city: 'Accra', count: 22, image: null, filter: { region: 'Greater Accra' } },
      ],
    },
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof useRestaurantFacets>)
})

describe('RestaurantsPage home', () => {
  /**
   * One fresh venue per query so every rail has its own material. The venue
   * carries every attribute the themed rails check for, so each section's
   * receipt passes and the whole lineup renders.
   */
  function uniqueVenuesPerQuery() {
    let n = 0
    mockHook.mockImplementation((filters) => {
      n += 1
      const bands = (filters && filters.priceBand) || [4]
      const queriedCuisines = (filters && filters.cuisine) || []
      const list = Array.isArray(queriedCuisines) ? queriedCuisines : [queriedCuisines]
      return queryResult({
        data: {
          pages: [
            page([
              {
                ...railVenue(`v${n}`, `Venue ${n}`),
                rating: 4.8,
                priceBand: Array.isArray(bands) ? bands[0] : bands,
                highDemand: true,
                cuisines: [...list, 'Ghanaian', 'Seafood', 'Grill', 'Bar', 'Cafe'],
                amenities: ['waterfront', 'private-dining', 'full-bar', 'outdoor-seating'],
                offers: [
                  {
                    id: `offer-${n}`,
                    title: 'Deal',
                    discountType: 'PERCENTAGE',
                    discountValue: 10,
                    promoCode: null,
                    endsAt: null,
                  },
                ],
              },
            ]),
          ],
        },
      })
    })
  }

  it('renders the prototype section lineup', () => {
    uniqueVenuesPerQuery()
    renderPage('/restaurants')

    for (const heading of [
      'Restaurants Near You',
      'Explore by Cuisine',
      'Explore Restaurants by Region',
      'Top-Rated Restaurants',
      'Authentic Ghanaian Restaurants',
      'Trending Restaurants',
      'Rooftop & Waterfront Dining',
      'Fine Dining Experiences',
      'Breakfast, Brunch & Cafés',
      'Perfect for Date Night',
      'Seafood & Grills',
      'Great Food on a Budget',
      'Bars, Lounges & Nightlife',
      'Special Offers & Dining Deals',
      'What Diners Are Saying',
      'Own a restaurant?',
    ]) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy()
    }

    expect(screen.getByRole('link', { name: /List your restaurant/i }).getAttribute('href')).toBe(
      '/restaurants/own',
    )
  })

  it('shows each venue once, wherever the allocation claims it', () => {
    // The same venue answers every query; exactly one section may render it.
    // Which one is the allocation's business — theme-exclusive rails claim
    // before the broad ones — but the page must never show it twice.
    mockHook.mockReturnValue(queryResult())
    renderPage('/restaurants')

    expect(screen.getAllByText('The Place')).toHaveLength(1)
  })

  it('drops pool entries that do not match the rail title', () => {
    const strong = railVenue('v-strong', 'Ratings Strong')
    const weak = railVenue('v-weak', 'Ratings Weak')
    mockHook.mockImplementation((filters) =>
      queryResult({
        data: {
          pages: [
            page(
              filters && filters.minReviews === 5
                ? [{ ...weak, rating: 3.2 }, { ...strong, rating: 4.8 }]
                : [],
            ),
          ],
        },
      }),
    )
    renderPage('/restaurants')

    const topRated = railSection('Top-Rated Restaurants')
    expect(within(topRated).getByText('Ratings Strong')).toBeInTheDocument()
    // 3.2 stars is not "top rated", whatever the sort order claims.
    expect(screen.queryByText('Ratings Weak')).not.toBeInTheDocument()
  })

  it('includes venues whose displayed outside score qualifies for Top Rated', () => {
    const external = {
      ...railVenue('v-ext', 'External Star'),
      rating: 4.2,
      external: { source: 'TRIPADVISOR' as const, rating: 4.8, reviewCount: 120 },
    }
    const weak = {
      ...railVenue('v-weak', 'Ratings Weak'),
      rating: 3.2,
      external: { source: 'TRIPADVISOR' as const, rating: 4.4, reviewCount: 20 },
    }
    mockHook.mockImplementation((filters) =>
      queryResult({
        data: {
          pages: [page(filters && filters.minReviews === 5 ? [external, weak] : [])],
        },
      }),
    )
    renderPage('/restaurants')

    const topRated = railSection('Top-Rated Restaurants')
    expect(within(topRated).getByText('External Star')).toBeInTheDocument()
    expect(within(topRated).queryByText('Ratings Weak')).not.toBeInTheDocument()
  })

  it('hides a rail when nothing in its pool qualifies', () => {
    mockHook.mockImplementation((filters) =>
      queryResult({
        data: {
          pages: [page(filters && filters.minReviews === 5 ? [{ ...railVenue('v-low', 'Not Top'), rating: 3.1 }] : [])],
        },
      }),
    )
    renderPage('/restaurants')

    expect(screen.queryByRole('heading', { name: 'Top-Rated Restaurants' })).toBeNull()
    // Data-driven rails that do have material stay.
    expect(screen.getByRole('heading', { name: 'Explore by Cuisine' })).toBeTruthy()
  })

  it('links each themed rail to the matching filtered listing', () => {
    uniqueVenuesPerQuery()
    renderPage('/restaurants')

    const ghanaian = railSection('Authentic Ghanaian Restaurants')
    expect(within(ghanaian).getByRole('link', { name: 'View all' })).toHaveAttribute(
      'href',
      '/restaurants?cuisine=ghanaian',
    )
    const budget = railSection('Great Food on a Budget')
    expect(within(budget).getByRole('link', { name: 'View all' })).toHaveAttribute(
      'href',
      '/restaurants?priceBand=1,2',
    )
  })

  it('fills the nearby rail without asking — there is no location button', () => {
    uniqueVenuesPerQuery()
    renderPage('/restaurants')

    // The row resolves the traveller's position from the network address, so
    // there is neither a locate button nor a "Near me" picker beside it.
    expect(screen.queryByRole('combobox', { name: 'Showing' })).toBeNull()
    expect(screen.queryByRole('button', { name: /location/i })).toBeNull()
    expect(screen.queryByText(/Use my location/)).toBeNull()
    expect(screen.queryByText(/Near me/)).toBeNull()
  })

  it('opens the full cuisine sidebar from View All, filters and navigates', () => {
    mockFacets.mockReturnValue({
      data: {
        cuisines: [
          { key: 'seafood', label: 'Seafood', count: 5, image: 'https://cdn.example/seafood.jpg', filter: { cuisine: 'seafood' } },
          { key: 'ghanaian', label: 'Ghanaian', count: 13, image: null, filter: { cuisine: 'ghanaian' } },
          { key: 'italian', label: 'Italian', count: 8, image: null, filter: { cuisine: 'italian' } },
        ],
        regions: [
          { key: 'Greater Accra', label: 'Greater Accra', city: 'Accra', count: 22, image: null, filter: { region: 'Greater Accra' } },
        ],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useRestaurantFacets>)
    renderPage('/restaurants')

    const cuisineSection = railSection('Explore by Cuisine')
    fireEvent.click(within(cuisineSection).getByRole('button', { name: 'View All' }))

    const dialog = screen.getByRole('dialog', { name: 'Explore by Cuisine' })
    expect(within(dialog).getByRole('button', { name: /Seafood/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Ghanaian/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Italian/ })).toBeInTheDocument()

    const search = within(dialog).getByRole('textbox', { name: 'Search cuisines...' })
    fireEvent.change(search, { target: { value: 'ital' } })
    expect(within(dialog).getByRole('button', { name: /Italian/ })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Seafood/ })).not.toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: /Italian/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?cuisine=italian')
  })

  it('opens the full region sidebar from View All, filters by city and closes', async () => {
    mockFacets.mockReturnValue({
      data: {
        cuisines: [
          { key: 'seafood', label: 'Seafood', count: 5, image: null, filter: { cuisine: 'seafood' } },
        ],
        regions: [
          { key: 'Greater Accra', label: 'Greater Accra', city: 'Accra', count: 22, image: null, filter: { region: 'Greater Accra' } },
          { key: 'Ashanti', label: 'Ashanti', city: 'Kumasi', count: 9, image: null, filter: { region: 'Ashanti' } },
        ],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useRestaurantFacets>)
    renderPage('/restaurants')

    const regionSection = railSection('Explore Restaurants by Region')
    fireEvent.click(within(regionSection).getByRole('button', { name: 'View All' }))

    const dialog = screen.getByRole('dialog', { name: 'Explore Restaurants by Region' })
    expect(within(dialog).getByText('Accra · 22 restaurants')).toBeInTheDocument()
    expect(within(dialog).getByText('Kumasi · 9 restaurants')).toBeInTheDocument()

    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Search regions or cities...' }), {
      target: { value: 'kumasi' },
    })
    expect(within(dialog).getByRole('button', { name: /Ashanti/ })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Greater Accra/ })).not.toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    fireEvent.click(within(regionSection).getByRole('button', { name: 'View All' }))
    const reopened = screen.getByRole('dialog', { name: 'Explore Restaurants by Region' })
    fireEvent.click(within(reopened).getByRole('button', { name: /Ashanti/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?region=Ashanti')
  })

  it('presents diner reviews in a tours-style stats rail with a read-more modal', () => {
    const originalScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight')
    const originalClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, value: 300 })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 60 })

    try {
      uniqueVenuesPerQuery()
      renderPage('/restaurants')

      const reviews = railSection('What Diners Are Saying')
      expect(within(reviews).getByRole('link', { name: 'View All' })).toHaveAttribute(
        'href',
        '/restaurants?sort=reviews',
      )
      expect(within(reviews).getByText(/From/)).toHaveTextContent('From 24 reviews')

      const readMore = within(reviews).getAllByRole('button', { name: 'Read more' })[0]
      fireEvent.click(readMore)

      const dialog = screen.getByRole('dialog', { name: 'Review of Buka Restaurant' })
      expect(
        within(dialog).getByText('The jollof arrived smoky and the service was quick even on a busy Friday evening.'),
      ).toBeInTheDocument()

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
})

describe('RestaurantsPage results', () => {
  it('keeps the results layout and offers the vertical switch without a hero', () => {
    const { container } = renderPage('/restaurants?city=Accra')

    expect(container.querySelector('.hero')).not.toBeInTheDocument()
    expect(container.querySelector('.cat-layout')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('href', '/tours')
  })

  it('opens the all-restaurants browse view with browse-mode tabs', () => {
    renderPage('/restaurants?view=all')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Restaurants in Ghana')
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Home/Restaurants')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('href', '/tours')
    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('href', '/places?view=all')
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('href', '/restaurants?view=all')
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('aria-current', 'page')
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

    const inputs = container.querySelectorAll('input#restaurant-search-input')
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

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?view=all')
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

  it('removes a filter from the sidebar without losing the others', () => {
    renderPage('/restaurants?city=Accra&cuisine=Ghanaian')

    const filters = screen.getByRole('complementary', { name: 'Restaurant filters' })
    const cityGroup = within(filters).getByRole('group', { name: 'City' })
    fireEvent.click(within(cityGroup).getByRole('button', { name: 'All cities' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?cuisine=Ghanaian')
  })

  it('toggles dietary filters without losing existing filters', () => {
    renderPage('/restaurants?city=Accra')

    const dietary = screen.getByRole('group', { name: 'Dietary needs' })
    fireEvent.click(within(dietary).getByRole('button', { name: 'Vegetarian' }))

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

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?view=all')
  })

  it('reveals filters on small screens in the shared drawer', () => {
    renderPage('/restaurants?city=Accra')

    expect(screen.getByRole('complementary', { name: 'Restaurant filters' })).toHaveAttribute(
      'data-lenis-prevent',
    )

    const toggle = screen.getByRole('button', { name: /^Filters/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const drawer = screen.getByRole('dialog', { name: 'Filters' })
    expect(drawer.querySelector('[data-lenis-prevent]')).not.toBeNull()
  })
})
