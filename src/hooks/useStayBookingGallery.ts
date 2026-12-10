import { useQuery } from '@tanstack/react-query'
import { fetchBookingGallery } from '../lib/bookingGallery'

/**
 * Booking.com image gallery for a reference property, resolved through
 * SerpApi Google Images. Disabled when the stay has no name/city; failures fall
 * back to the curated illustrative photos.
 */
export function useStayBookingGallery(propertyName: string | null, city: string | null) {
  return useQuery({
    queryKey: ['stay-booking-gallery', propertyName, city],
    queryFn: ({ signal }) => fetchBookingGallery(propertyName as string, city as string, signal),
    enabled: Boolean(propertyName && city),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 0,
  })
}
