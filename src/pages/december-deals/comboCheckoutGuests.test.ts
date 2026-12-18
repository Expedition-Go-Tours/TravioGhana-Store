import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  areAllComboGuestsValid,
  buildComboConfirmItems,
  buildComboQuoteItems,
  formatGuestCount,
  guestCountFromTravelers,
  type ComboTourGuestSnapshot,
} from './comboCheckoutGuests'

const tours = [{ id: 'tour-a' }, { id: 'tour-b' }]
const dates = { 'tour-a': '2026-12-20', 'tour-b': '2026-12-21' }
const optionIdFor = () => undefined

function snapshot(adults: number, children = 0, valid = true): ComboTourGuestSnapshot {
  const travelersPayload = { adults, ...(children ? { children } : {}) }
  return { travelersPayload, totalTravelers: adults + children, valid }
}

describe('combo per-tour guest helpers', () => {
  it('builds quote items with each tour carrying its own guest payload', () => {
    const items = buildComboQuoteItems(
      tours,
      dates,
      { 'tour-a': snapshot(1), 'tour-b': snapshot(2, 1) },
      optionIdFor,
    )

    expect(items).toEqual([
      { tourId: 'tour-a', travelDate: '2026-12-20', optionId: undefined, travelers: { adults: 1 } },
      { tourId: 'tour-b', travelDate: '2026-12-21', optionId: undefined, travelers: { adults: 2, children: 1 } },
    ])
  })

  it('builds confirm items with per-tour counts plus shared contact and pickup fields', () => {
    const shared = {
      phoneNumber: '+233241234567',
      location: 'Accra',
      details: [{ name: 'Ama Guest', ageGroup: 'adult' }],
    }
    const items = buildComboConfirmItems(
      tours,
      dates,
      { 'tour-a': snapshot(1), 'tour-b': snapshot(3) },
      () => 'option-1',
      shared,
    )

    expect(items[0].travelers).toEqual({
      adults: 1,
      phoneNumber: '+233241234567',
      location: 'Accra',
      details: [{ name: 'Ama Guest', ageGroup: 'adult' }],
    })
    expect(items[1].travelers).toEqual({
      adults: 3,
      phoneNumber: '+233241234567',
      location: 'Accra',
      details: [{ name: 'Ama Guest', ageGroup: 'adult' }],
    })
    expect(items[0].optionId).toBe('option-1')
  })

  it('requires every selected tour to have a valid guest snapshot', () => {
    expect(areAllComboGuestsValid(tours, { 'tour-a': snapshot(1) })).toBe(false)
    expect(areAllComboGuestsValid(tours, { 'tour-a': snapshot(1), 'tour-b': snapshot(1, 0, false) })).toBe(false)
    expect(areAllComboGuestsValid(tours, { 'tour-a': snapshot(1), 'tour-b': snapshot(2) })).toBe(true)
    expect(areAllComboGuestsValid([], {})).toBe(false)
  })

  it('formats singular and plural guest counts', () => {
    expect(formatGuestCount(1)).toBe('1 guest')
    expect(formatGuestCount(3)).toBe('3 guests')
  })

  it('counts numeric traveler buckets and ignores shared contact fields', () => {
    expect(guestCountFromTravelers({
      adults: 2,
      children: 1,
      infants: 0,
      phoneNumber: '+233241234567',
      location: 'Accra',
      details: [{ name: 'Ama', ageGroup: 'adult' }],
    })).toBe(3)
    expect(guestCountFromTravelers(null)).toBe(0)
  })
})

describe('per-tour guest UI structure and responsiveness', () => {
  const page = readFileSync(resolve(process.cwd(), 'src/pages/december-deals/ComboCheckoutPage.tsx'), 'utf8')
  const css = readFileSync(resolve(process.cwd(), 'src/pages/december-deals/ComboCheckoutPage.css'), 'utf8')

  it('renders a guest selector for each tour card with a 1-adult combo seed', () => {
    expect(page).toMatch(/<ComboTourCard[\s\S]*onGuestsChange=\{handleTourGuestsChange\}/)
    expect(page).toMatch(/useTravelerSelection\(tour,\s*\{\s*defaultAdultCount:\s*1\s*\}\)/)
    expect(page).not.toContain('The same group travels on every tour in the combo')
  })

  it('has mobile-safe guest row styling and non-shrinking steppers', () => {
    expect(css).toMatch(/\.dc-tour-guests\s*\{[^}]*border-top/)
    expect(css).toMatch(/\.dc-traveler-copy\s*\{[^}]*min-width:\s*0/)
    expect(css).toMatch(/\.dc-stepper\s*\{[^}]*flex-shrink:\s*0/)
    expect(css).toMatch(/@media \(max-width: 640px\)[\s\S]*\.dc-tour-guests \.dc-traveler-row\s*\{/)
  })
})
