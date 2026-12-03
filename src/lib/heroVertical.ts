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

/** True for a storefront vertical root or any page inside one. */
export function isVerticalPath(pathname: string): boolean {
  return pathname === '/' || heroVariantFromPath(pathname) !== 'tours'
}
