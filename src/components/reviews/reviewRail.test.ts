import { describe, expect, it } from 'vitest'
import { toRailReview, type RailReviewSource } from './reviewRail'

function source(over: Partial<RailReviewSource> = {}): RailReviewSource {
  return {
    id: 'rev-1',
    rating: 5,
    title: 'Great visit',
    body: 'A lovely afternoon.',
    author: { name: 'Ama Mensah', photoURL: null },
    verified: false,
    visitedAt: '2026-02-10T00:00:00.000Z',
    createdAt: '2026-02-12T00:00:00.000Z',
    ...over,
  }
}

describe('toRailReview', () => {
  it('derives the avatar initial, date label and external source tag', () => {
    const review = toRailReview(
      source({ externalSource: 'TRIPADVISOR', externalPublishedOn: '2025-07-12T00:00:00.000Z' }),
    )

    expect(review.initial).toBe('AM')
    expect(review.dateLabel).toBe('July 12, 2025')
    expect(review.sourceLabel).toBe('Tripadvisor')
    expect(review.rating).toBe(5)
  })

  it('tags fictional samples as from TravioGhana', () => {
    const review = toRailReview(
      source({ isSample: true, author: { name: 'Grace Appiah', photoURL: null } }),
    )

    expect(review.sourceLabel).toBe('from TravioGhana')
    expect(review.isSample).toBe(true)
    expect(review.initial).toBe('GA')
  })

  it('seeds a stable 4 or 5 rating when a review has none', () => {
    const first = toRailReview(source({ id: 'unrated-1', rating: null }))
    const again = toRailReview(source({ id: 'unrated-1', rating: null }))
    const other = toRailReview(source({ id: 'unrated-2', rating: null }))

    expect([4, 5]).toContain(first.rating)
    expect(first.rating).toBe(again.rating)
    expect([4, 5]).toContain(other.rating)
  })
})
