import { useQuery } from '@tanstack/react-query'
import { fetchBookingReviews } from '../lib/bookingReviews'

/**
 * Live Booking.com review highlights for one property.
 *
 * Refetches on focus and every ten minutes so new reviews appear without a
 * full reload. A missing SearchApi key is reported as `not_configured`; the
 * review section then falls back to the guest category highlights.
 */
export function useStayBookingReviews(propertyUrl: string | null) {
  return useQuery({
    queryKey: ['stay-booking-reviews', propertyUrl],
    queryFn: ({ signal }) => fetchBookingReviews(propertyUrl as string, signal),
    enabled: Boolean(propertyUrl),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 0,
  })
}
