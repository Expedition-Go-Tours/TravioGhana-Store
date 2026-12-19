import { describe, expect, it } from 'vitest'
import { nearbyPlacesHref, nearbyRestaurantsHref, nearbyToursHref } from './nearbyLinks'

const anchor = { name: 'Cape Coast Castle', lat: 5.1, lng: -1.25, city: 'Cape Coast', region: 'Central' }

describe('nearby see-all links', () => {
  it('carries anchor name and coordinates to each vertical', () => {
    expect(nearbyPlacesHref(anchor)).toBe('/places?view=all&near=Cape+Coast+Castle&lat=5.1&lng=-1.25&radiusKm=50')
    expect(nearbyRestaurantsHref(anchor, 10)).toBe('/restaurants?place=Cape+Coast+Castle&lat=5.1&lng=-1.25&radiusKm=10')
    expect(nearbyToursHref(anchor)).toBe('/tours?near=Cape+Coast+Castle&nearLat=5.1&nearLng=-1.25')
  })

  it('falls back to city or region scopes when coordinates are missing', () => {
    expect(nearbyPlacesHref({ name: 'X', region: 'Central' })).toBe('/places?region=Central')
    expect(nearbyRestaurantsHref({ name: 'X', city: 'Cape Coast' })).toBe('/restaurants?city=Cape%20Coast')
    expect(nearbyToursHref({ name: 'X', city: 'Cape Coast' })).toBe('/tours?place=Cape%20Coast')
  })
})
