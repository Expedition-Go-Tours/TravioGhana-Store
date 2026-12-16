import { describe, it, expect } from 'vitest'
import { pickupSearchOriginFor } from './pickupSearchOrigin'

describe('pickupSearchOriginFor', () => {
  it('prefers the first tour meeting point coordinates', () => {
    expect(
      pickupSearchOriginFor([
        { pickupAreas: [{ lat: 5.6, lng: -0.1 }] },
        { meetingPointLat: 5.1, meetingPointLng: -0.2 },
        { meetingPointLat: 5.2, meetingPointLng: -0.3 },
      ]),
    ).toEqual({ lat: 5.1, lng: -0.2 })
  })

  it('falls back to a pickup area centre, then a polygon vertex, then a pickup location', () => {
    expect(
      pickupSearchOriginFor([
        { pickupAreas: [{ lat: 5.6, lng: -0.2 }, { lat: 9, lng: 9 }] },
      ]),
    ).toEqual({ lat: 5.6, lng: -0.2 })

    expect(
      pickupSearchOriginFor([
        { pickupAreas: [{ polygon: [[6.1, -1.2]] }] },
      ]),
    ).toEqual({ lat: 6.1, lng: -1.2 })

    expect(
      pickupSearchOriginFor([
        { pickupLocations: [{ lat: null, lng: null }, { lat: 5.57, lng: -0.24 }] },
      ]),
    ).toEqual({ lat: 5.57, lng: -0.24 })
  })

  it('skips incomplete coordinate pairs', () => {
    expect(
      pickupSearchOriginFor([
        { meetingPointLat: 5.1, meetingPointLng: null },
        { pickupAreas: [{ lat: 5.6, lng: null, polygon: [[6.1, -1.2]] }] },
      ]),
    ).toEqual({ lat: 6.1, lng: -1.2 })
  })

  it('returns null when no tour has usable coordinates', () => {
    expect(pickupSearchOriginFor([{}, { pickupAreas: [{ lat: null, lng: null }] }])).toBeNull()
  })
})
