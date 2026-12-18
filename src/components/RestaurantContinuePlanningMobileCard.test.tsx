import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import RestaurantContinuePlanningMobileCard from './RestaurantContinuePlanningMobileCard'
import { trackRestaurantClick } from '../lib/analytics'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'

vi.mock('./shared/OptimizedImage', () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ''} />,
}))

vi.mock('../lib/analytics', () => ({
  trackRestaurantClick: vi.fn(),
}))

const venue: RestaurantVenue = {
  id: 'v1',
  slug: 'the-place',
  name: 'The Place',
  city: 'Accra',
  region: 'Greater Accra',
  country: 'Ghana',
  neighbourhood: 'Osu',
  addressLine: null,
  listingGroup: 'Cuisine Restaurants',
  primaryCategory: 'Multi-Cuisine Restaurants',
  venueType: 'Multi-Cuisine Restaurant',
  cuisines: ['Ghanaian', 'Seafood', 'West African'],
  dietary: ['vegetarian', 'vegan'],
  priceBand: 2,
  amenities: ['Outdoor seating'],
  coverPhoto: 'https://images.example.com/cover.jpg',
  photos: ['https://images.example.com/second.jpg'],
  rating: 4.6,
  reviewCount: 42,
  recentRating: 4.7,
  recentReviewCount: 12,
  external: { source: 'GOOGLE', rating: 4.4, reviewCount: 80 },
  verifiedReviewCount: 3,
  rank: { position: 4, of: 120 },
  featured: true,
  displayOrder: 0,
  highDemand: true,
  offers: [
    {
      id: 'offer-1',
      title: '20% off lunch',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      promoCode: null,
      endsAt: null,
    },
  ],
}

function renderCard(overrides: Partial<RestaurantVenue> = {}) {
  return render(
    <MemoryRouter>
      <RestaurantContinuePlanningMobileCard venue={{ ...venue, ...overrides }} />
    </MemoryRouter>,
  )
}

const mockTrackClick = vi.mocked(trackRestaurantClick)

beforeEach(() => {
  mockTrackClick.mockClear()
})

describe('RestaurantContinuePlanningMobileCard', () => {
  it('keeps the real restaurant tag set on the compact mobile card', () => {
    const { container } = renderCard()

    expect(container.querySelector('.tour-card.tour-card-clean')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'The Place' })).toHaveAttribute(
      'href',
      '/restaurants/the-place',
    )

    // Image tags: live offer wins over the demand/featured pills.
    expect(screen.getByText('Special Offer')).toBeInTheDocument()
    expect(screen.getByText('Multi-cuisine')).toBeInTheDocument()
    expect(document.querySelector('.tour-card-image .restaurant-type-badge')?.textContent?.trim()).toBe('Multi-cuisine')

    // Body tags mirror the standard restaurant card.
    expect(screen.getByText('#4')).toBeInTheDocument()
    expect(screen.getByText('Ghanaian')).toBeInTheDocument()
    expect(screen.getByText('Seafood')).toBeInTheDocument()
    expect(screen.getByText('West African')).toBeInTheDocument()
    expect(screen.getByText('Vegetarian')).toBeInTheDocument()
    expect(screen.getByText('Vegan')).toBeInTheDocument()
    expect(screen.getByText('Outdoor seating')).toBeInTheDocument()
    expect(screen.getByText('3 verified')).toBeInTheDocument()
    expect(screen.getByText('20% off lunch')).toBeInTheDocument()
    expect(screen.getByText('Google 4.4 · 80 external reviews')).toBeInTheDocument()
    expect(screen.getByText('4.6')).toBeInTheDocument()
    expect(screen.getByText('(42)')).toBeInTheDocument()

    // Restaurant cards still carry no price and no wishlist heart.
    expect(screen.queryByText(/from/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /wishlist/i })).not.toBeInTheDocument()
  })

  it('falls back to the high-demand tag with its existing tooltip', () => {
    renderCard({ offers: [], highDemand: true })

    const tag = screen.getByText('Most visited')
    expect(tag).toHaveAttribute(
      'title',
      'Based on recent diner interest on TravioGhana.',
    )
    expect(screen.queryByText('Special Offer')).not.toBeInTheDocument()
  })

  it('shows the featured pill only when there is no offer or demand signal', () => {
    renderCard({ offers: [], highDemand: false, featured: true })

    expect(screen.getByText('Featured')).toBeInTheDocument()
  })
})
