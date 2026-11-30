import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { resetPendingWrites } from '../lib/consentGatedStorage'
import {
  RestaurantViewHistoryProvider,
  useRestaurantViewHistory,
} from './RestaurantViewHistoryContext'

function venue(slug: string): RestaurantVenue {
  return {
    id: `id-${slug}`,
    slug,
    name: slug,
    city: 'Accra',
    region: 'Greater Accra',
    country: 'Ghana',
    neighbourhood: 'Osu',
    addressLine: '1 Street',
    cuisines: ['Ghanaian'],
    dietary: [],
    priceBand: null,
    amenities: [],
    coverPhoto: null,
    photos: [],
    rating: null,
    reviewCount: 0,
    recentRating: null,
    recentReviewCount: 0,
    external: null,
    verifiedReviewCount: 0,
    rank: null,
    featured: false,
    displayOrder: 0,
    highDemand: false,
    offers: [],
  }
}

function renderHistory() {
  return renderHook(() => useRestaurantViewHistory(), {
    wrapper: RestaurantViewHistoryProvider,
  })
}

beforeEach(() => {
  resetPendingWrites()
  window.localStorage.removeItem('travio_viewed_restaurants')
})

describe('RestaurantViewHistoryProvider', () => {
  it('adds a viewed restaurant and moves a repeat view to the front', () => {
    const { result } = renderHistory()

    act(() => result.current.addViewedRestaurant(venue('first')))
    act(() => result.current.addViewedRestaurant(venue('second')))
    act(() => result.current.addViewedRestaurant(venue('first')))

    expect(result.current.viewedRestaurants.map((item) => item.slug)).toEqual(['first', 'second'])
  })

  it('keeps only the twelve most recent restaurants', () => {
    const { result } = renderHistory()

    act(() => {
      for (let index = 0; index < 14; index += 1) {
        result.current.addViewedRestaurant(venue(`place-${index}`))
      }
    })

    expect(result.current.viewedRestaurants).toHaveLength(12)
    expect(result.current.viewedRestaurants[0].slug).toBe('place-13')
  })

  it('removes a single restaurant and clears the whole history', () => {
    const { result } = renderHistory()

    act(() => {
      result.current.addViewedRestaurant(venue('first'))
      result.current.addViewedRestaurant(venue('second'))
    })
    act(() => result.current.removeViewedRestaurant('first'))

    expect(result.current.viewedRestaurants.map((item) => item.slug)).toEqual(['second'])

    act(() => result.current.clearViewedRestaurants())

    expect(result.current.viewedRestaurants).toEqual([])
  })
})
