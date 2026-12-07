import { describe, expect, it } from 'vitest'
import {
  addressLines,
  parsePlaceHours,
  placeOpenStatus,
  usefulNotes,
  type PlaceDay,
} from './placeVisitInfo'

const WEEK: PlaceDay[] = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
]
const allDays = (value: string) => WEEK.map((day) => ({ day, value }))

describe('parsePlaceHours', () => {
  it('parses segmented day-range timetables into per-day rows', () => {
    const parsed = parsePlaceHours('Mo-Th 10:00-18:00 | Fr-Sa 10:00-22:00 | Su 13:00-22:00')
    expect(parsed).toEqual({
      kind: 'table',
      advisory: null,
      rows: [
        { day: 'Monday', value: '10:00–18:00' },
        { day: 'Tuesday', value: '10:00–18:00' },
        { day: 'Wednesday', value: '10:00–18:00' },
        { day: 'Thursday', value: '10:00–18:00' },
        { day: 'Friday', value: '10:00–22:00' },
        { day: 'Saturday', value: '10:00–22:00' },
        { day: 'Sunday', value: '13:00–22:00' },
      ],
    })
  })

  it('expands full-week forms and en dashes', () => {
    const parsed = parsePlaceHours('Mon–Sun 07:00–17:00')
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows.map((row) => row.value)).toEqual(Array(7).fill('07:00–17:00'))
  })

  it('handles day lists and leaves unlisted days closed', () => {
    const parsed = parsePlaceHours('We,Th,Su 12:00-20:00 | Fr-Sa 12:00-22:00')
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows).toContainEqual({ day: 'Wednesday', value: '12:00–20:00' })
    expect(parsed.rows).toContainEqual({ day: 'Saturday', value: '12:00–22:00' })
    expect(parsed.rows).toContainEqual({ day: 'Monday', value: 'Closed' })
    expect(parsed.rows).toContainEqual({ day: 'Tuesday', value: 'Closed' })
  })

  it('marks closed days from "closed …" segments', () => {
    const parsed = parsePlaceHours('Mon–Sat 08:00–17:00; closed Sundays and public holidays')
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows).toContainEqual({ day: 'Saturday', value: '08:00–17:00' })
    expect(parsed.rows).toContainEqual({ day: 'Sunday', value: 'Closed' })
  })

  it('parses "Daily", strips source qualifiers, and keeps advisory prose', () => {
    const parsed = parsePlaceHours('Daily 09:00–16:30 published; confirm announced evening access')
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows.every((row) => row.value === '09:00–16:30')).toBe(true)
    expect(parsed.advisory).toBe('confirm announced evening access')
  })

  it('accepts a bare weekday list', () => {
    const parsed = parsePlaceHours(
      'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday 09:00-17:00',
    )
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows.every((row) => row.value === '09:00–17:00')).toBe(true)
  })

  it('keeps multiple ranges per day in source order', () => {
    const parsed = parsePlaceHours('Mo 22:00-00:00 | Tu-Su 00:00-17:30 | Tu-Sa 22:00-23:45')
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows).toContainEqual({ day: 'Monday', value: '22:00–00:00' })
    expect(parsed.rows).toContainEqual({ day: 'Tuesday', value: '00:00–17:30, 22:00–23:45' })
    expect(parsed.rows).toContainEqual({ day: 'Sunday', value: '00:00–17:30' })
  })

  it('splits comma-separated day pairs within one segment', () => {
    const parsed = parsePlaceHours('Mon–Sat 09:00–21:00, Sun and public holidays 10:00–21:00')
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows).toContainEqual({ day: 'Saturday', value: '09:00–21:00' })
    expect(parsed.rows).toContainEqual({ day: 'Sunday', value: '10:00–21:00' })
  })

  it('handles period-separated timetables with a trailing closed day', () => {
    const parsed = parsePlaceHours('Mon–Fri 09:00–16:00. Sat 10:00–15:00. Sun closed.')
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows).toContainEqual({ day: 'Friday', value: '09:00–16:00' })
    expect(parsed.rows).toContainEqual({ day: 'Saturday', value: '10:00–15:00' })
    expect(parsed.rows).toContainEqual({ day: 'Sunday', value: 'Closed' })
  })

  it('reads the day spec past leading source prose', () => {
    const parsed = parsePlaceHours(
      'Venue contact page lists Mon–Thu 08:00–00:00, Fri–Sat 08:00–01:00, Sun 12:00–00:00.',
    )
    expect(parsed?.kind).toBe('table')
    if (parsed?.kind !== 'table') return
    expect(parsed.rows).toContainEqual({ day: 'Monday', value: '08:00–00:00' })
    expect(parsed.rows).toContainEqual({ day: 'Saturday', value: '08:00–01:00' })
    expect(parsed.rows).toContainEqual({ day: 'Sunday', value: '12:00–00:00' })
  })

  it('falls back to a note for prose hours', () => {
    expect(parsePlaceHours('Hours vary by workshop')).toEqual({
      kind: 'note',
      note: 'Hours vary by workshop',
    })
    expect(parsePlaceHours('Cruise schedule applies')).toEqual({
      kind: 'note',
      note: 'Cruise schedule applies',
    })
  })

  it('collapses provenance noise and open-access statements', () => {
    expect(parsePlaceHours('Unverified; confirm with venue or local guide')).toEqual({
      kind: 'note',
      note: 'Hours not published yet',
    })
    expect(parsePlaceHours('Public road infrastructure')).toEqual({
      kind: 'note',
      note: 'Open access — no fixed hours',
    })
  })

  it('refuses to invent a table from partial prose times', () => {
    const raw = 'Google Maps showed Thu 09:00–17:00 and Fri opening at 09:00; full hours unverified'
    expect(parsePlaceHours(raw)).toEqual({ kind: 'note', note: raw })
  })

  it('returns null for empty input', () => {
    expect(parsePlaceHours(null)).toBeNull()
    expect(parsePlaceHours('   ')).toBeNull()
  })
})

