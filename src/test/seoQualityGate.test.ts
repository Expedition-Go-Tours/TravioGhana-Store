import { describe, expect, it } from 'vitest'
import {
  INDEXABLE,
  NOINDEX,
  evaluatePlaceSeo,
  evaluateRestaurantSeo,
  evaluateTourSeo,
} from '../lib/seoQualityGate'

/**
 * Mirrors __tests__/unit/seoQualityGate.test.js in Expedition-Go-Backend-v2.
 * Keep the fixtures identical on both sides so the JS and TS rules cannot drift
 * apart and produce different robots directives in prerender vs SPA <head>.
 */

const text = (n: number) => 'x'.repeat(n)

const completeRestaurant = {
  description: text(120),
  city: 'Accra',
  photos: ['https://cdn.example/one.jpg'],
  cuisines: ['ghanaian'],
  priceBand: 2,
  hours: { monday: '9-5' },
  neighbourhood: null, // optional: most imported venues do not carry one
}

const completePlace = {
  about: text(150),
  town: 'Cape Coast',
  region: 'Central',
  latitude: 5.1053,
  longitude: -1.2466,
  heroImage: 'https://cdn.example/place.jpg',
}

describe('seoQualityGate — restaurants', () => {
  it('indexes a complete venue even without a neighbourhood', () => {
    expect(evaluateRestaurantSeo(completeRestaurant)).toEqual({
      indexable: true,
      robots: INDEXABLE,
    })
  })

  it('noindexes descriptions shorter than 120 characters', () => {
    expect(evaluateRestaurantSeo({ ...completeRestaurant, description: text(119) }).robots).toBe(NOINDEX)
    expect(evaluateRestaurantSeo({ ...completeRestaurant, description: `  ${text(118)}  ` }).robots).toBe(NOINDEX)
  })

  it('requires a city', () => {
    expect(evaluateRestaurantSeo({ ...completeRestaurant, city: '  ' }).robots).toBe(NOINDEX)
  })

  it('accepts a cover photo without gallery photos, and rejects neither', () => {
    expect(
      evaluateRestaurantSeo({ ...completeRestaurant, photos: [], coverPhoto: 'https://cdn.example/c.jpg' }).robots,
    ).toBe(INDEXABLE)
    expect(evaluateRestaurantSeo({ ...completeRestaurant, photos: [], coverPhoto: null }).robots).toBe(NOINDEX)
  })

  it('requires at least one practical metadata field', () => {
    const bare = { ...completeRestaurant, cuisines: [], priceBand: null, hours: null }
    expect(evaluateRestaurantSeo(bare).robots).toBe(NOINDEX)
    expect(evaluateRestaurantSeo({ ...bare, priceBand: 1 }).robots).toBe(INDEXABLE)
    expect(evaluateRestaurantSeo({ ...bare, hours: { monday: 'closed' } }).robots).toBe(INDEXABLE)
  })
})

describe('seoQualityGate — places', () => {
  it('indexes a complete place with about, anchor, coordinates and hero image', () => {
    expect(evaluatePlaceSeo(completePlace)).toEqual({ indexable: true, robots: INDEXABLE })
  })

  it('noindexes places under 150 characters of description', () => {
    expect(evaluatePlaceSeo({ ...completePlace, about: text(149) }).robots).toBe(NOINDEX)
  })

  it('falls back to VisitInfo background or visitor notes when about is empty', () => {
    expect(
      evaluatePlaceSeo({ ...completePlace, about: '', visitInfo: { background: text(150) } }).robots,
    ).toBe(INDEXABLE)
    expect(
      evaluatePlaceSeo({ ...completePlace, about: '  ', visitInfo: { visitorNotes: text(150) } }).robots,
    ).toBe(INDEXABLE)
  })

  it('requires both coordinates and an anchor', () => {
    expect(evaluatePlaceSeo({ ...completePlace, latitude: null }).robots).toBe(NOINDEX)
    expect(evaluatePlaceSeo({ ...completePlace, longitude: undefined }).robots).toBe(NOINDEX)
    expect(evaluatePlaceSeo({ ...completePlace, town: null, region: null }).robots).toBe(NOINDEX)
    expect(evaluatePlaceSeo({ ...completePlace, town: null }).robots).toBe(INDEXABLE)
  })

  it('accepts a matched gallery image when there is no hero image', () => {
    expect(evaluatePlaceSeo({ ...completePlace, heroImage: null, hasGalleryImage: true }).robots).toBe(INDEXABLE)
    expect(evaluatePlaceSeo({ ...completePlace, heroImage: null }).robots).toBe(NOINDEX)
  })
})

describe('seoQualityGate — tours', () => {
  it('keeps active tours indexable and other statuses out of the index', () => {
    expect(evaluateTourSeo({ status: 'ACTIVE' }).robots).toBe(INDEXABLE)
    expect(evaluateTourSeo({ status: 'active' }).robots).toBe(INDEXABLE)
    expect(evaluateTourSeo({ status: 'DRAFT' }).robots).toBe(NOINDEX)
  })
})
