import { describe, expect, it } from 'vitest'
import {
  buildStaySearchHref,
  filterStays,
  formatStayDate,
  hasStaySearchParams,
  mergeStayCatalogues,
  newestStaysFirst,
  parseStayFilters,
  stayPlaceScore,
} from './staysScope'
import { searchStayPlaces, STAYS, type Stay } from '../data/stays'

describe('stays catalogue filters', () => {
  it('filters by category', () => {
    const stays = filterStays({ category: 'beach-resorts' })
    expect(stays.length).toBeGreaterThan(0)
    expect(stays.every((stay) => stay.categories.includes('beach-resorts'))).toBe(true)
  })

  it('filters by city/area and leads with exact place matches', () => {
    const stays = filterStays({ place: 'Accra' })
    expect(stays.length).toBeGreaterThan(0)
    expect(stays[0].city).toBe('Accra')
    expect(stayPlaceScore(stays[0], 'Accra')).toBe(3)
  })

  it('matches a region name with or without the Region suffix', () => {
    expect(filterStays({ place: 'Central Region' }).every((stay) => stay.region === 'Central')).toBe(true)
    expect(filterStays({ place: 'Central' }).every((stay) => stay.region === 'Central')).toBe(true)
  })

  it('filters by amenity, price band and rating', () => {
    const stays = filterStays({
      amenities: ['Pool'],
      priceBand: 'under-2000',
      minRating: 4.5,
    })
    expect(stays.length).toBeGreaterThan(0)
    expect(
      stays.every(
        (stay) =>
          stay.priceGhs <= 2000 &&
          stay.rating >= 4.5 &&
          stay.features.some((feature) => feature.toLowerCase().includes('pool')),
      ),
    ).toBe(true)
  })

  it('sorts by price and rating', () => {
    const ascending = filterStays({ sort: 'price-asc' })
    const descending = filterStays({ sort: 'price-desc' })
    const rated = filterStays({ sort: 'rating' })

    expect(ascending[0].priceGhs).toBeLessThanOrEqual(ascending[ascending.length - 1].priceGhs)
    expect(descending[0].priceGhs).toBeGreaterThanOrEqual(descending[descending.length - 1].priceGhs)
    expect(rated[0].rating).toBeGreaterThanOrEqual(rated[rated.length - 1].rating)
  })

  it('returns a copy of the base catalogue for the default view', () => {
    const stays = filterStays({})
    expect(stays).toHaveLength(STAYS.length)
    expect(stays[0].id).toBe(STAYS[0].id)
  })

  it('sorts a live API catalogue by updatedAt, newest first', () => {
    const liveStay = (id: string, updatedAt: string): Stay => ({
      ...STAYS[0],
      id,
      slug: id,
      name: id,
      source: 'live-api',
      updatedAt,
    })
    const catalogue = [
      liveStay('old', '2026-11-01T10:00:00.000Z'),
      liveStay('fresh', '2026-12-07T10:00:00.000Z'),
      liveStay('middle', '2026-11-20T10:00:00.000Z'),
    ]

    expect(newestStaysFirst(catalogue).map((stay) => stay.id)).toEqual([
      'fresh',
      'middle',
      'old',
    ])
    expect(
      filterStays({ sort: 'newest' }, catalogue).map((stay) => stay.id),
    ).toEqual(['fresh', 'middle', 'old'])
  })

  it('keeps the reference catalogue reverse order when timestamps are absent', () => {
    const ordered = newestStaysFirst(STAYS)
    expect(ordered[0].id).toBe(STAYS[STAYS.length - 1].id)
    expect(ordered[ordered.length - 1].id).toBe(STAYS[0].id)
  })

  it('merges live inventory ahead of the reference catalogue', () => {
    const live: Stay = {
      ...STAYS[0],
      id: 'live-property',
      slug: 'live-property',
      name: 'Live Property',
      source: 'live-api',
      updatedAt: '2026-12-07T10:00:00.000Z',
    }

    const merged = mergeStayCatalogues([live], STAYS)

    expect(merged).toHaveLength(STAYS.length + 1)
    expect(merged[0]).toBe(live)
    expect(merged.slice(1).map((stay) => stay.id)).toEqual(
      STAYS.map((stay) => stay.id),
    )
  })

  it('does not duplicate a reference property that the API also returns', () => {
    const liveVersion: Stay = {
      ...STAYS[0],
      source: 'live-api',
      updatedAt: '2026-12-07T10:00:00.000Z',
    }

    const merged = mergeStayCatalogues([liveVersion], STAYS)

    expect(merged).toHaveLength(STAYS.length)
    expect(merged[0]).toBe(liveVersion)
    expect(merged.filter((stay) => stay.id === STAYS[0].id)).toHaveLength(1)
  })

  it('keeps the full reference catalogue when the API returns nothing', () => {
    expect(mergeStayCatalogues([], STAYS)).toHaveLength(STAYS.length)
  })
})

describe('stays URL helpers', () => {
  it('parses valid filters and ignores malformed values', () => {
    const params = new URLSearchParams({
      place: 'Accra',
      category: 'hotels',
      amenity: 'Pool,Free Wi-Fi,NotReal',
      price: 'under-2000',
      rating: '4.5',
      sort: 'rating',
    })
    expect(parseStayFilters(params)).toEqual({
      place: 'Accra',
      q: undefined,
      category: 'hotels',
      amenities: ['Pool', 'Free Wi-Fi'],
      priceBand: 'under-2000',
      minRating: 4.5,
      sort: 'rating',
    })

    const bad = new URLSearchParams({ category: 'nope', price: 'nope', sort: 'nope' })
    expect(parseStayFilters(bad)).toEqual({
      place: undefined,
      q: undefined,
      category: undefined,
      amenities: undefined,
      priceBand: undefined,
      minRating: undefined,
      sort: undefined,
    })
  })

  it('detects results-view params and builds shareable URLs', () => {
    expect(hasStaySearchParams(new URLSearchParams())).toBe(false)
    expect(hasStaySearchParams(new URLSearchParams('place=Accra'))).toBe(true)
    expect(hasStaySearchParams(new URLSearchParams('checkIn=2027-01-01'))).toBe(true)

    expect(buildStaySearchHref({ place: 'Accra', guests: '1 room · 2 guests' })).toBe(
      '/stays?place=Accra&guests=1+room+%C2%B7+2+guests',
    )
    expect(buildStaySearchHref({ place: null, category: undefined })).toBe('/stays')
  })

  it('formats dates for criteria chips', () => {
    expect(formatStayDate('2026-09-26')).toMatch(/26 Sept?/)
    expect(formatStayDate('')).toBe('')
  })
})

describe('stay place suggestions', () => {
  it('finds an exact city first', () => {
    expect(searchStayPlaces('Accra')[0].name).toBe('Accra')
  })

  it('finds regions and areas by partial text', () => {
    const results = searchStayPlaces('airport')
    expect(results.some((place) => place.name === 'Airport City')).toBe(true)
    const region = searchStayPlaces('Central')
    expect(region.some((place) => place.name === 'Central Region')).toBe(true)
  })
})
