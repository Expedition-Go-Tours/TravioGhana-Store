import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import RestaurantCard from './RestaurantCard'
import { trackRestaurantClick } from '../lib/analytics'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'

vi.mock('./shared/OptimizedImage', () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ''} />,
}))

vi.mock('../lib/analytics', () => ({
  trackRestaurantClick: vi.fn(),
}))

// Keep the real toRestaurantWishlistItem (the snapshot shape is the contract);
// only the context hook is stubbed so the heart can be driven per test.
const wishlistState = vi.hoisted(() => ({
  ids: new Set<string>(),
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
}))

vi.mock('../context/WishlistContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../context/WishlistContext')>()
  return {
    ...actual,
    useWishlist: () => ({
      isInWishlist: (id: string) => wishlistState.ids.has(id),
      addToWishlist: wishlistState.addToWishlist,
      removeFromWishlist: wishlistState.removeFromWishlist,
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
  dietary: ['vegetarian'],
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

function renderCard(props: { section?: string; position?: number } = {}) {
  return render(
    <MemoryRouter>
      <RestaurantCard venue={venue} {...props} />
    </MemoryRouter>,
  )
}

const mockTrackClick = vi.mocked(trackRestaurantClick)

beforeEach(() => {
  mockTrackClick.mockClear()
  wishlistState.ids.clear()
  wishlistState.addToWishlist.mockClear()
  wishlistState.removeFromWishlist.mockClear()
})

describe('RestaurantCard', () => {
  it('uses the stays-card surface with a crawlable restaurant link', () => {
    const { container } = renderCard()

    expect(container.querySelector('.tour-card.stay-card.restaurant-card')).toBeTruthy()
    expect(container.querySelector('.stay-card__features')).toBeTruthy()
    expect(container.querySelector('.stay-card__footer')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'The Place' })).toHaveAttribute(
      'href',
      '/restaurants/the-place',
    )
    expect(container.querySelector('.tour-card-image-type-badge')?.textContent).toContain('Ghanaian')
  })

  it('caps the photo dots at five and slides the window with the active image', () => {
    const photos = Array.from({ length: 11 }, (_, index) => `https://images.example.com/${index}.jpg`)
    const { container } = render(
      <MemoryRouter>
        <RestaurantCard venue={{ ...venue, offers: [], photos, featured: false, highDemand: false }} />
      </MemoryRouter>,
    )

    expect(container.querySelectorAll('.tour-card-dot')).toHaveLength(5)

    const next = screen.getByRole('button', { name: 'Next photo' })
    for (let index = 0; index < 7; index += 1) fireEvent.click(next)

    const active = container.querySelector('.tour-card-dot-active')
    expect(active).toBeTruthy()
    expect(active?.getAttribute('aria-label')).toBe('Go to photo 8')
    expect(container.querySelectorAll('.tour-card-dot')).toHaveLength(5)
  })

  it('prioritises a live offer over the demand badge', () => {
    renderCard()

    const badge = screen.getByText('Special Offer')
    expect(badge).toBeTruthy()
    expect(badge).toHaveAttribute('title', '20% off lunch')
    expect(screen.queryByText('Likely to book out')).toBeNull()
  })

  it('shows the demand badge with an honest explanation when there is no offer', () => {
    render(
      <MemoryRouter>
        <RestaurantCard venue={{ ...venue, offers: [] }} />
      </MemoryRouter>,
    )

    const badge = screen.getByText('Likely to book out')
    expect(badge).toBeTruthy()
    expect(badge).toHaveAttribute(
      'title',
      'Based on recent Travio diner interest, not live table availability.',
    )
  })

  it('saves the venue from the heart, same button class as tour cards', () => {
    renderCard()

    const heart = screen.getByRole('button', { name: 'Add to wishlist' })
    expect(heart.className).toContain('tour-card-wishlist')
    fireEvent.click(heart)
    expect(wishlistState.addToWishlist).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'restaurant', venueId: 'v1', id: 'v1' }),
    )
  })

  it('removes from the wishlist when the heart is already filled', () => {
    wishlistState.ids.add('v1')
    renderCard()

    const heart = screen.getByRole('button', { name: 'Remove from wishlist' })
    expect(heart.className).toContain('wishlist-active')
    fireEvent.click(heart)
    expect(wishlistState.removeFromWishlist).toHaveBeenCalledWith('v1')
  })

  it('does not activate the card when the heart is clicked', () => {
    renderCard()

    fireEvent.click(screen.getByRole('button', { name: 'Add to wishlist' }))
    expect(mockTrackClick).not.toHaveBeenCalled()
    expect(wishlistState.addToWishlist).toHaveBeenCalledTimes(1)
  })

  it('tracks one restaurant click when the title link is activated', () => {
    renderCard({ section: 'recommended', position: 2 })

    fireEvent.click(screen.getByRole('link', { name: 'The Place' }))

    expect(mockTrackClick).toHaveBeenCalledOnce()
    expect(mockTrackClick).toHaveBeenCalledWith(
      'v1',
      'recommended',
      2,
      'Ghanaian',
      'Accra',
    )
  })
})

describe('RestaurantCard (stays surface)', () => {
  it('caps the highlight pills at three', () => {
    const manyHighlights: RestaurantVenue = {
      ...venue,
      offers: [],
      dietary: ['vegetarian', 'vegan'],
      amenities: ['Outdoor seating', 'Reservations', 'Live music'],
    }
    const { container } = render(
      <MemoryRouter>
        <RestaurantCard venue={manyHighlights} />
      </MemoryRouter>,
    )

    expect(container.querySelectorAll('.stay-card__feature')).toHaveLength(3)
    expect(screen.getByText('Vegetarian')).toBeTruthy()
  })

  it('shows the rating but no price band in the footer', () => {
    const { container } = renderCard()

    expect(container.querySelector('.tour-card-rating-value')?.textContent).toBe('4.6')
    expect(screen.getByText('(42)')).toBeTruthy()
    // The band came from an external listing's price *bucket*, not the venue's
    // own menu, and read as a real price next to the rating. Removed on request;
    // the fixture still carries `priceBand: 2`, so this proves it stays hidden.
    expect(container.querySelector('.restaurant-card__price-value')).toBeNull()
    expect(container.querySelector('.stay-card__price')).toBeNull()
  })

  it('keeps the external review feed on the detail page, not the card', () => {
    const { container } = renderCard()

    expect(container.textContent).not.toContain('Google 4.4')
    expect(container.textContent).not.toContain('3 verified')
  })
})
