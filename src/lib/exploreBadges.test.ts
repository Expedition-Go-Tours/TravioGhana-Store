import { describe, expect, it } from 'vitest'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import {
  derivePlaceBadges,
  deriveRestaurantBadges,
  placeKindOf,
  placeTypeBadge,
  restaurantTypeBadge,
} from './exploreBadges'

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
  it('leads with the specific catalogue badge and never the generic Attraction label', () => {
    const labels = derivePlaceBadges({
      name: 'Kakum National Park',
      category: 'Nature & Wildlife',
      placeType: 'Attraction',
      placeKind: 'attraction',
      listingGroup: 'Nature & Outdoor Attractions',
      primaryCategory: 'National Parks',
      cataloguePlaceType: 'National park',
      tags: ['popular'],
      tourCount: 4,
      region: 'Central',
      score: 4.6,
    }).map((badge) => badge.label)

    expect(labels).toEqual(['National park', 'Nature', 'Trending place'])
    expect(labels).not.toContain('Attraction')
  })

  it('replaces Attraction with the catalogue category for iconic attractions', () => {
    const labels = derivePlaceBadges({
      name: 'Elmina Castle',
      category: 'Heritage & History',
      placeKind: 'attraction',
      listingGroup: 'Historical & Cultural Attractions',
      primaryCategory: 'History, Heritage & Monuments',
      cataloguePlaceType: 'Historic castle',
      tourCount: 4,
    }).map((badge) => badge.label)

    expect(labels[0]).toBe('History & heritage')
    expect(labels).not.toContain('Attraction')
    expect(labels).toContain('History & culture')
    expect(labels).toContain('Castle')
  })

  it('maps every official place Primary Category to one specific badge', () => {
    expect(placeTypeBadge({ name: 'Kakum National Park', placeKind: 'attraction', listingGroup: 'Nature & Outdoor Attractions', primaryCategory: 'National Parks', placeType: 'National park' })?.label).toBe('National park')
    expect(placeTypeBadge({ name: 'Wli Waterfalls', placeKind: 'attraction', primaryCategory: 'Waterfalls' })?.label).toBe('Waterfall')
    expect(placeTypeBadge({ name: 'Labadi Beach', placeKind: 'attraction', primaryCategory: 'Beaches & Coastal Escapes' })?.label).toBe('Beach & coast')
    expect(placeTypeBadge({ name: 'Accra Art District', placeKind: 'attraction', primaryCategory: 'Art Galleries & Creative Spaces' })?.label).toBe('Art & galleries')
    expect(placeTypeBadge({ name: 'Makola Market', placeKind: 'shopping', primaryCategory: 'Markets, Shopping & Fashion' })?.label).toBe('Shopping')
    expect(placeTypeBadge({ name: 'Twist Lounge', placeKind: 'nightlife', primaryCategory: 'Nightlife & Entertainment' })?.label).toBe('Nightlife')
    expect(placeTypeBadge({ name: 'Aqua Safari Resort', placeKind: 'leisure', primaryCategory: 'Resorts, Wellness & Day Escapes' })?.label).toBe('Resort & wellness')
    expect(placeTypeBadge({ name: 'Accra International Airport', placeKind: 'transport', primaryCategory: 'Civic, Transport & Infrastructure Landmarks', placeType: 'International airport' })?.label).toBe('Airport')
    expect(placeTypeBadge({ name: 'Jamestown Lighthouse', placeKind: 'landmark', primaryCategory: 'Civic, Transport & Infrastructure Landmarks', placeType: 'Lighthouse' })?.label).toBe('Lighthouse')
    expect(placeTypeBadge({ name: 'Adomi Bridge Viewpoint', placeKind: 'landmark', primaryCategory: 'Civic, Transport & Infrastructure Landmarks', placeType: 'Historic bridge and viewpoint' })?.label).toBe('Bridge')
    expect(placeTypeBadge({ name: 'Port of Tema', placeKind: 'landmark', primaryCategory: 'Civic, Transport & Infrastructure Landmarks', placeType: 'Commercial port' })?.label).toBe('Port')
    expect(placeTypeBadge({ name: 'Jubilee House', placeKind: 'landmark', primaryCategory: 'Civic, Transport & Infrastructure Landmarks', placeType: 'Government and civic landmark' })?.label).toBe('Civic landmark')
    expect(placeTypeBadge({ name: 'Accra', placeKind: 'city', category: 'City / Town', placeType: 'Major City' })?.label).toBe('City')
    expect(placeTypeBadge({ name: 'Aburi', placeKind: 'town', category: 'City / Town', placeType: 'Town' })?.label).toBe('Town')
  })

  it('falls back to a grounded name/category badge and never generic Attraction when classification is absent', () => {
    const badge = placeTypeBadge({ name: 'Unknown Site', placeKind: 'attraction', type: 'attraction' })
    expect(badge).toBeNull()
    expect(placeTypeBadge({ name: 'Wli Waterfalls', placeKind: 'attraction' })?.label).toBe('Waterfall')
    expect(placeTypeBadge({ name: 'Somewhere', placeKind: 'attraction', category: 'Heritage & History' })?.label).toBe('History & culture')
  })

  it('uses the semantic kind badge and never labels non-attractions as Attraction', () => {
    expect(
      derivePlaceBadges({
        name: 'Accra Mall',
        category: 'Family & Recreation',
        placeKind: 'shopping',
      }).map((badge) => badge.label),
    ).toEqual(['Shopping', 'Family-friendly', 'Ghana'])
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

    expect(labels).toEqual(['Waterfall', 'Nature', 'Scenic views'])
  })

  it('returns unique supporting badges without inventing generic Attraction for a sparse old history entry', () => {
    const badges = derivePlaceBadges({
      name: 'Unknown Site',
      category: null,
      placeType: 'Attraction',
      tourCount: 0,
      region: null,
    })

    expect(badges.map((badge) => badge.label)).toEqual(['Ghana', 'Sightseeing'])
    expect(new Set(badges.map((badge) => badge.label)).size).toBe(badges.length)
  })
})

