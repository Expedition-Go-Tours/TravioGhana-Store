import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { HERO_TOUR_IDS, heroTourPulseDelay } from '../lib/decemberDeals'

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../context/WishlistContext', () => ({
  useWishlist: () => ({ isInWishlist: () => false, addToWishlist: vi.fn(), removeFromWishlist: vi.fn() }),
  toWishlistItem: () => ({ id: 'wishlist-test' }),
}))
vi.mock('../context/SellOutContext', () => ({
  useSellOutContext: () => ({ isLikelyToSellOut: () => false }),
}))
vi.mock('../hooks/useExternalReviews', () => ({
  useCombinedTourStats: () => ({ rating: 5, reviewCount: 12, externalCount: 0 }),
}))
vi.mock('./FormattedPrice', () => ({
  default: ({ value }: { value?: string }) => <span data-testid="price">{value}</span>,
}))

import TourCard from './TourCard'

const baseProps: ComponentProps<typeof TourCard> = {
  id: 'non-hero-tour',
  title: 'Accra City Tour',
  slug: 'accra-city-tour',
  category: 'Day Tour',
  duration: '8 hours',
  features: 'Guide, Lunch',
  price: '$120',
  rating: '4.8',
  reviews: 42,
  location: 'Accra',
  image: 'https://example.com/photo.jpg',
  imageClean: true,
  hideFeatures: true,
}

describe('TourCard hero-tour pulse', () => {
  beforeAll(() => {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
  })

  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-16T12:00:00.000Z').getTime())
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('marks each hero tour card with its staggered golden pulse delay', () => {
    for (const id of HERO_TOUR_IDS) {
      const { container, unmount } = render(<TourCard {...baseProps} id={id} />)
      const card = container.querySelector('.tour-card') as HTMLElement
      expect(card).toHaveClass('hero-tour-pulse-card')
      expect(card.style.getPropertyValue('--hero-pulse-delay')).toBe(heroTourPulseDelay(id))
      unmount()
    }
  })

  it('leaves non-hero tour cards without the pulse class', () => {
    const { container } = render(<TourCard {...baseProps} />)
    const card = container.querySelector('.tour-card') as HTMLElement
    expect(card).not.toHaveClass('hero-tour-pulse-card')
    expect(card.style.getPropertyValue('--hero-pulse-delay')).toBe('')
  })

  it('stops pulsing hero cards after the campaign ends', () => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2027-01-11T00:00:01.000Z').getTime())
    const { container } = render(<TourCard {...baseProps} id={HERO_TOUR_IDS[0]} />)
    const card = container.querySelector('.tour-card') as HTMLElement
    expect(card).not.toHaveClass('hero-tour-pulse-card')
  })
})
