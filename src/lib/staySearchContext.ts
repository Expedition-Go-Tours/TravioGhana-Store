import { addDaysIso, todayIsoDate } from './staysScope'

export interface StaySearchContext {
  checkIn: string
  checkOut: string
  guests: string
}

export const DEFAULT_STAY_GUESTS = '1 room · 2 guests'

/** The date/guest context carried by every stays search URL. */
export function currentStaySearchContext(search: string): StaySearchContext {
  const params = new URLSearchParams(search)
  const checkIn = params.get('checkIn') || addDaysIso(todayIsoDate(), 1)
  const requestedCheckOut = params.get('checkOut') || ''
  const checkOut = requestedCheckOut && requestedCheckOut > checkIn
    ? requestedCheckOut
    : addDaysIso(checkIn, 3)
  const guests = params.get('guests') || DEFAULT_STAY_GUESTS
  return { checkIn, checkOut, guests }
}

export function buildStayDetailHref(
  slug: string,
  context: StaySearchContext,
): string {
  const params = new URLSearchParams({
    checkIn: context.checkIn,
    checkOut: context.checkOut,
    guests: context.guests,
  })
  return `/stays/${encodeURIComponent(slug)}?${params.toString()}`
}

export function parseStayGuestSummary(value: string): {
  adults: number
  children: number
  childAges: number[]
  rooms: number
} {
  const roomsMatch = /(\d+)\s+rooms?/i.exec(value)
  const guestsMatch = /(\d+)\s+guests?/i.exec(value)
  const rooms = Math.max(1, Number(roomsMatch?.[1]) || 1)
  const guests = Math.max(1, Number(guestsMatch?.[1]) || 2)
  const adults = Math.min(30, guests)
  return {
    adults,
    children: 0,
    childAges: [],
    rooms: Math.min(rooms, adults),
  }
}
