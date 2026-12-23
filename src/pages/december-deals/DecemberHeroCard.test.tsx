import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import type { TourCardData, SpecialOfferData } from '../../hooks/useExpeditionTours'
import { HERO_TOUR_IDS } from '../../lib/decemberDeals'

const mocks = vi.hoisted(() => ({
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
  isInWishlist: vi.fn(() => false),
  toastSuccess: vi.fn(),
}))

vi.mock('../../context/WishlistContext', () => ({
  useWishlist: () => ({
    isInWishlist: mocks.isInWishlist,
    addToWishlist: mocks.addToWishlist,
    removeFromWishlist: mocks.removeFromWishlist,
  }),
  toWishlistItem: (tour: { id?: string; title: string }) => ({
    id: tour.id ?? 'wish-id',
    title: tour.title,
  }),
}))

vi.mock('../../hooks/useExternalReviews', () => ({
  useCombinedTourStats: () => ({ rating: 4.8, reviewCount: 821 }),
}))

vi.mock('../../contexts/CurrencyContext', () => ({
  useCurrency: () => ({
    currency: { code: 'USD', symbol: '$' },
    convertPrice: (value: number) => value,
    formatPrice: (value: number) => `$${Math.round(value)}`,
    loading: false,
  }),
}))

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess },
}))

vi.mock('../../i18n/config', () => ({
  default: { t: (key: string) => key },
}))

import DecemberHeroCard from './DecemberHeroCard'

const offer: SpecialOfferData = {
  id: 'offer-1',
  name: 'December Sale',
  offerType: 'LIMITED_TIME',
  discountType: 'PERCENTAGE',
  discountPercentage: 20,
  fixedDiscountValue: null,
  startDate: '2020-01-01T00:00:00.000Z',
  endDate: '2099-01-01T00:00:00.000Z',
  promoCode: null,
  timeSlotMode: 'ALL_DAYS',
  specificWeekdays: [],
  capacityType: 'UNLIMITED',
  maxSpots: null,
  spotsSold: 0,
  minQuantity: null,
  minSpendAmount: null,
  maxRedemptionsPerCustomer: null,
  stackable: false,
  earlyBirdAdvanceDays: null,
  lastMinuteWindowHours: null,
  targets: [],
}

function makeTour(overrides: Partial<TourCardData> = {}): TourCardData {
  return {
    id: 'tour-hero-1',
    title: 'Cape Coast Castle, Elmina Castle & Kakum National Park Tour',
    category: 'tour',
    duration: '11 hours',
    features: 'Guide · Lunch',
    price: '$90',
    priceValue: 90,
    rating: '4.8',
    reviews: 120,
    location: 'Cape Coast, Ghana',
    image: 'https://example.com/cape-coast.jpg',
    source: 'expedition-go',
    slug: 'cape-coast-castle-elmina-castle-kakum-national-park-tour',
    specialOffers: [offer],
    ...overrides,
  }
}

let openSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  mocks.addToWishlist.mockClear()
  mocks.removeFromWishlist.mockClear()
  mocks.toastSuccess.mockClear()
  mocks.isInWishlist.mockReturnValue(false)
  openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
})

afterEach(() => {
  cleanup()
  openSpy.mockRestore()
  vi.restoreAllMocks()
})

