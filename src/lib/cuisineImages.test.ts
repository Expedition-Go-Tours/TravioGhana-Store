import { describe, expect, it } from 'vitest'
import { CUISINE_IMAGE_SETS, cuisineImage, cuisineWeekIndex } from './cuisineImages'

describe('cuisine images', () => {
  it('gives every cuisine five photos', () => {
    for (const [key, set] of Object.entries(CUISINE_IMAGE_SETS)) {
      expect(set, key).toHaveLength(5)
    }
  })

  it('never shows the same photo on two cuisines', () => {
    // The bug this replaced: Ghanaian and African borrowed one venue cover.
    const seen = new Map<string, string>()
    for (const [key, set] of Object.entries(CUISINE_IMAGE_SETS)) {
      for (const url of set) {
        expect(seen.get(url) ?? key, `duplicate photo between ${seen.get(url)} and ${key}`).toBe(key)
        seen.set(url, key)
      }
    }
    expect(seen.size).toBe(Object.keys(CUISINE_IMAGE_SETS).length * 5)
  })

  it('cycles through all five photos week by week and repeats', () => {
    const monday = (weekOffset: number) => {
      // A known Monday, stepped in whole weeks — the rotation boundary.
      const date = new Date(Date.UTC(2026, 11, 7))
      date.setUTCDate(date.getUTCDate() + weekOffset * 7)
      return date
    }

    const firstCycle = [0, 1, 2, 3, 4].map((week) => cuisineImage('ghanaian', monday(week)))
    expect(new Set(firstCycle).size).toBe(5)

    // Week six returns to week one's photo: a rotation, not a shuffle.
    expect(cuisineImage('ghanaian', monday(5))).toBe(firstCycle[0])
  })

  it('is stable inside a week', () => {
    const monday = new Date(Date.UTC(2026, 11, 7))
    const sunday = new Date(Date.UTC(2026, 11, 13))
    expect(cuisineImage('italian', monday)).toBe(cuisineImage('italian', sunday))
    expect(cuisineWeekIndex(monday)).toBe(cuisineWeekIndex(sunday))
  })

  it('returns null for a cuisine with no set', () => {
    expect(cuisineImage('martian')).toBeNull()
    expect(cuisineImage(null)).toBeNull()
  })
})