describe('restaurantTypeBadge', () => {
  it('maps the official restaurant Primary Category to one specific badge', () => {
    expect(restaurantTypeBadge({ name: 'Buka', listingGroup: 'Cuisine Restaurants', primaryCategory: 'Ghanaian & Local Food', venueType: 'Ghanaian Food Restaurant' })?.label).toBe('Ghanaian')
    expect(restaurantTypeBadge({ name: 'Pizza Inn', listingGroup: 'Cuisine Restaurants', primaryCategory: 'Italian & Pizza', venueType: 'Pizzeria' })?.label).toBe('Italian & pizza')
    expect(restaurantTypeBadge({ name: 'Sky Bar', listingGroup: 'Bars & Nightlife', primaryCategory: 'Bars, Pubs & Lounges', venueType: 'Bar & Restaurant' })?.label).toBe('Bar & lounge')
    expect(restaurantTypeBadge({ name: 'Café ABC', listingGroup: 'Cafés & Coffee', primaryCategory: 'Cafés & Coffee Shops', venueType: 'Café / Coffee Shop' })?.label).toBe('Café & coffee')
    expect(restaurantTypeBadge({ name: 'Sweet', listingGroup: 'Bakeries & Desserts', primaryCategory: 'Desserts & Ice Cream', venueType: 'Dessert Shop / Ice Cream Parlour' })?.label).toBe('Desserts')
  })

  it('falls back to the Listing Group, then first cuisine, then Restaurant', () => {
    expect(restaurantTypeBadge({ name: 'Lounge', listingGroup: 'Bars & Nightlife' })?.label).toBe('Bar & nightlife')
    expect(restaurantTypeBadge({ name: 'Lounge', listingGroup: 'Cafés & Coffee' })?.label).toBe('Café & coffee')
    expect(restaurantTypeBadge({ name: 'Place', cuisines: ['seafood'] })?.label).toBe('Seafood')
    expect(restaurantTypeBadge({ name: 'Place' })?.label).toBe('Restaurant')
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
