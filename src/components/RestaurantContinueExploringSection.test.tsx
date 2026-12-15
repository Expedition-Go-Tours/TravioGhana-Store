import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  RestaurantViewHistoryProvider,
  useRestaurantViewHistory,
} from '../context/RestaurantViewHistoryContext'
import { resetPendingWrites } from '../lib/consentGatedStorage'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import RestaurantContinueExploringSection from './RestaurantContinueExploringSection'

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

const venue: RestaurantVenue = {
  id: 'v1',
  slug: 'the-place',
  name: 'The Place',
  city: 'Accra',
  region: 'Greater Accra',
  country: 'Ghana',
  neighbourhood: 'Osu',
  addressLine: null,
  cuisines: ['Ghanaian', 'Seafood'],
  dietary: [],
  priceBand: 2,
  amenities: [],
  coverPhoto: null,
  photos: [],
  rating: 4.8,
  reviewCount: 42,
  recentRating: null,
  recentReviewCount: 0,
  external: { source: 'GOOGLE', rating: 4.7, reviewCount: 80 },
  verifiedReviewCount: 0,
  rank: null,
  featured: true,
  displayOrder: 0,
  highDemand: false,
  offers: [],
}

function SeedViewed() {
  const { addViewedRestaurant } = useRestaurantViewHistory()
  useEffect(() => {
    addViewedRestaurant(venue)
  }, [addViewedRestaurant])
  return null
}

function renderSection(seed = false) {
  return render(
    <MemoryRouter>
      <RestaurantViewHistoryProvider>
        {seed && <SeedViewed />}
        <RestaurantContinueExploringSection />
      </RestaurantViewHistoryProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  resetPendingWrites()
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
})

describe('RestaurantContinueExploringSection', () => {
  it('stays hidden with no viewed restaurants', () => {
    renderSection()

    expect(screen.queryByRole('heading', { name: 'Continue Exploring' })).toBeNull()
  })

  it('renders a viewed restaurant as a horizontal card with badges and no price', async () => {
    renderSection(true)

    const heading = await screen.findByRole('heading', { name: 'Continue Exploring' })
    const section = heading.closest('section') as HTMLElement
    expect(within(section).getByText('Recently viewed')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'The Place' })).toHaveAttribute(
      'href',
      '/restaurants/the-place',
    )
    expect(within(section).getByText('Ghanaian')).toBeInTheDocument()
    expect(within(section).getByText('Featured')).toBeInTheDocument()
    expect(within(section).getByText('Top rated')).toBeInTheDocument()
    expect(within(section).getByText('View restaurant')).toBeInTheDocument()
    expect(within(section).queryByText(/From \$/)).toBeNull()
  })
})
