import { useQuery } from '@tanstack/react-query'
import type { Stay } from '../data/stays'
import { getAvailability, type ApiAvailability, type ApiAvailabilityRoom } from '../lib/staysApi'

export interface StayAvailabilityQuery {
  checkIn: string
  checkOut: string
  adults: number
  children: number
  childAges: number[]
  rooms: number
}

export interface StayAvailabilityState {
  data: ApiAvailability | null
  rooms: ApiAvailabilityRoom[]
  availableRooms: ApiAvailabilityRoom[]
  hasAvailability: boolean
  isChecking: boolean
  isError: boolean
  error: unknown
  refetch: () => void
}

/**
 * Live TravioGhana availability for the property detail CTA.
 *
 * Only live Stays API inventory participates; reference Booking.com cards keep
 * their own lookup in `useStayBooking`.
 */
export function useStayAvailability(
  stay: Stay | undefined,
  query: StayAvailabilityQuery,
  enabled: boolean,
): StayAvailabilityState {
  const selected = Boolean(
    stay?.source === 'live-api'
    && enabled
    && query.checkIn
    && query.checkOut
    && query.adults > 0
    && query.rooms > 0
    && query.rooms <= query.adults
  )

  const result = useQuery({
    queryKey: [
      'stay-availability',
      stay?.slug,
      query.checkIn,
      query.checkOut,
      query.adults,
      query.children,
      query.childAges.join(','),
      query.rooms,
    ],
    queryFn: () => getAvailability(stay!.slug, {
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      adults: query.adults,
      children: query.children,
      childAges: query.childAges,
      rooms: query.rooms,
    }),
    enabled: selected,
    staleTime: 60_000,
    retry: 0,
  })

  const rooms = result.data?.rooms || []
  const availableRooms = rooms.filter((room) => (
    room.available && room.ratePlans.some((plan) => plan.available)
  ))

  return {
    data: result.data || null,
    rooms,
    availableRooms,
    hasAvailability: availableRooms.length > 0,
    isChecking: selected && result.isFetching,
    isError: result.isError,
    error: result.error,
    refetch: () => { void result.refetch() },
  }
}
