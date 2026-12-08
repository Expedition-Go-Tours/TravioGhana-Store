import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      // Keep cached pages around for a day: route shells remount on navigation
      // (keyed by pathname), and a 30-minute GC used to turn every tab switch
      // after a short idle into a skeleton flash. Cached pages now paint
      // instantly and refetch in the background while stale.
      gcTime: 24 * 60 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
})
