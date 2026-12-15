import { useQuery } from '@tanstack/react-query'
import { listMyStayReviews } from '../lib/staysApi'
import { useAuthUser } from './useAuthUser'

/** Current customer's stay reviews, newest first. */
export function useMyStayReviews(enabled = true) {
  const user = useAuthUser()
  return useQuery({
    queryKey: ['stays', 'my-reviews', user?.id || user?.uid || user?.email || ''],
    queryFn: listMyStayReviews,
    enabled: enabled && Boolean(user),
    staleTime: 30_000,
    retry: 1,
  })
}
