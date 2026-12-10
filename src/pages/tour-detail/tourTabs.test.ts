import { describe, expect, it } from 'vitest'
import { TOUR_TAB_IDS, TOUR_TAB_KEYS, resolveActiveTab, tabKeyFromHash } from './tourTabs'

const tops = (values: number[]) => TOUR_TAB_KEYS.map((key, i) => ({ key, top: values[i] }))

describe('resolveActiveTab', () => {
  it('keeps overview active above the first panel', () => {
    expect(resolveActiveTab(tops([500, 1200, 2400, 3200]), 120, false)).toBe('overview')
  })

  it('advances as each panel crosses the activation line', () => {
    expect(resolveActiveTab(tops([-200, 121, 2400, 3200]), 120, false)).toBe('overview')
    expect(resolveActiveTab(tops([-200, 119, 2400, 3200]), 120, false)).toBe('additional')
    expect(resolveActiveTab(tops([-200, -400, 119, 3200]), 120, false)).toBe('reviews')
    expect(resolveActiveTab(tops([-200, -400, -800, 119]), 120, false)).toBe('supplier')
  })

  it('steps back when scrolling up', () => {
    expect(resolveActiveTab(tops([-200, -400, 121, 3200]), 120, false)).toBe('additional')
  })

  it('pins the final tab at the bottom of the page', () => {
    expect(resolveActiveTab(tops([-200, -400, 121, 3200]), 120, true)).toBe('supplier')
  })

  it('ignores panels that are not mounted', () => {
    expect(resolveActiveTab([
      { key: 'overview', top: -100 },
      { key: 'additional', top: -50 },
      { key: 'reviews', top: Number.POSITIVE_INFINITY },
      { key: 'supplier', top: Number.POSITIVE_INFINITY },
    ], 120, false)).toBe('additional')
  })
})

describe('tabKeyFromHash', () => {
  it('maps the legacy #reviews deep link used by the review flow', () => {
    expect(tabKeyFromHash('#reviews')).toBe('reviews')
  })

  it('maps every panel id, with or without the leading #', () => {
    expect(tabKeyFromHash(`#${TOUR_TAB_IDS.overview}`)).toBe('overview')
    expect(tabKeyFromHash(TOUR_TAB_IDS.additional)).toBe('additional')
    expect(tabKeyFromHash(`#${TOUR_TAB_IDS.supplier}`)).toBe('supplier')
  })

  it('decodes percent-encoded hashes', () => {
    expect(tabKeyFromHash('#tour%2Dtab-reviews')).toBe('reviews')
  })

  it('ignores unrelated or empty hashes', () => {
    expect(tabKeyFromHash('')).toBeNull()
    expect(tabKeyFromHash('#')).toBeNull()
    expect(tabKeyFromHash('#section-2')).toBeNull()
    expect(tabKeyFromHash('#tour-tab-unknown')).toBeNull()
  })
})
