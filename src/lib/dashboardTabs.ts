/**
 * Dashboard tabs that carry the shared Tours/Stays vertical in `?tab=stays`.
 * Keeping it on Settings means the mobile Settings tab does not drop the
 * user's vertical context either; booking-scoped modify pages stay outside.
 */
const VERTICAL_TAB_PATHS = new Set([
  '/dashboard/bookings',
  '/dashboard/wishlist',
  '/dashboard/reviews',
  '/dashboard/chat',
  '/dashboard/notifications',
  '/dashboard/settings',
])

/**
 * Build a dashboard tab target while preserving the active Stays context.
 * Tours is the default dashboard context, so it keeps clean paths.
 */
export function dashboardTabTarget(path: string, search: string): string {
  if (!VERTICAL_TAB_PATHS.has(path)) return path
  const params = new URLSearchParams(search)
  return params.get('tab') === 'stays' ? `${path}?tab=stays` : path
}

/**
 * The storefront home that matches the dashboard's active vertical tab.
 * Used by the dashboard logo and "back to home" actions so a traveller in the
 * Stays dashboard lands on /stays instead of the tours homepage.
 */
export function dashboardHomeForContext(search: string): string {
  const tab = new URLSearchParams(search).get('tab')
  if (tab === 'stays') return '/stays'
  if (tab === 'places') return '/places'
  if (tab === 'restaurants') return '/restaurants'
  return '/'
}
