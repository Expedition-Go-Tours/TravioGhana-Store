import { useQuery } from '@tanstack/react-query'
import {
  fetchBookingProperties,
  type BookingProperty,
  type BookingSearchStatus,
} from '../lib/serpApiBooking'
import { parseStayGuestSummary } from '../lib/staySearchContext'

export interface BookingStaySearchInput {
  query: string
  city: string
  checkIn: string
  checkOut: string
  guests: string
  enabled: boolean
}

/**
 * Live Booking.com inventory for the stays results page. This is separate from
 * `useStayBooking`, which resolves one property for a detail page.
 */
export function useBookingStaySearch(input: BookingStaySearchInput) {
  const query = input.query.trim()
  const guests = parseStayGuestSummary(input.guests)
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