describe('DecemberHeroCard', () => {
  it('keeps the golden pulse on December Deals hero cards during the campaign', () => {
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-16T12:00:00.000Z').getTime())
    try {
      const { container } = render(
        <DecemberHeroCard
          tour={makeTour({ id: HERO_TOUR_IDS[1] })}
          label="Accra City Tour"
          index={1}
        />,
      )
      const card = container.querySelector('.dh-card') as HTMLElement
      expect(card).toHaveClass('hero-tour-pulse-card')
      expect(card.style.getPropertyValue('--hero-pulse-delay')).toBe('0.45s')

      const nonHero = render(<DecemberHeroCard tour={makeTour()} label="Other" index={0} />)
      expect(nonHero.container.querySelector('.dh-card')).not.toHaveClass('hero-tour-pulse-card')
    } finally {
      nowSpy.mockRestore()
    }
  })

  it('renders the editorial label, sale price, strike-through and computed discount', () => {
    render(<DecemberHeroCard tour={makeTour()} label="Cape Coast & Kakum" index={0} />)

    expect(screen.getByText('01')).toBeInTheDocument()
    expect(screen.getByText('Cape Coast & Kakum')).toBeInTheDocument()
    expect(screen.getByText('−20%')).toBeInTheDocument()
    expect(screen.getByText('$72')).toBeInTheDocument()
    expect(screen.getByText('$90')).toBeInTheDocument()
    expect(screen.getByText('11 hours')).toBeInTheDocument()
    expect(screen.getByText('4.8')).toBeInTheDocument()
    expect(screen.getByText('(821)')).toBeInTheDocument()
  })

  it('keeps a real crawlable title link opening the tour in a new tab', () => {
    render(<DecemberHeroCard tour={makeTour()} label="Cape Coast & Kakum" index={0} />)

    const link = screen.getByRole('link', { name: makeTour().title })
    expect(link).toHaveAttribute(
      'href',
      '/tour/tour-hero-1/cape-coast-castle-elmina-castle-kakum-national-park-tour',
    )
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener')
  })

  it('opens the tour when the card is clicked', () => {
    const { container } = render(
      <DecemberHeroCard tour={makeTour()} label="Cape Coast & Kakum" index={0} />,
    )
    fireEvent.click(container.querySelector('.dh-card')!)

    expect(openSpy).toHaveBeenCalledWith(
      '/tour/tour-hero-1/cape-coast-castle-elmina-castle-kakum-national-park-tour',
      '_blank',
      'noopener',
    )
  })

  it('adds to the wishlist without navigating', () => {
    render(<DecemberHeroCard tour={makeTour()} label="Cape Coast & Kakum" index={0} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add to wishlist' }))

    expect(mocks.addToWishlist).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tour-hero-1' }),
    )
    expect(openSpy).not.toHaveBeenCalled()
    expect(mocks.toastSuccess).toHaveBeenCalled()
  })

  it('shows the active green heart state and removes from the wishlist', () => {
    mocks.isInWishlist.mockReturnValue(true)
    render(<DecemberHeroCard tour={makeTour()} label="Cape Coast & Kakum" index={0} />)

    const button = screen.getByRole('button', { name: 'Remove from wishlist' })
    expect(button).toHaveClass('is-active')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button.querySelector('svg')).toHaveAttribute('fill', 'currentColor')

    fireEvent.click(button)
    expect(mocks.removeFromWishlist).toHaveBeenCalledWith('tour-hero-1')
    expect(openSpy).not.toHaveBeenCalled()

    const css = readFileSync(
      resolve(process.cwd(), 'src/pages/december-deals/DecemberHeroCard.css'),
      'utf8',
    )
    expect(css).toMatch(/\.dh-wishlist\.is-active\s*\{[^}]*color:\s*#179237/i)
  })

  it('keeps the December Deals combo sale price for a hero tour whose single payload is standard', () => {
    render(
      <DecemberHeroCard
        tour={makeTour({
          id: HERO_TOUR_IDS[0],
          price: '$80',
          priceValue: 80,
          specialOffers: [],
        })}
        label="Cape Coast & Kakum"
        index={0}
        comboPricing={{
          standardAdultPrice: 80,
          comboAdultPrice: 70,
          originalAdultPrice: 90,
          comboDiscountPercentage: 22,
        }}
      />,
    )

    expect(screen.getByText('−22%')).toBeInTheDocument()
    expect(screen.getByText('$70')).toBeInTheDocument()
    expect(screen.getByText('$90')).toBeInTheDocument()
  })

  it('shows the full price with no sale badge when there is no active offer', () => {
    render(
      <DecemberHeroCard
        tour={makeTour({ specialOffers: [], priceValue: 100, price: '$100' })}
        label="Boti Falls & Aburi"
        index={3}
      />,
    )

    expect(screen.queryByText(/−\d+%/)).toBeNull()
    expect(screen.getByText('$100')).toBeInTheDocument()
    expect(screen.getByText('04')).toBeInTheDocument()
  })
})
