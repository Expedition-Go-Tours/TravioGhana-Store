import { useQuery } from '@tanstack/react-query'
import { fetchGoogleReviews } from '../lib/googleReviews'

/**
 * Google Hotels reviews for a matched reference property. Disabled when the
 * stay has no Google property token; the “loved the most” strip then hides or
 * falls back to the existing guest category highlights.
 */
export function useStayGoogleReviews(propertyToken: string | null) {
  return useQuery({
    queryKey: ['stay-google-reviews', propertyToken],
    queryFn: ({ signal }) => fetchGoogleReviews(propertyToken as string, signal),
    enabled: Boolean(propertyToken),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchInterval: 15 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 0,
  })
}
