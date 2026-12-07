/**
 * Display helpers for a place's merged visit info.
 *
 * Opening hours arrive as free text from the Ghana Places Directory
 * ("Mo-Th 10:00-18:00 | Fr-Sa 10:00-22:00 | Su 13:00-22:00"), so the detail
 * page needs to tell two kinds of string apart: real timetables it can render
 * as a per-day table (the restaurant detail page's hours card), and advisory
 * prose ("Hours vary by workshop") it should show as-is. Anything that is
 * neither — provenance noise like "Unverified. Check with the venue." — is
 * filtered out of the page entirely.
 */

export const DAY_ORDER = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const

export type PlaceDay = (typeof DAY_ORDER)[number]

export type PlaceHoursDisplay =
  | { kind: 'table'; rows: { day: PlaceDay; value: string }[]; advisory: string | null }
  | { kind: 'note'; note: string }

type DayToken = PlaceDay | 'DAILY'

const DAY_TOKENS: Record<string, DayToken> = {
  mo: 'Monday', mon: 'Monday', monday: 'Monday',
  tu: 'Tuesday', tue: 'Tuesday', tues: 'Tuesday', tuesday: 'Tuesday',
  we: 'Wednesday', wed: 'Wednesday', weds: 'Wednesday', wednesday: 'Wednesday',
  th: 'Thursday', thu: 'Thursday', thur: 'Thursday', thurs: 'Thursday', thursday: 'Thursday',
  fr: 'Friday', fri: 'Friday', friday: 'Friday',
  sa: 'Saturday', sat: 'Saturday', saturday: 'Saturday',
  su: 'Sunday', sun: 'Sunday', sunday: 'Sunday',
  daily: 'DAILY', day: 'DAILY',
}

const TIME_RANGE = /(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})/

/** Provenance noise — never useful to a traveller. */
const BOILERPLATE_NOTE =
  /^(unverified\b|hours unverified\b|public visitor access unverified\b|confirm (trail and )?access locally\b)|check with the (venue|local)/i

const OPEN_ACCESS = /public (road|square|landscape|infrastructure)|open access|landmark|can change during events/i

function padHour(value: string): string {
  return value.length === 1 ? `0${value}` : value
}

function formatRange(match: RegExpMatchArray): string {
  return `${padHour(match[1])}:${match[2]}–${padHour(match[3])}:${match[4]}`
}

