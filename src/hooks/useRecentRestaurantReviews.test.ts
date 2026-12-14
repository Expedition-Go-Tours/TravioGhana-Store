import { describe, expect, it } from 'vitest'
import { mixRecentReviews } from './useRecentRestaurantReviews'

function review(id: string, venueId: string) {
  return { id, venueId }
}

describe('mixRecentReviews', () => {
  it('spreads reviews across restaurants and never runs more than two from one venue', () => {
    const pooled = [
      review('a1', 'a'), review('a2', 'a'), review('a3', 'a'),
      review('b1', 'b'), review('b2', 'b'),
      review('c1', 'c'), review('c2', 'c'),
    ]
    const mixed = mixRecentReviews(pooled, 6)

    expect(mixed).toHaveLength(6)
    expect(mixed.map((r) => r.venueId)).toEqual(['a', 'b', 'c', 'a', 'b', 'c'])
    let run = 0
    let previous = ''
    for (const item of mixed) {
      run = item.venueId === previous ? run + 1 : 1
      previous = item.venueId
      expect(run).toBeLessThanOrEqual(2)
    }
    // A single restaurant never contributes more than two cards.
    for (const venueId of ['a', 'b', 'c']) {
      expect(mixed.filter((r) => r.venueId === venueId).length).toBeLessThanOrEqual(2)
    }
  })

  it('returns one card per venue when enough venues are present', () => {
    const pooled = ['a', 'b', 'c', 'd', 'e', 'f'].map((venueId, i) => review(String(i), venueId))
    expect(mixRecentReviews(pooled, 6).map((r) => r.venueId)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })
})
