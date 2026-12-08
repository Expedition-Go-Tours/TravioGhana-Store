import { useQuery } from '@tanstack/react-query'
import {
  fetchBookingProperties,
  type BookingProperty,
  type BookingSearchStatus,
} from '../lib/serpApiBooking'

export interface BookingStaySearchInput {
  query: string
  city: string
  checkIn: string
  checkOut: string
  guests: string
  enabled: boolean
}

interface GuestSummary {
  adults: number
  children: number
  childAges: number[]
  rooms: number
}

function parseGuestSummary(value: string): GuestSummary {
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

/**
 * Live Booking.com inventory for the stays results page. This is separate from
 * `useStayBooking`, which resolves one property for a detail page.
 */
export function useBookingStaySearch(input: BookingStaySearchInput) {
  const query = input.query.trim()
  const guests = parseGuestSummary(input.guests)
  const enabled = Boolean(
    input.enabled
    && query.length >= 3
    && input.checkIn
    && input.checkOut
    && input.checkOut > input.checkIn,
  )

  const result = useQuery({
    queryKey: [
      'booking-stay-search',
      query,
      input.city,
      input.checkIn,
      input.checkOut,
      guests.adults,
      guests.rooms,
    ],
    queryFn: ({ signal }) => fetchBookingProperties({
      query,
      city: input.city,
      propertyId: null,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      adults: guests.adults,
      children: 0,
      childAges: [],
      rooms: guests.rooms,
    }, signal),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 0,
  })

  const properties: BookingProperty[] = result.data?.properties ?? []
  const status: BookingSearchStatus = result.isLoading
    ? 'empty'
    : result.data?.status ?? (result.isError ? 'unavailable' : 'empty')

  return {
    properties,
    status,
    isLoading: enabled && result.isLoading,
    isFetching: enabled && result.isFetching,
    refetch: result.refetch,
  }
}
