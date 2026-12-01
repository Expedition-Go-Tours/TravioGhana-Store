import { describe, expect, it } from 'vitest'
import type { RestaurantPlaceSuggestion } from '../hooks/useRestaurantSearch'
import {
  matchRestaurantCity,
  resolveRestaurantSearch,
  restaurantPlaceHref,
  restaurantPlacePatch,
  restaurantSearchHref,
} from './restaurantScope'

function place(overrides: Partial<RestaurantPlaceSuggestion>): RestaurantPlaceSuggestion {
  return {
    name: 'Accra',
    subtitle: 'Greater Accra, Ghana',
    region: 'Greater Accra',
    latitude: 5.6,
    longitude: -0.19,
    restaurantCount: 12,
    radiusKm: 10,
    source: 'map',
    ...overrides,
  }
}

describe('matchRestaurantCity', () => {
  it('matches a city facet case-insensitively', () => {
    expect(matchRestaurantCity('accra')).toBe('Accra')
    expect(matchRestaurantCity('Cape Coast')).toBe('Cape Coast')
  })

  it('returns null for neighbourhoods and regions', () => {
    expect(matchRestaurantCity('Accra New Town')).toBeNull()
    expect(matchRestaurantCity('Greater Accra Region')).toBeNull()
  })
})

describe('restaurantPlacePatch', () => {
  it('scopes a city to the City facet', () => {
    expect(restaurantPlacePatch(place({ name: 'Kumasi' }))).toEqual({ city: 'Kumasi' })
  })

  it('scopes any other place to a radius around its map point', () => {
    expect(restaurantPlacePatch(place({ name: 'Osu' }))).toEqual({
      place: 'Osu',
      lat: '5.6',
      lng: '-0.19',
      radiusKm: '10',
    })
  })

  it('falls back to a text search when the place has no point', () => {
    expect(
      restaurantPlacePatch(place({ name: 'Teshie', latitude: null, longitude: null, radiusKm: null })),
    ).toEqual({ q: 'Teshie' })
  })
})

describe('resolveRestaurantSearch', () => {
  const places = [
    place({ name: 'Accra New Town' }),
    place({ name: 'Accra', latitude: null, longitude: null, radiusKm: null, source: 'directory' }),
  ]

  it('prefers an exact name over a longer namesake', () => {
    const result = resolveRestaurantSearch('accra', places)
    expect(result).toEqual({ kind: 'place', place: places[1] })
  })

  it('matches a prefix the visitor is still typing', () => {
    expect(resolveRestaurantSearch('accra new', places)).toEqual({
      kind: 'place',
      place: places[0],
    })
  })

  it('falls back to a text search when no place matches', () => {
    expect(resolveRestaurantSearch('jollof', places)).toEqual({ kind: 'text', q: 'jollof' })
  })
})

describe('restaurantSearchHref', () => {
  const places = [place({ name: 'Accra', source: 'directory', latitude: null, longitude: null })]

  it('sends a typed city to the City facet', () => {
    expect(restaurantSearchHref('Accra', places)).toBe('/restaurants?city=Accra')
  })

  it('sends an unmatched keyword to a text search', () => {
    expect(restaurantSearchHref('jollof', places)).toBe('/restaurants?q=jollof')
  })

  it('sends an empty query to the unparameterised page', () => {
    expect(restaurantSearchHref('   ', places)).toBe('/restaurants')
  })
})

describe('restaurantPlaceHref', () => {
  it('builds the radius scope URL for a neighbourhood', () => {
    expect(restaurantPlaceHref(place({ name: 'Osu' }))).toBe(
      '/restaurants?place=Osu&lat=5.6&lng=-0.19&radiusKm=10',
    )
  })
})
