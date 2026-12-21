import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LocationSearchProvider } from '../context/LocationSearchContext'
import { RestaurantViewHistoryProvider } from '../context/RestaurantViewHistoryContext'
import RestaurantsPage from './RestaurantsPage'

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
vi.mock('../components/Hero', () => ({ default: () => <div data-testid="hero" /> }))

function venue(n: number) {
  return {
    id: `v${n}`,
    slug: `venue-${n}`,
    name: `Venue ${n}`,
    city: 'Accra',
    region: 'Greater Accra',
    country: 'Ghana',
    neighbourhood: null,
    addressLine: null,
    cuisines: ['Ghanaian', 'Seafood', 'Grill', 'Bar', 'Cafe'],
    dietary: [],
    priceBand: 4,
    amenities: ['waterfront', 'private-dining', 'full-bar', 'outdoor-seating'],
    coverPhoto: null,
    photos: [],
    rating: 4.8,
    reviewCount: 12,
    recentRating: null,
    recentReviewCount: 0,
    external: null,
    verifiedReviewCount: 0,
    rank: null,
    featured: false,
    displayOrder: 0,
    highDemand: true,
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
  }
}

// One fresh venue per query: the homepage de-duplicates across rails, so a
// single shared venue would leave every rail after the first one empty. Each
// venue answers its own query's filters so the rail receipts pass.
let venueCounter = 0
vi.mock('../hooks/useRestaurantVenues', () => ({
  useRestaurantVenues: (filters?: { priceBand?: number | number[]; cuisine?: string | string[] }) => {
    const bands = filters?.priceBand ?? [4]
    const row = {
      ...venue(++venueCounter),
      priceBand: Array.isArray(bands) ? bands[0] : bands,
      cuisines: [
        ...(filters?.cuisine ? (Array.isArray(filters.cuisine) ? filters.cuisine : [filters.cuisine]) : []),
        'Ghanaian',
        'Seafood',
        'Grill',
        'Bar',
        'Cafe',
      ],
    }
    return {
      data: {
        pages: [
          { venues: [row], pagination: { hasMore: false, nextCursor: null, limit: 12 } },
        ],
      },
      isLoading: false,
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    }
  },
  useRestaurantVenueHistoryQueries: () => [],
}))

vi.mock('../hooks/useRestaurantHomepage', () => {
  const emptyRanked = {
    data: [],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }
  return {
    isRestaurantHomepageSection: () => false,
    useRestaurantMoods: () => ({ data: [], isLoading: false }),
    useRecommendedRestaurants: () => emptyRanked,
    useLikelyToBookOutRestaurants: () => emptyRanked,
    useSpecialOfferRestaurants: () => emptyRanked,
    useRestaurantSectionIds: () => ({ data: undefined, isPending: false, isError: false }),
    useRestaurantHomeRails: () => ({
      data: {
        rails: {
          nearby: [venue(++venueCounter)],
          topRated: [venue(++venueCounter)],
          ghanaian: [venue(++venueCounter)],
          trending: [venue(++venueCounter)],
          waterfront: [venue(++venueCounter)],
          fineDining: [venue(++venueCounter)],
          brunch: [venue(++venueCounter)],
          dateNight: [venue(++venueCounter)],
          seafood: [venue(++venueCounter)],
          budget: [venue(++venueCounter)],
          bars: [venue(++venueCounter)],
          offers: [venue(++venueCounter)],
        },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useRestaurantFacets: () => ({
      data: {
        cuisines: [
          { key: 'seafood', label: 'Seafood', count: 5, image: null, filter: { cuisine: 'seafood' } },
        ],
        regions: [
          { key: 'Greater Accra', label: 'Greater Accra', city: 'Accra', count: 22, image: null, filter: { region: 'Greater Accra' } },
        ],
      },
      isLoading: false,
    }),
  }
})

vi.mock('../hooks/useNearbyPlace', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/useNearbyPlace')>()),
  useNearbyPlace: () => ({
    city: 'Accra',
    nearMe: false,
    position: { lat: 5.6037, lng: -0.187 },
  }),
}))

vi.mock('../hooks/useRecentRestaurantReviews', () => ({
  mixRecentReviews: (rows: unknown[]) => rows,
  useRecentRestaurantReviews: () => ({
    data: {
      pages: [
        {
          reviews: [],
          stats: { averageRating: null, totalReviews: 0 },
          pagination: { hasMore: false, nextCursor: null, limit: 6 },
        },
      ],
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

describe('RestaurantsPage homepage', () => {
  it('renders every prototype section', () => {
    render(
      <MemoryRouter initialEntries={['/restaurants']}>
        <LocationSearchProvider>
          <RestaurantViewHistoryProvider>
            <RestaurantsPage />
          </RestaurantViewHistoryProvider>
        </LocationSearchProvider>
      </MemoryRouter>,
    )

    const headings = [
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
    ]

    for (const heading of headings) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy()
    }

    expect(screen.queryByRole('combobox', { name: 'Showing' })).toBeNull()
    expect(screen.queryByRole('button', { name: /location/i })).toBeNull()
  })
})
