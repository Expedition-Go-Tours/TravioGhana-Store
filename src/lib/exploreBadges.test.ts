import { describe, expect, it } from 'vitest'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { derivePlaceBadges, deriveRestaurantBadges, placeKindOf } from './exploreBadges'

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
  it('always leads attraction badges with Attraction before category/feature pills', () => {
    const labels = derivePlaceBadges({
      name: 'Kakum National Park',
      category: 'Nature & Wildlife',
      placeType: 'Attraction',
      placeKind: 'attraction',
      tags: ['popular'],
      tourCount: 4,
      region: 'Central',
      score: 4.6,
    }).map((badge) => badge.label)

    expect(labels).toEqual(['Attraction', 'Nature', 'National park'])
  })

  it('keeps Attraction first for iconic attractions with sparse data', () => {
    const labels = derivePlaceBadges({
      name: 'Elmina Castle',
      category: 'Heritage & History',
      placeKind: 'attraction',
      tourCount: 4,
    }).map((badge) => badge.label)

    expect(labels[0]).toBe('Attraction')
    expect(labels).toContain('History & culture')
    expect(labels).toContain('Castle')
  })

  it('uses the semantic kind badge and never labels non-attractions as Attraction', () => {
    expect(
      derivePlaceBadges({
        name: 'Accra Mall',
        category: 'Family & Recreation',
        placeKind: 'shopping',
      }).map((badge) => badge.label),
    ).toEqual(['Shopping', 'Family', 'Ghana'])
    expect(
      derivePlaceBadges({
        name: 'Accra International Airport',
        category: 'Family & Recreation',
        placeKind: 'transport',
      }).map((badge) => badge.label)[0],
    ).toBe('Transport')
    expect(
      derivePlaceBadges({
        name: 'Twist Lounge',
        category: 'Night Club',
        placeKind: 'nightlife',
      }).map((badge) => badge.label),
    ).not.toContain('Attraction')
  })

  it('maps the official catalogue Listing Group / Primary Category / Place Type', () => {
    expect(placeKindOf({ name: 'Aqua Safari Resort', listingGroup: 'Resorts & Leisure', primaryCategory: 'Resorts, Wellness & Day Escapes', placeType: 'Riverside resort' })).toBe('leisure')
    expect(placeKindOf({ name: 'Jamestown Lighthouse', listingGroup: 'Transport & Civic Landmarks', primaryCategory: 'Civic, Transport & Infrastructure Landmarks', placeType: 'Lighthouse' })).toBe('landmark')
    expect(placeKindOf({ name: 'Accra International Airport', listingGroup: 'Transport & Civic Landmarks', primaryCategory: 'Civic, Transport & Infrastructure Landmarks', placeType: 'International airport' })).toBe('transport')
    expect(placeKindOf({ name: 'Makola Market', listingGroup: 'Shopping', primaryCategory: 'Markets, Shopping & Fashion', placeType: 'Local market' })).toBe('shopping')
    expect(placeKindOf({ name: 'Twist Lounge', listingGroup: 'Arts, Education & Entertainment', primaryCategory: 'Nightlife & Entertainment', placeType: 'Nightclub' })).toBe('nightlife')
    expect(placeKindOf({ name: 'Kakum National Park', listingGroup: 'Nature & Outdoor Attractions', primaryCategory: 'National Parks', placeType: 'National park' })).toBe('attraction')
    expect(placeKindOf({ name: 'Elmina Castle', listingGroup: 'Historical & Cultural Attractions', primaryCategory: 'History, Heritage & Monuments', placeType: 'Historic castle' })).toBe('attraction')
  })

  it('falls back to the curated kind rules when an older payload has no placeKind', () => {
    expect(placeKindOf({ name: 'Accra Mall', type: 'attraction', category: 'Family & Recreation' })).toBe('shopping')
    expect(placeKindOf({ name: 'Kona Grill & Lounge', type: 'attraction', category: 'Bar & Grill' })).toBe('nightlife')
    expect(placeKindOf({ name: 'Yendi Airport', type: 'attraction', category: 'Family & Recreation' })).toBe('transport')
    expect(placeKindOf({ name: 'Elmina Castle', type: 'attraction', category: 'Heritage & History' })).toBe('attraction')
    expect(placeKindOf({ name: 'Accra', type: 'city', category: 'City / Town' })).toBe('city')
    expect(placeKindOf({ name: 'Aburi', type: 'town', category: 'City / Town' })).toBe('town')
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
