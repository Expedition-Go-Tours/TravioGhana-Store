/**
 * Shared persistence for the navbar "new bookings" badge marker.
 *
 * The navbar shows a badge while the number of the user's active bookings
 * (bookingsCount) is higher than the last count the user has seen. That "seen"
 * number lives in localStorage so it survives reloads and can be shared by
 * every entry point that surfaces the bookings list (navbar icon, dashboard
 * top tab, bottom bar, mobile drawer).
 *
 * Tours and Stays keep separate markers so opening one vertical's list never
 * suppresses the other vertical's badge.
 */

export type BookingsBadgeScope = 'tours' | 'stays'

const BOOKINGS_SEEN_KEYS: Record<BookingsBadgeScope, string> = {
  tours: 'navBookingsSeen',
  stays: 'navBookingsSeen:stays',
}

function storageKey(scope: BookingsBadgeScope): string {
  return BOOKINGS_SEEN_KEYS[scope]
}

export function readBookingsSeen(scope: BookingsBadgeScope = 'tours'): number {
  try {
    return Number(localStorage.getItem(storageKey(scope)) ?? 0) || 0
  } catch {
    return 0
  }
}

export function writeBookingsSeen(count: number, scope: BookingsBadgeScope = 'tours'): void {
  try {
    localStorage.setItem(storageKey(scope), String(count))
  } catch {
    /* storage unavailable */
  }
}
