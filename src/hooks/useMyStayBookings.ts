import { useQuery } from '@tanstack/react-query'
import { listMyStayBookings, type ApiStayBooking } from '../lib/staysApi'
import { useAuthUser } from './useAuthUser'
import { useStaysVersion } from './useStays'

/** Current customer's marketplace stay bookings. */
export function useMyStayBookings(enabled = true) {
  const user = useAuthUser()
  const liveVersion = useStaysVersion()
  return useQuery<ApiStayBooking[]>({
    queryKey: ['stays', 'my-bookings', user?.id || user?.uid || user?.email || '', liveVersion],
    queryFn: listMyStayBookings,
    enabled: enabled && Boolean(user),
    staleTime: 30_000,
    retry: 1,
  })
}