function cleanDayText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b(and\s+)?(public|statutory)\s+holidays?\b/g, ' ')
    .replace(/\b(generally|reported|published|approx(?:imately)?)\b/g, ' ')
    .replace(/[^a-z,\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function lookupDay(token: string): DayToken | undefined {
  return DAY_TOKENS[token] ?? DAY_TOKENS[token.replace(/s$/, '')]
}

/**
 * The day spec sits at the end of its chunk: leading words are source prose
 * ("Venue contact page lists Mon–Thu …"). Returns the trailing run of day
 * tokens and ranges, or null when the chunk ends on anything else.
 */
function parseDaySpec(text: string): Set<PlaceDay> | null {
  const cleaned = cleanDayText(text)
  if (!cleaned) return null

  const words = cleaned.split(/[\s,]+/).filter(Boolean)
  const isDayWord = (word: string): boolean => {
    const range = word.match(/^([a-z]+)-([a-z]+)$/)
    if (range) return Boolean(lookupDay(range[1]) && lookupDay(range[2]))
    return Boolean(lookupDay(word))
  }
  const run: string[] = []
  for (let i = words.length - 1; i >= 0; i -= 1) {
    const word = words[i]
    if (word === 'and') {
      if (run.length === 0) return null
      continue
    }
    if (!isDayWord(word)) break
    run.unshift(word)
  }
  if (run.length === 0) return null

  const days = new Set<PlaceDay>()
  for (const match of run.join(' ').replace(/\band\b/g, ' ').matchAll(/([a-z]+)(?:\s*-\s*([a-z]+))?/g)) {
    const start = lookupDay(match[1])
    const end = match[2] ? lookupDay(match[2]) : start
    if (!start || !end) return null
    if (start === 'DAILY' || end === 'DAILY') {
      DAY_ORDER.forEach((day) => days.add(day))
    } else {
      const from = DAY_ORDER.indexOf(start)
      const to = DAY_ORDER.indexOf(end)
      for (let i = from; i <= to; i += 1) days.add(DAY_ORDER[i])
    }
  }
  return days.size > 0 ? days : null
}

type Assignment = { day: PlaceDay; value: string }

type GroupResult =
  | { ok: true; assignments: Assignment[] }
  | { ok: false; advisory: boolean }

/** One segment: day(s) time-time pairs, or a "closed" day list. */
function parseGroup(raw: string): GroupResult {
  const text = raw.replace(/^[\s,.]+|[\s,.]+$/g, '')
  if (!text) return { ok: false, advisory: false }

  const closedFirst = text.match(/^closed\s+(.+)$/i)
  const closedLast = text.match(/^(.+?)\s+closed\.?$/i)
  const closedMatch = closedFirst ?? closedLast
  if (closedMatch) {
    const days = parseDaySpec(closedMatch[1])
    return days
      ? { ok: true, assignments: [...days].map((day) => ({ day, value: 'Closed' })) }
      : { ok: false, advisory: !/\d/.test(text) }
  }

  const ranges = [...text.matchAll(new RegExp(TIME_RANGE.source, 'g'))]
  if (ranges.length === 0) return { ok: false, advisory: !/\d/.test(text) }

  const assignments: Assignment[] = []
  let previousDays: Set<PlaceDay> | null = null
  let cursor = 0
  for (const match of ranges) {
    const dayText = text.slice(cursor, match.index ?? 0)
    let days: Set<PlaceDay> | null
    if (!dayText.trim()) {
      // Bare times inherit the previous pair's days ("Mo-Sa 09:00-12:00,
      // 13:00-17:00"), or mean Daily when the chunk has a single range.
      days = previousDays ?? (ranges.length === 1 ? parseDaySpec('daily') : null)
    } else {
      days = parseDaySpec(dayText)
    }
    if (!days) return { ok: false, advisory: !/\d/.test(dayText) }
    const value = formatRange(match)
    for (const day of days) assignments.push({ day, value })
    previousDays = days
    cursor = (match.index ?? 0) + match[0].length
  }

  // Trailing words may only be source qualifiers ("reported", "per the
  // venue's contact page…") — anything else means this is prose, not hours.
  const tail = text
    .slice(cursor)
    .replace(/\b(reported|published|per|according\s+to)\b.*$/i, '')
    .replace(/[\s,.]+/g, '')
  if (tail) return { ok: false, advisory: !/\d/.test(text.slice(cursor)) }

  return { ok: true, assignments }
}

/**
 * Parse a free-text hours string into per-day rows, or fall back to showing
 * the text as a note. Returns null when there is nothing to show at all.
 */
export function parsePlaceHours(raw: string | null | undefined): PlaceHoursDisplay | null {
  const original = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!original) return null
  const text = original.replace(/[–—−]/g, '-')

  const segments = text
    .split(/\s*[|;]\s*|\.\s+(?=[a-z])/i)
    .map((segment) => segment.trim())
    .filter(Boolean)

  const groups = segments.map(parseGroup)
  const parsed = groups.flatMap((group) => (group.ok ? [group] : []))
  const failed = groups.filter((group) => !group.ok)

  // Strict: every segment parsed. Lenient: unparseable segments may be dropped
  // when they carry no times of their own ("confirm announced evening access")
  // — they become an advisory under the table. Anything else is prose.
  const lenientlyOk = parsed.length > 0 && failed.every((group) => group.advisory)

  if (parsed.length === 0 || (failed.length > 0 && !lenientlyOk)) {
    const note = BOILERPLATE_NOTE.test(text)
      ? 'Hours not published yet'
      : OPEN_ACCESS.test(text)
        ? 'Open access — no fixed hours'
        : original
    return { kind: 'note', note }
  }

  const byDay = new Map<PlaceDay, string[]>()
  for (const group of parsed) {
    for (const { day, value } of group.assignments) {
      const values = byDay.get(day) ?? []
      if (value === 'Closed') {
        byDay.set(day, values.length > 0 ? values : ['Closed'])
      } else {
        const open = values.filter((entry) => entry !== 'Closed')
        if (!open.includes(value)) open.push(value)
        byDay.set(day, open)
      }
    }
  }

  const rows = DAY_ORDER.map((day) => {
    const values = (byDay.get(day) ?? []).filter((value) => value !== 'Closed')
    return { day, value: values.length > 0 ? values.join(', ') : 'Closed' }
  })

  const advisory = segments
    .filter((_, index) => !groups[index].ok)
    .join(' ')
    .trim()

  return { kind: 'table', rows, advisory: advisory || null }
}

export type PlaceOpenStatus = { open: boolean; text: string }

function rangesOf(row?: { day: PlaceDay; value: string }): [number, number][] {
  if (!row || row.value === 'Closed') return []
  return row.value.split(', ').flatMap((chunk) => {
    const match = chunk.match(/^(\d{2}):(\d{2})[–-](\d{2}):(\d{2})$/)
    return match
      ? [[Number(match[1]) * 60 + Number(match[2]), Number(match[3]) * 60 + Number(match[4])]]
      : []
  })
}

function clockLabel(minutes: number): string {
  if (minutes >= 24 * 60) return 'midnight'
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/**
 * Live open/closed status from the per-day table, in Ghana local time
 * (Africa/Accra, UTC+0 year round — resolved via Intl so a future change in
 * the zone rules cannot silently skew the answer).
 */
export function placeOpenStatus(
  rows: { day: PlaceDay; value: string }[] | null | undefined,
  now: Date = new Date(),
): PlaceOpenStatus | null {
  if (!rows || rows.length === 0) return null

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Accra',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const weekday = parts.find((part) => part.type === 'weekday')?.value as PlaceDay | undefined
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0)
  if (!weekday) return null

  const nowMinutes = hour * 60 + minute
  const todayIndex = rows.findIndex((row) => row.day === weekday)
  if (todayIndex < 0) return null

  for (const [start, end] of rangesOf(rows[todayIndex])) {
    if (nowMinutes >= start && nowMinutes < end) {
      return { open: true, text: `Open now · closes ${clockLabel(end)}` }
    }
  }

  const laterToday = rangesOf(rows[todayIndex]).find(([start]) => start > nowMinutes)
  if (laterToday) {
    return { open: false, text: `Closed now · opens ${clockLabel(laterToday[0])}` }
  }

  for (let i = 1; i <= rows.length; i += 1) {
    const row = rows[(todayIndex + i) % rows.length]
    const next = rangesOf(row)[0]
    if (next) {
      const when = i === 1 ? 'tomorrow' : row.day
      return { open: false, text: `Closed now · opens ${when} ${clockLabel(next[0])}` }
    }
  }
  return null
}

/**
 * Drop provenance boilerplate ("Unverified. Check with the venue or local
 * host.") and duplicate sentences across the note slots, keeping order.
 */
export function usefulNotes(...entries: (string | null | undefined)[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const entry of entries) {
    const text = String(entry ?? '').trim()
    if (!text || BOILERPLATE_NOTE.test(text)) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(text)
  }
  return out
}

/** Tidy a merged address and split it where a second address was concatenated. */
export function addressLines(address: string | null | undefined): string[] {
  const tidy = String(address ?? '')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/,\s*$/, '')
    .trim()
  if (!tidy) return []
  const split = tidy.match(/^(.*?\bGhana\b)\s+(.+)$/i)
  return split ? [split[1].trim(), split[2].trim()] : [tidy]
}
