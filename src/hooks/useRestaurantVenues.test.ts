import { describe, expect, it } from 'vitest'
import { buildRestaurantVenueHistoryPath, buildRestaurantVenuePath } from './useRestaurantVenues'

function paramsOf(path: string): URLSearchParams {
  return new URLSearchParams(path.slice(path.indexOf('?') + 1))
}

describe('buildRestaurantVenuePath', () => {
  it('defaults to Ghana, rating order and a 12-item page', () => {
    const path = buildRestaurantVenuePath({})
    const params = paramsOf(path)

    expect(path.startsWith('/v1/restaurant-venues?')).toBe(true)
    expect(params.get('brand')).toBe('ghana')
    expect(params.get('sort')).toBe('rating')
    expect(params.get('limit')).toBe('12')
    expect(params.has('cursor')).toBe(false)
  })

  it('sends only filters the backend accepts', () => {
    const params = paramsOf(
      buildRestaurantVenuePath({
        q: 'rapids',
        city: 'Accra',
        cuisine: 'Ghanaian',
        priceBand: 2,
        minRating: 4.5,
        featured: true,
        sort: 'newest',
      }, 'next-page'),
    )

    expect(Object.fromEntries(params.entries())).toEqual({
      brand: 'ghana',
      limit: '12',
      sort: 'newest',
      q: 'rapids',
      city: 'Accra',
      cuisine: 'Ghanaian',
      priceBand: '2',
      minRating: '4.5',
      featured: 'true',
      cursor: 'next-page',
    })
  })

  it('sends the demand and offer homepage filters', () => {
    const params = paramsOf(
      buildRestaurantVenuePath({ highDemand: true, hasOffer: true, sort: 'demand' }),
    )

    expect(params.get('highDemand')).toBe('true')
    expect(params.get('hasOffer')).toBe('true')
    expect(params.get('sort')).toBe('demand')
  })

  it('allows a small lookup to override the page size', () => {
    const params = paramsOf(buildRestaurantVenuePath({ cuisine: 'ghanaian', limit: 1 }))

    expect(params.get('limit')).toBe('1')
    expect(params.get('cuisine')).toBe('ghanaian')
  })

  it('sends a numbered page without a cursor', () => {
    const params = paramsOf(buildRestaurantVenuePath({ page: 3, sort: 'reviews' }))

    expect(params.get('page')).toBe('3')
    expect(params.has('cursor')).toBe(false)
  })

  it('omits empty filter values instead of sending blank query keys', () => {
    const params = paramsOf(
      buildRestaurantVenuePath({ q: '', city: '', priceBand: undefined, featured: false }),
    )

    expect(params.has('q')).toBe(false)
    expect(params.has('city')).toBe(false)
    expect(params.has('priceBand')).toBe(false)
    expect(params.has('featured')).toBe(false)
  })
})

describe('buildRestaurantVenueHistoryPath', () => {
  it('searches the place index instead of requiring an exact city match', () => {
    const params = paramsOf(buildRestaurantVenueHistoryPath('Greater Accra'))

    expect(params.get('q')).toBe('Greater Accra')
    expect(params.has('city')).toBe(false)
    expect(params.get('limit')).toBe('12')
  })
})
