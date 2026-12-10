import { describe, expect, it } from 'vitest'
import type { StayDetailView } from '../../lib/stayDetailView'
import {
  googleMapsUrlForStay,
  pickStayMapPlace,
  stayMapQuery,
} from './useStayMapPlace'

function makeView(overrides: Partial<StayDetailView> = {}): StayDetailView {
  return {
    stay: {
      id: 'stay-1',
      slug: 'the-excellent-suite-apartment',
      name: 'The Excellent Suite Apartment',
      city: 'Accra',
      area: '',
      region: 'Greater Accra Region',
      address: 'Okumani Close, Accra, Ghana',
    },
    booking: null,
    location: {
      address: 'Okumani Close, Accra, Ghana, Accra, Greater Accra Region Region, Ghana',
      city: 'Accra',
      area: '',
      region: 'Greater Accra Region',
      lat: 5.6037,
      lng: -0.187,
      distance: null,
      publicTransport: null,
      locationRating: null,
      source: 'Travio Ghana',
    },
    ...overrides,
  } as unknown as StayDetailView
}

describe('stayMapQuery', () => {
  it('prefers a clean Booking.com address and adds the city/country when needed', () => {
    const view = makeView({
      booking: {
        address: 'Ridge',
        location: 'Accra',
      } as StayDetailView['booking'],
      stay: {
        ...makeView().stay,
        address: undefined,
      },
    })

    expect(stayMapQuery(view)).toBe('Ridge, Accra, Ghana')
  })

  it('uses the curated stay address without duplicating the city or Ghana', () => {
    expect(stayMapQuery(makeView())).toBe('Okumani Close, Accra, Ghana')
  })

  it('falls back to the composed location address', () => {
    const view = makeView()
    view.stay = { ...view.stay, address: undefined }
    expect(stayMapQuery(view)).toBe(
      'Okumani Close, Accra, Ghana, Accra, Greater Accra Region Region, Ghana',
    )
  })
})

describe('pickStayMapPlace', () => {
  const origin = { lat: 5.6037, lng: -0.187 }

  it('chooses the nearby result whose title/address matches the property', () => {
    const result = pickStayMapPlace(
      [
        {
          title: 'Another Apartment',
          address: 'East Legon, Accra',
          lat: 5.635,
          lng: -0.15,
          placeId: 'other',
        },
        {
          title: 'The Excellent Suite Apartment',
          address: 'Okumani Close, Accra',
          lat: 5.6082616,
          lng: -0.1951376,
          placeId: 'excellent',
        },
      ],
      origin,
      'The Excellent Suite Apartment',
    )

    expect(result?.placeId).toBe('excellent')
  })

  it('rejects a same-named place that is implausibly far away', () => {
    const result = pickStayMapPlace(
      [
        {
          title: 'The Excellent Suite Apartment',
          address: 'Tamale, Ghana',
          lat: 9.4008,
          lng: -0.8393,
          placeId: 'tamale',
        },
      ],
      origin,
      'The Excellent Suite Apartment',
    )

    expect(result).toBeNull()
  })
})

describe('googleMapsUrlForStay', () => {
  it('uses the resolved place ID and title/address', () => {
    const url = googleMapsUrlForStay(
      {
        title: 'Okumani Apartments',
        address: 'JR53+8W5, Accra',
        lat: 5.6082616,
        lng: -0.1951376,
        placeId: 'ChIJmSVbwLqb3w8RyfuN7FQ2_Mc',
      },
      'Okumani Close, Accra, Ghana',
      5.6037,
      -0.187,
    )

    expect(url).toContain('https://www.google.com/maps/search/?')
    expect(url).toContain('query=Okumani+Apartments')
    expect(url).toContain('query_place_id=ChIJmSVbwLqb3w8RyfuN7FQ2_Mc')
  })

  it('falls back to an address search when SerpApi has no place', () => {
    const url = googleMapsUrlForStay(null, 'Okumani Close, Accra, Ghana', 5.6037, -0.187)

    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Okumani+Close%2C+Accra%2C+Ghana',
    )
  })

  it('uses coordinates only when there is no address', () => {
    const url = googleMapsUrlForStay(null, '', 5.6037, -0.187)

    expect(url).toBe('https://www.google.com/maps/search/?api=1&query=5.6037%2C-0.187')
  })
})
