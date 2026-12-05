import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { STAYS_BY_SLUG, type Stay } from '../data/stays'
import { fetchBookingProperty } from '../lib/serpApiBooking'
import { lookupStayBookingMatch } from '../lib/stayBookingMatch'
import {
  buildStayDetailView,
  type StayDetailView,
  type StayRateStatus,
} from '../lib/stayDetailView'
import { getStayNights } from '../lib/stayDetail'

export interface StayBookingQuery {
  checkIn: string
  checkOut: string
  adults: number
  children: number
  childAges: number[]
  rooms: number
}

function safeChildAges(query: StayBookingQuery): number[] {
  if (query.children <= 0) return []
  if (query.childAges.length === query.children) return query.childAges
  return Array.from({ length: query.children }, () => 8)
}

/**
 * Live Booking.com lookup for one property. The query is deliberately
 * non-blocking: the page keeps rendering curated content and this hook only
 * decides whether the rate panel says "live" or "indicative".
 */
export function useStayBooking(stay: Stay | undefined, query: StayBookingQuery) {
  const nights = getStayNights(query.checkIn, query.checkOut)
  const childAges = safeChildAges(query)
  // The checked-in audit is authoritative for known cards. A live Stays API
  // record may only carry its slug, so recover the Booking.com id from the
  // local reference seed or the manifest; otherwise the strict server matcher
  // handles new API cards.
  const auditedMatch = stay ? lookupStayBookingMatch(stay) : null
  const auditedBlocked = auditedMatch?.status === 'review' || auditedMatch?.status === 'unmatched'
  const referenceBooking = stay ? STAYS_BY_SLUG.get(stay.slug)?.booking : undefined
  const propertyId = stay?.booking?.propertyId
    ?? auditedMatch?.propertyId
    ?? referenceBooking?.propertyId
    ?? null
  const searchQuery = stay?.booking?.query
    || auditedMatch?.bookingName
    || referenceBooking?.query
    || (stay ? `${stay.name}, ${stay.city}` : '')
  const enabled = Boolean(
    stay
    && !auditedBlocked
    && nights > 0
    && query.rooms <= query.adults
    && query.checkIn
    && query.checkOut,
  )

  const bookingQuery = useQuery({
    queryKey: [
      'stay-booking',
      stay?.id,
      query.checkIn,
      query.checkOut,
      query.adults,
      query.children,
      childAges.join(','),
      query.rooms,
      propertyId,
    ],
    queryFn: ({ signal }) => fetchBookingProperty({
      query: searchQuery,
      city: stay?.city ?? '',
      propertyId,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      adults: query.adults,
      children: query.children,
      childAges,
      rooms: query.rooms,
    }, signal),
    enabled,
    // Keep the previous price while new dates for the SAME stay are loading,
    // but never let a previous property's rate flash on a different page.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === stay?.id ? previousData : undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 0,
  })

  const property = bookingQuery.data?.property ?? null
  let status: StayRateStatus = 'fallback'
  if (bookingQuery.isLoading) {
    status = 'loading'
  } else if (property) {
    if (property.soldOut) {
      status = 'sold_out'
    } else if (property.pricePerNight !== null || property.price !== null) {
      status = 'live'
    }
  }

  const view: StayDetailView | null = useMemo(() => {
    if (!stay) return null
    return buildStayDetailView({
      stay,
      booking: property,
      status,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      rooms: query.rooms,
    })
  }, [stay, property, status, query.checkIn, query.checkOut, query.rooms])

  return {
    view,
    status,
    property,
    isLoading: bookingQuery.isLoading,
    isFetching: bookingQuery.isFetching,
    isError: bookingQuery.isError,
    error: bookingQuery.error,
    refetch: bookingQuery.refetch,
  }
}
