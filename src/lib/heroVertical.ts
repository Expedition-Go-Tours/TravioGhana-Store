export type HeroVariant = 'tours' | 'places' | 'restaurants' | 'stays'

/**
 * The storefront shares one hero shell across verticals. The route decides
 * which copy and search behaviour fills it, so a URL stays shareable and the
 * switch never needs local state to remember the active vertical.
 */
export function heroVariantFromPath(pathname: string): HeroVariant {
  if (pathname === '/places' || pathname.startsWith('/places/')) return 'places'
  if (pathname === '/restaurants' || pathname.startsWith('/restaurants/')) return 'restaurants'
  if (pathname === '/stays' || pathname.startsWith('/stays/')) return 'stays'
  return 'tours'
}

/**
 * The home of the vertical a path belongs to — the storefront's logo target.
 *
 * A traveller on a restaurant detail page is browsing the restaurants tab, so
 * the logo takes them back to that tab's home, not to the tours homepage. The
 * destinations are the ones VerticalSwitch declares for each tab. Everything
 * that is not a vertical (dashboard, blog, legal, the global search page) falls
 * back to `/`, which is also the Tours & Activities home.
 */
export function verticalHomeForPath(pathname: string): string {
  switch (heroVariantFromPath(pathname)) {
    case 'places':
      return '/places'
    case 'restaurants':
      return '/restaurants'
    case 'stays':
      return '/stays'
    default:
      return '/'
  }
}

/** True for a storefront vertical root or any page inside one. */
export function isVerticalPath(pathname: string): boolean {
  return pathname === '/' || heroVariantFromPath(pathname) !== 'tours'
}

/**
 * Mirrors `hasStaySearchParams` from staysScope (inlined so the shared shell
 * does not pull the stays dataset into the main bundle). Keep in sync.
 */
const STAYS_SEARCH_KEYS = [
  'place',
  'q',
  'category',
  'amenity',
  'price',
  'rating',
  'sort',
  'checkIn',
  'checkOut',
  'guests',
]

/**
 * Whether the shared hero shell shows the hero on a vertical home route.
 * Results views keep only their compact search, exactly as the pages did
 * before the hero moved into the shell:
 * - tours home (`/`): always
 * - places: hidden when a directory filter is active
 * - restaurants: hidden when any search param is present
 * - stays: hidden when a stay search param is present
 */
export function heroVisibleForRoute(pathname: string, search: string): boolean {
  const params = new URLSearchParams(search)
  if (pathname === '/') return true
  const variant = heroVariantFromPath(pathname)
  if (variant === 'places') {
    const hasFilter =
      Boolean(params.get('q')) ||
      Boolean(params.get('region')) ||
      Boolean(params.get('category')) ||
      Boolean(params.get('section')) ||
      Number(params.get('minRating') ?? '0') > 0 ||
      params.get('view') === 'all'
    return !hasFilter
  }
  if (variant === 'restaurants') {
    return params.keys().next().done === true
  }
  if (variant === 'stays') {
    return !STAYS_SEARCH_KEYS.some((key) => params.has(key))
  }
  return false
}
