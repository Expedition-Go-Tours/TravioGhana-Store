import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearRecentPlaces,
  formatRecentViewedTime,
  readRecentPlaces,
  recordRecentPlace,
} from './placeHistory'

describe('placeHistory', () => {
  beforeEach(() => {
    clearRecentPlaces()
  })

  it('formats relative viewed times for the Continue Exploring card', () => {
    const now = Date.UTC(2026, 11, 14, 12, 0, 0)
    expect(formatRecentViewedTime(now - 30_000, now)).toBe('just now')
    expect(formatRecentViewedTime(now - 18 * 60_000, now)).toBe('18m ago')
    expect(formatRecentViewedTime(now - 5 * 3_600_000, now)).toBe('5h ago')
    expect(formatRecentViewedTime(now - 26 * 3_600_000, now)).toBe('yesterday')
    expect(formatRecentViewedTime(now - 3 * 86_400_000, now)).toBe('3d ago')
  })

  it('records the latest place first and clears the history', () => {
    recordRecentPlace({
      id: 'p1',
      slug: 'kakum-national-park',
      name: 'Kakum National Park',
      image: null,
      town: 'Cape Coast',
      region: 'Central',
      category: 'Nature & Wildlife',
      tripadvisorRating: 4.6,
      tripadvisorReviewCount: 637,
      startingPrice: 65,
      tourCount: 4,
    })
    recordRecentPlace({
      id: 'p2',
      slug: 'cape-coast-castle',
      name: 'Cape Coast Castle',
      image: null,
      town: 'Cape Coast',
      region: 'Central',
      category: 'Heritage & History',
      tourCount: 3,
    })

    expect(readRecentPlaces().map((place) => place.slug)).toEqual([
      'cape-coast-castle',
      'kakum-national-park',
    ])

    clearRecentPlaces()
    expect(readRecentPlaces()).toEqual([])
  })
})
