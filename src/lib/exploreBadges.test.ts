import { describe, expect, it } from 'vitest'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { derivePlaceBadges, deriveRestaurantBadges } from './exploreBadges'

function venue(overrides: Partial<RestaurantVenue> = {}): RestaurantVenue {
  return {
    id: 'v1',
    slug: 'the-place',
    name: 'The Place',
    city: 'Accra',
    region: 'Greater Accra',
    country: 'Ghana',
    neighbourhood: 'Osu',
    addressLine: null,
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
    external: null,
    verifiedReviewCount: 0,
    rank: null,
    featured: false,
    displayOrder: 0,
    highDemand: false,
    offers: [],
    ...overrides,
  }
}

describe('derivePlaceBadges', () => {
  it('combines category, name feature and stored tag into grounded pills', () => {
    const labels = derivePlaceBadges({
      name: 'Kakum National Park',
      category: 'Nature & Wildlife',
      placeType: 'Attraction',
      tags: ['popular'],
      tourCount: 4,
      region: 'Central',
      score: 4.6,
    }).map((badge) => badge.label)

    expect(labels).toEqual(['Nature', 'National park', 'Trending place'])
  })

  it('surfaces waterfall and scenic tags', () => {
    const labels = derivePlaceBadges({
      name: 'Wli Waterfalls',
      category: 'Nature & Wildlife',
      tags: ['scenic', 'hidden-gem'],
      region: 'Volta',
    }).map((badge) => badge.label)

    expect(labels).toEqual(['Nature', 'Waterfall', 'Scenic views'])
  })

  it('always returns three unique badges even for a sparse old history entry', () => {
    const badges = derivePlaceBadges({
      name: 'Unknown Site',
      category: null,
      placeType: 'Attraction',
      tourCount: 0,
      region: null,
    })

    expect(badges.length).toBeGreaterThanOrEqual(3)
    expect(new Set(badges.map((badge) => badge.label)).size).toBe(badges.length)
  })
})

describe('deriveRestaurantBadges', () => {
  it('leads with cuisine and live dining signals', () => {
    const labels = deriveRestaurantBadges(
      venue({
        cuisines: ['Ghanaian', 'Seafood'],
        priceBand: 4,
        highDemand: true,
        featured: true,
        offers: [
          {
            id: 'offer-1',
            title: 'Deal',
            discountType: 'PERCENTAGE',
            discountValue: 10,
            promoCode: null,
            endsAt: null,
          },
        ],
      }),
    ).map((badge) => badge.label)

    expect(labels).toEqual(['Ghanaian', 'Special offer', 'Most visited'])
  })

  it('falls back to price band and city/type to guarantee three badges', () => {
    const labels = deriveRestaurantBadges(
      venue({
        cuisines: [],
        priceBand: null,
        rating: null,
        reviewCount: 0,
        city: null,
        region: null,
      }),
    ).map((badge) => badge.label)

    expect(labels).toEqual(['Restaurant', 'Ghana', 'Dining'])
    expect(labels.length).toBeGreaterThanOrEqual(3)
  })

  it('adds price band and second cuisine when there are no promo signals', () => {
    const labels = deriveRestaurantBadges(
      venue({ cuisines: ['Italian', 'Seafood'], priceBand: 3 }),
    ).map((badge) => badge.label)

    expect(labels).toEqual(['Italian', 'Top rated', 'Upscale'])
  })

  it('omits photo-badge promo signals when result cards already show one', () => {
    const labels = deriveRestaurantBadges(
      venue({
        cuisines: ['Ghanaian'],
        priceBand: 2,
        highDemand: true,
        offers: [
          {
            id: 'offer-1',
            title: 'Deal',
            discountType: 'PERCENTAGE',
            discountValue: 10,
            promoCode: null,
            endsAt: null,
          },
        ],
      }),
      { includeProminence: false },
    ).map((badge) => badge.label)

    expect(labels).toEqual(['Ghanaian', 'Top rated', 'Mid-range'])
  })
})
