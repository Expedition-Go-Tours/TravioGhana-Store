import { describe, expect, it } from 'vitest'
import type { ApiCalendarDay } from './staysApi'
import {
  calendarAvailabilityWindow,
  calendarDayStatusDescription,
  calendarDayStatusLabel,
  localIsoDay,
  validateAvailabilityRange,
} from './stayCalendar'

function day(overrides: Partial<ApiCalendarDay> = {}): ApiCalendarDay {
  return {
    date: '2026-12-20',
    status: 'available',
    availableRooms: 3,
    totalRooms: 4,
    ...overrides,
  }
}

function d(dayOfMonth: number): Date {
  return new Date(2026, 11, dayOfMonth)
}

describe('stay calendar helpers', () => {
  it('builds an inclusive month window for one or two visible months', () => {
    expect(calendarAvailabilityWindow(d(20), 2)).toEqual({
      from: '2026-12-01',
      to: '2027-01-31',
    })
    expect(calendarAvailabilityWindow(d(20), 1)).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    })
    expect(localIsoDay(d(5))).toBe('2026-12-05')
  })

  it('formats room counts and statuses for day cells', () => {
    expect(calendarDayStatusLabel(day({ availableRooms: 3 }))).toBe('3 rooms left')
    expect(calendarDayStatusLabel(day({ status: 'limited', availableRooms: 1 }))).toBe('1 room left')
    expect(calendarDayStatusLabel(day({ status: 'sold_out', availableRooms: 0 }))).toBe('Sold out')
    expect(calendarDayStatusLabel(day({ status: 'closed', availableRooms: 0 }))).toBe('Closed')
    expect(calendarDayStatusDescription(day({ availableRooms: 2 }))).toBe('2 rooms available')
    expect(calendarDayStatusDescription(day({ status: 'sold_out', availableRooms: 0 }))).toBe('Sold out')
  })

  it('rejects a sold-out or closed check-in date', () => {
    expect(validateAvailabilityRange(d(20), undefined, {
      '2026-12-20': day({ status: 'sold_out', availableRooms: 0 }),
    })).toBe('No rooms are available on Dec 20.')

    expect(validateAvailabilityRange(d(20), undefined, {
      '2026-12-20': day({ status: 'closed', availableRooms: 0 }),
    })).toBe('The property is closed on Dec 20.')

    expect(validateAvailabilityRange(d(20), undefined, {
      '2026-12-20': day({ closedToArrival: true }),
    })).toBe('Dec 20 is closed to arrival.')
  })

  it('allows checkout on a sold-out day when all stay nights are available', () => {
    const availability = {
      '2026-12-20': day({ date: '2026-12-20', availableRooms: 3 }),
      '2026-12-21': day({ date: '2026-12-21', availableRooms: 2 }),
      '2026-12-22': day({ date: '2026-12-22', status: 'sold_out' as const, availableRooms: 0 }),
    }
    expect(validateAvailabilityRange(d(20), d(22), availability)).toBeNull()
  })

  it('rejects a range containing a sold-out night in the middle', () => {
    const availability = {
      '2026-12-20': day({ date: '2026-12-20' }),
      '2026-12-21': day({ date: '2026-12-21', status: 'sold_out' as const, availableRooms: 0 }),
      '2026-12-22': day({ date: '2026-12-22' }),
    }
    expect(validateAvailabilityRange(d(20), d(23), availability))
      .toBe('No rooms are available on Dec 21.')
  })

  it('checks closed-to-departure on checkout, and min/max stay limits', () => {
    expect(validateAvailabilityRange(d(20), d(22), {
      '2026-12-20': day({ date: '2026-12-20' }),
      '2026-12-21': day({ date: '2026-12-21' }),
      '2026-12-22': day({ date: '2026-12-22', closedToDeparture: true }),
    })).toBe('Dec 22 is closed to departure.')

    expect(validateAvailabilityRange(d(20), d(21), {
      '2026-12-20': day({ date: '2026-12-20', minStay: 2 }),
    })).toBe('Minimum stay is 2 nights for these dates.')

    expect(validateAvailabilityRange(d(20), d(20), {
      '2026-12-20': day({ date: '2026-12-20' }),
    })).toBe('Choose a check-out date after check-in.')

    expect(validateAvailabilityRange(d(20), d(24), {
      '2026-12-20': day({ date: '2026-12-20', maxStay: 3 }),
    })).toBe('Maximum stay is 3 nights for these dates.')
  })

  it('does not block selection when a day has not loaded yet', () => {
    expect(validateAvailabilityRange(d(20), d(22), {})).toBeNull()
    expect(validateAvailabilityRange(d(20), d(22), undefined)).toBeNull()
  })
})
