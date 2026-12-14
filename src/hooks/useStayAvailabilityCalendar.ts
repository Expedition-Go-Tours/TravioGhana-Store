import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Stay } from '../data/stays'
import {
  getAvailabilityCalendar,
  type ApiAvailabilityCalendar,
  type ApiCalendarDay,
} from '../lib/staysApi'
import type { CalendarAvailabilityWindow } from '../lib/stayCalendar'
import { useStaysVersion } from './useStays'
import type { GuestSelection } from '../components/StayGuestPicker'

export interface StayAvailabilityCalendarState {
  data: ApiAvailabilityCalendar | null
  daysByDate: Record<string, ApiCalendarDay>
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  refetch: () => void
}

/**
 * Month-window availability for the live property-detail calendar.
 * Reference/Booking.com stays never call this hook.
 */
export function useStayAvailabilityCalendar(
  stay: Stay | undefined,
  range: CalendarAvailabilityWindow | null,
  guests: GuestSelection,
  enabled: boolean,
): StayAvailabilityCalendarState {
  const liveVersion = useStaysVersion()
  const selected = Boolean(
    stay?.source === 'live-api'
    && enabled
    && range?.from
    && range?.to
    && guests.adults > 0,
  )

  const result = useQuery({
    queryKey: [
      'stay-calendar-availability',
      stay?.slug,
      range?.from,
      range?.to,
      guests.adults,
      guests.children,
      guests.childAges.join(','),
      guests.rooms,
      liveVersion,
    ],
    queryFn: () => getAvailabilityCalendar(stay!.slug, {
      from: range!.from,
      to: range!.to,
      adults: guests.adults,
      children: guests.children,
      childAges: guests.childAges,
      rooms: guests.rooms,
    }),
    enabled: selected,
    staleTime: 60_000,
    retry: 0,
  })

  const daysByDate = useMemo(() => {
    const map: Record<string, ApiCalendarDay> = {}
    for (const day of result.data?.days || []) {
      map[day.date] = day
    }
    return map
  }, [result.data])

  return {
    data: result.data || null,
    daysByDate,
    isLoading: selected && result.isLoading,
    isFetching: selected && result.isFetching,
    isError: result.isError,
    refetch: () => { void result.refetch() },
  }
}
