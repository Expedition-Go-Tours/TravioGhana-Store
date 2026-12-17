import { describe, expect, it } from 'vitest'
import { resolveNearbyPlace, NEARBY_CITIES } from './useNearbyPlace'

describe('resolveNearbyPlace', () => {
  it('keeps the exact shared position when the traveller opted in', () => {
    const state = resolveNearbyPlace(
      { lat: 5.55, lng: -0.2, city: 'Accra', country: 'GH' },
      { lat: 5.56, lng: -0.21 },
    )

    expect(state).toMatchObject({
      city: 'Accra',
      nearMe: true,
      source: 'exact',
      cityKnown: true,
      position: { lat: 5.56, lng: -0.21 },
    })
  })

  it('preserves the shared position even before GeoIP resolves a city', () => {
    const state = resolveNearbyPlace(null, { lat: 6.6885, lng: -1.6244 })

    expect(state).toMatchObject({
      city: 'Accra',
      nearMe: true,
      source: 'exact',
      cityKnown: false,
      approximateCity: null,
    })
    expect(state.position).toEqual({ lat: 6.6885, lng: -1.6244 })
  })

  it('uses the GeoIP coordinates and canonical city for an approximate fix in Ghana', () => {
    const state = resolveNearbyPlace(
      { lat: 6.7, lng: -1.62, city: 'Kumasi', country: 'GH' },
      null,
    )

    expect(state).toMatchObject({
      city: 'Kumasi',
      nearMe: false,
      source: 'approximate',
      cityKnown: true,
      approximateCity: 'Kumasi',
    })
    expect(state.position).toEqual({ lat: 6.7, lng: -1.62 })
  })

  it('keeps a known alias and raw city name for approximate fixes outside the 16 capitals', () => {
    expect(resolveNearbyPlace(
      { lat: 4.9, lng: -1.75, city: 'Sekondi-Takoradi', country: 'GH' },
      null,
    )).toMatchObject({ city: 'Takoradi', cityKnown: true, source: 'approximate' })

    expect(resolveNearbyPlace(
      { lat: 5.67, lng: -0.02, city: 'Tema', country: 'GH' },
      null,
    )).toMatchObject({ city: 'Tema', cityKnown: false, source: 'approximate' })
  })

  it('falls back to Accra for GeoIP locations outside Ghana or with no location', () => {
    expect(resolveNearbyPlace(
      { lat: 51.5, lng: -0.12, city: 'London', country: 'GB' },
      null,
    )).toMatchObject({ city: 'Accra', source: 'fallback', cityKnown: false })

    expect(resolveNearbyPlace(null, null)).toMatchObject({
      city: 'Accra',
      nearMe: false,
      source: 'fallback',
      cityKnown: false,
    })
  })

  it('covers all 16 region capitals', () => {
    expect(NEARBY_CITIES).toHaveLength(16)
    expect(NEARBY_CITIES.map((city) => city.name)).toContain('Sefwi Wiawso')
  })
})
