import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { STAYS_BY_SLUG, type Stay } from '../data/stays'
import { fetchBookingProperty } from '../lib/serpApiBooking'
import { allowsBookingCom, lookupStayBookingMatch } from '../lib/stayBookingMatch'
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
  // Live TravioGhana inventory is supplier-owned and must never be enriched
  // from Booking.com. The checked-in audit and the reference-seed fallback are
  // only valid for the curated reference cards.
  const bookingAllowed = allowsBookingCom(stay)
  const auditedMatch = stay && bookingAllowed ? lookupStayBookingMatch(stay) : null
  const auditedBlocked = auditedMatch?.status === 'review' || auditedMatch?.status === 'unmatched'
  const referenceBooking = stay && bookingAllowed ? STAYS_BY_SLUG.get(stay.slug)?.booking : undefined
  const propertyId = bookingAllowed
    ? (stay?.booking?.propertyId
      ?? auditedMatch?.propertyId
      ?? referenceBooking?.propertyId
      ?? null)
    : null
  const searchQuery = bookingAllowed
    ? (stay?.booking?.query
      || auditedMatch?.bookingName
      || referenceBooking?.query
      || (stay ? `${stay.name}, ${stay.city}` : ''))
    : ''
  const enabled = Boolean(
    stay
    && bookingAllowed
    && !auditedBlocked
    && nights > 0
    && query.adults > 0
    && query.rooms > 0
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
