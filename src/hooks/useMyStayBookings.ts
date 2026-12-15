import { useQuery } from '@tanstack/react-query'
import { listMyStayBookings, type ApiStayBooking } from '../lib/staysApi'
import { useAuthUser } from './useAuthUser'
import { useStaysVersion } from './useStays'

/** Active stay bookings counted by the navbar badge (matches tours' CONFIRMED,PENDING). */
export function countActiveStayBookings(bookings: ApiStayBooking[] | null | undefined): number {
  if (!Array.isArray(bookings)) return 0
  return bookings.filter((booking) => (
    ['confirmed', 'pending', 'new'].includes(String(booking.status || '').toLowerCase())
  )).length
}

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
