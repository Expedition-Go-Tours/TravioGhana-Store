import { addDays, addMonths, endOfMonth, format, startOfMonth } from 'date-fns'
import type { ApiCalendarDay } from './staysApi'

export interface CalendarAvailabilityWindow {
  from: string
  to: string
}

/** Local calendar date as YYYY-MM-DD (matches the Stays API wire format). */
export function localIsoDay(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Inclusive month window for the calendar's visible month(s). */
export function calendarAvailabilityWindow(
  month: Date,
  numberOfMonths: number,
): CalendarAvailabilityWindow {
  const start = startOfMonth(month)
  const end = endOfMonth(addMonths(start, Math.max(1, numberOfMonths) - 1))
  return { from: localIsoDay(start), to: localIsoDay(end) }
}

/** Compact label shown inside a calendar day cell. */
export function calendarDayStatusLabel(day: ApiCalendarDay): string {
  if (day.status === 'closed') return 'Closed'
  if (day.status === 'sold_out') return 'Sold out'
  const count = Math.max(0, Number(day.availableRooms) || 0)
  if (count <= 0) return 'Sold out'
  return `${count} ${count === 1 ? 'room' : 'rooms'} left`
}

/** Full accessible/tooltip description for a calendar day. */
export function calendarDayStatusDescription(day: ApiCalendarDay): string {
  if (day.status === 'closed') return 'Closed'
  if (day.status === 'sold_out') return 'Sold out'
  const count = Math.max(0, Number(day.availableRooms) || 0)
  if (count <= 0) return 'Sold out'
  return `${count} ${count === 1 ? 'room' : 'rooms'} available`
}

/**
 * Validate a selected stay range against the loaded calendar days.
 *
 * Stay availability is per night: a booking occupies [checkIn, checkOut), so
 * the checkout date itself may be sold out as long as the previous night is
 * available. Unknown dates (still loading / unavailable data) are allowed —
 * the authoritative range endpoint still validates the final booking.
 */
export function validateAvailabilityRange(
  from: Date,
  to: Date | undefined,
  availability: Record<string, ApiCalendarDay> | undefined,
): string | null {
  if (!availability) return null

  const fromDay = availability[localIsoDay(from)]
  if (fromDay) {
    if (fromDay.status === 'sold_out') {
      return `No rooms are available on ${format(from, 'MMM d')}.`
    }
    if (fromDay.status === 'closed') {
      return `The property is closed on ${format(from, 'MMM d')}.`
    }
    if (fromDay.closedToArrival) {
      return `${format(from, 'MMM d')} is closed to arrival.`
    }
  }

  if (!to) return null
  if (to.getTime() <= from.getTime()) {
    return 'Choose a check-out date after check-in.'
  }

  const checkoutDay = availability[localIsoDay(to)]
  if (checkoutDay?.closedToDeparture) {
    return `${format(to, 'MMM d')} is closed to departure.`
  }

  let nights = 0
  let minStay = 0
  let maxStay: number | null = null

  for (let cursor = from; cursor < to; cursor = addDays(cursor, 1)) {
    nights += 1
    const day = availability[localIsoDay(cursor)]
    if (!day) continue
    if (day.status === 'sold_out') {
      return `No rooms are available on ${format(cursor, 'MMM d')}.`
    }
    if (day.status === 'closed') {
      return `The property is closed on ${format(cursor, 'MMM d')}.`
    }
    if (day.minStay != null && day.minStay > minStay) {
      minStay = Number(day.minStay) || 0
    }
    if (day.maxStay != null) {
      const value = Number(day.maxStay)
      maxStay = maxStay == null ? value : Math.min(maxStay, value)
    }
  }

  if (minStay > 0 && nights < minStay) {
    return `Minimum stay is ${minStay} nights for these dates.`
  }
  if (maxStay != null && nights > maxStay) {
    return `Maximum stay is ${maxStay} nights for these dates.`
  }
  return null
}
