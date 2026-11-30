import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LocationSearchProvider } from '../context/LocationSearchContext'
import { RestaurantViewHistoryProvider } from '../context/RestaurantViewHistoryContext'
import RestaurantsPage from './RestaurantsPage'

vi.mock('../components/SEO', () => ({ default: () => null }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../components/Hero', () => ({ default: () => <div data-testid="hero" /> }))

const emptyPage = {
  data: { pages: [{ venues: [], pagination: { hasMore: false, nextCursor: null, limit: 12 } }] },
  isPending: false,
  isError: false,
  refetch: vi.fn(),
}

vi.mock('../hooks/useRestaurantVenues', () => ({
  useRestaurantVenues: () => emptyPage,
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
    useRecommendedRestaurants: () => emptyRanked,
    useLikelyToBookOutRestaurants: () => emptyRanked,
    useSpecialOfferRestaurants: () => emptyRanked,
    useRestaurantSectionIds: () => ({ data: undefined, isPending: false, isError: false }),
  }
})

vi.mock('../hooks/useRecentRestaurantReviews', () => ({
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
      'Recommended For You',
      'Popular Restaurants',
      'Top Rated',
      'Likely To Book Out',
      'Special Offers',
      'New Listings',
      'Top Restaurants in Accra',
      'What Diners Are Saying',
    ]

    for (const heading of headings) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy()
    }

    expect(screen.getByText(/not live table availability/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Use my location' })).toBeTruthy()
  })
})