describe('usefulNotes', () => {
  it('drops provenance boilerplate and duplicates, keeping order', () => {
    expect(
      usefulNotes(
        'Confirm which rides and water activities are running',
        'Unverified. Check with the venue or local host.',
        'Confirm which rides and water activities are running',
        'Respect service times.',
      ),
    ).toEqual(['Confirm which rides and water activities are running', 'Respect service times.'])
  })

  it('drops "Unverified; confirm with venue or local guide"', () => {
    expect(usefulNotes('Unverified; confirm with venue or local guide', 'Arrange a local guide.')).toEqual([
      'Arrange a local guide.',
    ])
  })
})

describe('placeOpenStatus', () => {
  it('reports open places with the closing time (Ghana local time)', () => {
    // 2026-12-07 is a Monday; Africa/Accra is UTC+0.
    expect(placeOpenStatus(allDays('10:00–18:00'), new Date('2026-12-07T12:00:00Z'))).toEqual({
      open: true,
      text: 'Open now · closes 18:00',
    })
  })

  it('reports closed before opening, with the same-day opening time', () => {
    expect(placeOpenStatus(allDays('10:00–18:00'), new Date('2026-12-07T08:00:00Z'))).toEqual({
      open: false,
      text: 'Closed now · opens 10:00',
    })
  })

  it('points at tomorrow after closing', () => {
    expect(placeOpenStatus(allDays('10:00–18:00'), new Date('2026-12-07T19:30:00Z'))).toEqual({
      open: false,
      text: 'Closed now · opens tomorrow 10:00',
    })
  })

  it('skips closed days when finding the next opening', () => {
    const rows = allDays('09:00–17:00').map((row) =>
      row.day === 'Sunday' ? { ...row, value: 'Closed' } : row,
    )
    expect(placeOpenStatus(rows, new Date('2026-12-05T23:00:00Z'))).toEqual({
      open: false,
      text: 'Closed now · opens Monday 09:00',
    })
  })

  it('understands split-day schedules', () => {
    const rows = allDays('00:00–17:30, 22:00–23:45')
    expect(placeOpenStatus(rows, new Date('2026-12-07T23:00:00Z'))).toEqual({
      open: true,
      text: 'Open now · closes 23:45',
    })
    expect(placeOpenStatus(rows, new Date('2026-12-07T18:00:00Z'))).toEqual({
      open: false,
      text: 'Closed now · opens 22:00',
    })
  })

  it('returns null without a table', () => {
    expect(placeOpenStatus(null)).toBeNull()
  })
})

describe('addressLines', () => {
  it('splits concatenated addresses at the Ghana boundary', () => {
    expect(
      addressLines(
        'Manchester road 1288,Adenta Municipality Ghana Lakeview Road Adenta Lakeside Estate Community 1',
      ),
    ).toEqual([
      'Manchester road 1288, Adenta Municipality Ghana',
      'Lakeview Road Adenta Lakeside Estate Community 1',
    ])
  })

  it('tidies comma spacing for single addresses', () => {
    expect(addressLines('Victoria Road , Cape Coast')).toEqual(['Victoria Road, Cape Coast'])
    expect(addressLines(null)).toEqual([])
  })
})
