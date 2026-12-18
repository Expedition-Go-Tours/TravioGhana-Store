import type { ComboCheckoutItemInput } from '../../hooks/useDecemberDeals'

export interface ComboTourGuestSnapshot {
  travelersPayload: Record<string, number>
  totalTravelers: number
  valid: boolean
}

export interface ComboSharedTravelerFields {
  phoneNumber: string
  location?: string
  details: { name: string; ageGroup: string }[]
}

/** "1 guest" / "2 guests" — used in per-tour summaries. */
export function formatGuestCount(count: number): string {
  return `${count} ${count === 1 ? 'guest' : 'guests'}`
}

/**
 * Count the numeric traveler buckets stored on a combo group item. Shared
 * contact fields (phoneNumber, location, details[]) are ignored.
 */
export function guestCountFromTravelers(
  travelers: Record<string, unknown> | null | undefined,
): number {
  if (!travelers || typeof travelers !== 'object') return 0
  return Object.values(travelers).reduce<number>(
    (sum, value) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? sum + value : sum),
    0,
  )
}

export function areAllComboGuestsValid<T extends { id: string }>(
  tours: T[],
  travelersByTour: Record<string, ComboTourGuestSnapshot | undefined>,
): boolean {
  return tours.length > 0 && tours.every((tour) => travelersByTour[tour.id]?.valid === true)
}

/** Build quote items where every tour carries its own guest counts. */
export function buildComboQuoteItems<T extends { id: string }>(
  tours: T[],
  dates: Record<string, string>,
  travelersByTour: Record<string, ComboTourGuestSnapshot | undefined>,
  optionIdFor: (tour: T) => string | undefined,
): ComboCheckoutItemInput[] {
  return tours.map((tour) => ({
    tourId: tour.id,
    travelDate: dates[tour.id] || '',
    optionId: optionIdFor(tour) || undefined,
    travelers: travelersByTour[tour.id]?.travelersPayload || {},
  }))
}

/** Build confirm items: per-tour guest counts + shared contact/pickup fields. */
export function buildComboConfirmItems<T extends { id: string }>(
  tours: T[],
  dates: Record<string, string>,
  travelersByTour: Record<string, ComboTourGuestSnapshot | undefined>,
  optionIdFor: (tour: T) => string | undefined,
  shared: ComboSharedTravelerFields,
): ComboCheckoutItemInput[] {
  return tours.map((tour) => ({
    tourId: tour.id,
    travelDate: dates[tour.id],
    optionId: optionIdFor(tour),
    travelers: {
      ...(travelersByTour[tour.id]?.travelersPayload || {}),
      phoneNumber: shared.phoneNumber,
      ...(shared.location ? { location: shared.location } : {}),
      details: shared.details,
    },
  }))
}
