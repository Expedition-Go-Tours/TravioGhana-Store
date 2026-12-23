import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TourDetailData, SpecialOfferData } from '../../hooks/useExpeditionTours'
import { HERO_TOUR_IDS } from '../../lib/decemberDeals'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: string | { defaultValue?: string }) => {
      if (typeof options === 'string') return options
      return options?.defaultValue ?? key
    },
  }),
}))

vi.mock('../../contexts/CurrencyContext', () => ({
  useCurrency: () => ({
    currency: { code: 'USD', symbol: '$' },
    convertPrice: (n: number) => n,
    formatPrice: (n: number) => `$${Math.round(n)}`,
  }),
}))

// Keeps the idle Book-Now transition warm-up (and its map/lottie imports) out
// of the test run — the badge only needs a plain render.
vi.mock('../../lib/perfProfile', () => ({ shouldIdlePrefetch: () => false }))

import BookingWidget from './BookingWidget'

function makeTour(overrides: Partial<TourDetailData> = {}): TourDetailData {
  return {
    id: 'tour-1',
    title: 'Cape Coast Castle, Elmina Castle & Kakum National Park Tour',
    price: 90,
    scheduleType: 'operatingHours',
    travelerPricing: [{ label: 'Adult', price: 90, minAge: null, maxAge: null }],
    ...overrides,
  } as unknown as TourDetailData
}

const liveOffer: SpecialOfferData = {
  id: 'offer-1',
  name: 'Early bird',
  offerType: 'EARLY_BIRD',
  discountType: 'PERCENTAGE',
  discountPercentage: 10,
  fixedDiscountValue: null,
  startDate: null,
  endDate: null,
  promoCode: null,
  timeSlotMode: 'ALL_DAYS',
  specificWeekdays: [],
  capacityType: 'UNLIMITED',
  maxSpots: null,
  spotsSold: null,
  minQuantity: null,
  minSpendAmount: null,
  maxRedemptionsPerCustomer: null,
  stackable: false,
  earlyBirdAdvanceDays: null,
  lastMinuteWindowHours: null,
  targets: [],
}

function renderWidget(tour: TourDetailData) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <BookingWidget tour={tour} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/**
 * The "Best price" pill is a signal, so it may only render while the tour
 * actually carries a live supplier offer — the same rule as the "Special
 * Offer" tag on the tour cards (including the stale/expired offer guard).
 */
describe('BookingWidget "Best price" pill', () => {
  beforeEach(() => {
    cleanup()
  })

  it('raises the pill when the tour carries a live special offer', () => {
    renderWidget(makeTour({ specialOffers: [liveOffer] }))

    expect(screen.getByText('Best price')).toBeInTheDocument()
  })

  it('hides the pill when the only offer has expired', () => {
    renderWidget(makeTour({
      specialOffers: [{ ...liveOffer, id: 'offer-2', endDate: '2020-01-01T00:00:00.000Z' }],
    }))

    expect(screen.queryByText('Best price')).toBeNull()
  })

  it('hides the pill when the tour has no offers', () => {
    renderWidget(makeTour())

    expect(screen.queryByText('Best price')).toBeNull()
  })

  it('shows standard single pricing and hides stale combo offers for a hero tour', () => {
    const { container } = renderWidget(makeTour({
      id: HERO_TOUR_IDS[0],
      price: 90,
      travelerPricing: [{ label: 'Adult', price: 90, minAge: null, maxAge: null }],
      specialOffers: [liveOffer],
    }))

    expect(screen.queryByText('Best price')).toBeNull()
    expect(container.querySelector('.booking-price-amount--promo')).toBeNull()
    expect(container.querySelector('.booking-price-amount--strike')).toBeNull()
    expect(container.querySelector('.booking-total-amount')?.textContent).toBe('$160')
  })
})

/**
 * The pre-quote estimate must include the same supplier offer the API applies.
 * Cape Coast regression: two adults showed a $79.20/Adult headline but a raw
 * $180 estimate, and dropping to one adult estimated $90 instead of $79.20.
 */
describe('BookingWidget live estimate with a supplier offer', () => {
  beforeEach(() => {
    cleanup()
  })

  it('keeps the offer applied when the party drops from two adults to one', () => {
    const { container } = renderWidget(makeTour({ specialOffers: [liveOffer] }))
    const total = () => container.querySelector('.booking-total-amount')?.textContent

    // 2 × $90 less the 10% offer.
    expect(total()).toBe('$162')

    fireEvent.click(container.querySelector('.booking-inline-traveler .booking-inline-trigger')!)
    fireEvent.click(screen.getByRole('button', { name: 'Remove one Adult' }))

    // 1 × $90 less the 10% offer — not the undiscounted $90.
    expect(total()).toBe('$81')
    // The headline keeps the original price crossed out next to the discount.
    expect(container.querySelector('.booking-price-amount--strike')).toHaveTextContent('$90')
    expect(container.querySelector('.booking-price-amount--live')).toHaveTextContent('$81')
  })
})

/**
 * Massive December Deals: only the four hero tour widgets get the seasonal
 * red/gold/green edge glow, and only while the campaign window is live.
 */
describe('BookingWidget December Deals hero glow', () => {
  let nowSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    cleanup()
    nowSpy = vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-16T12:00:00.000Z').getTime())
  })

  afterEach(() => {
    nowSpy.mockRestore()
  })

  it('adds the festive glow and Santa corner peek for each of the four hero tours during the campaign', () => {
    for (const id of HERO_TOUR_IDS) {
      const { container, unmount } = renderWidget(makeTour({ id }))
      expect(container.querySelector('.booking-widget-desktop--festive')).not.toBeNull()
      const santa = container.querySelector('.booking-widget-santa')
      expect(santa).not.toBeNull()
      expect(santa).toHaveAttribute('aria-hidden', 'true')
      expect(santa?.querySelector('svg')).not.toBeNull()
      const dots = container.querySelector('.booking-widget-dots')
      expect(dots).not.toBeNull()
      expect(dots).toHaveAttribute('aria-hidden', 'true')
      expect(dots?.querySelectorAll('.booking-widget-dot--red').length).toBeGreaterThan(0)
      expect(dots?.querySelectorAll('.booking-widget-dot--green').length).toBeGreaterThan(0)
      unmount()
    }
  })

  it('does not add the glow, Santa or moving dots for a non-hero tour', () => {
    const { container } = renderWidget(makeTour({ id: 'some-other-tour' }))
    expect(container.querySelector('.booking-widget-desktop--festive')).toBeNull()
    expect(container.querySelector('.booking-widget-santa')).toBeNull()
    expect(container.querySelector('.booking-widget-dots')).toBeNull()
  })

  it('does not add the glow, Santa or moving dots after the campaign ends', () => {
    nowSpy.mockReturnValue(new Date('2027-01-11T00:00:01.000Z').getTime())
    const { container } = renderWidget(makeTour({ id: HERO_TOUR_IDS[0] }))
    expect(container.querySelector('.booking-widget-desktop--festive')).toBeNull()
    expect(container.querySelector('.booking-widget-santa')).toBeNull()
    expect(container.querySelector('.booking-widget-dots')).toBeNull()
  })
})
