import { useLocation } from 'react-router-dom'
import StaysHomeSkeleton from './StaysHomeSkeleton'
import './RouteFallbackSkeleton.css'

const STAY_DETAIL_RESERVED_SLUGS = new Set(['bookings', 'payment'])

/** `/stays/:slug` only — checkout, bookings and payment keep their own shell. */
function isStayDetailPath(pathname: string): boolean {
  const match = /^\/stays\/([^/]+)\/?$/.exec(pathname)
  return match ? !STAY_DETAIL_RESERVED_SLUGS.has(match[1]) : false
}

/**
 * Property-detail fallback. `StayDetailPage` is lazy, so this renders first
 * while its chunk is in flight. It mirrors the detail shell (gallery, title,
 * booking card and tabs) instead of the homepage-shaped hero/rails fallback,
 * which used to flash before the real detail skeleton appeared.
 */
function StayDetailRouteSkeleton() {
  return (
    <div
      className="route-skeleton route-skeleton--stay-detail"
      aria-busy="true"
      aria-label="Loading property"
      role="status"
    >
      <div className="route-skeleton__detail-shell">
        <span className="skeleton-block route-skeleton__detail-breadcrumb" />

        <div className="route-skeleton__detail-grid">
          <div className="route-skeleton__detail-header">
            <div className="route-skeleton__detail-header-copy">
              <span className="skeleton-block route-skeleton__detail-title" />
              <span className="skeleton-block route-skeleton__detail-subtitle" />
              <span className="skeleton-block route-skeleton__detail-meta" />
            </div>
          </div>

          <div className="route-skeleton__detail-gallery">
            {[0, 1, 2, 3, 4].map((tile) => (
              <span className="skeleton-block route-skeleton__detail-tile" key={tile} />
            ))}
          </div>

          <aside className="route-skeleton__detail-book">
            <span className="skeleton-block route-skeleton__detail-line route-skeleton__detail-line--short" />
            <span className="skeleton-block route-skeleton__detail-price" />
            <span className="skeleton-block route-skeleton__detail-line" />
            <span className="skeleton-block route-skeleton__detail-button" />
            <span className="skeleton-block route-skeleton__detail-line route-skeleton__detail-line--short" />
            <span className="skeleton-block route-skeleton__detail-button" />
            <span className="skeleton-block route-skeleton__detail-button route-skeleton__detail-button--solid" />
          </aside>

          <div className="route-skeleton__detail-bottom">
            <div className="route-skeleton__detail-tabs">
              {[0, 1, 2, 3].map((tab) => (
                <span className="skeleton-block route-skeleton__detail-tab" key={tab} />
              ))}
            </div>
            <div className="route-skeleton__detail-content">
              <span className="skeleton-block route-skeleton__detail-heading" />
              <span className="skeleton-block route-skeleton__detail-line" />
              <span className="skeleton-block route-skeleton__detail-line route-skeleton__detail-line--wide" />
              <span className="skeleton-block route-skeleton__detail-line route-skeleton__detail-line--medium" />
              <span className="skeleton-block route-skeleton__detail-panel" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Restaurants catalogue fallback: rail-first, no hero band — matching the
 * redesigned page. Section headings with card rails, then the dark banner.
 */
function RestaurantsShape() {
  return (
    <div className="route-skeleton route-skeleton--restaurants" aria-busy="true" aria-label="Loading restaurants" role="status">
      {[0, 1, 2].map((rail) => (
        <div className="route-skeleton__rail" key={rail}>
          <span className="route-skeleton__line route-skeleton__line--heading" />
          <div className="route-skeleton__cards">
            {[0, 1, 2, 3, 4].map((card) => (
              <div className="route-skeleton__card" key={card}>
                <div className="route-skeleton__card-media" />
                <div className="route-skeleton__card-copy">
                  <span className="route-skeleton__line" />
                  <span className="route-skeleton__line route-skeleton__line--short" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="route-skeleton__banner" />
    </div>
  )
}

/**
 * Route-level Suspense fallback. This is what a visitor sees while a lazily
 * loaded page chunk arrives — so it must read as "the page is arriving", never
 * as a blank screen. The Stays homepage gets its own composition because its
 * hero search and card rails have a different shape from the tours shell.
 */
export default function RouteFallbackSkeleton() {
  const { pathname, search } = useLocation()
  if (pathname === '/stays' && !search) return <StaysHomeSkeleton />
  if (isStayDetailPath(pathname)) return <StayDetailRouteSkeleton />
  if (pathname === '/restaurants') return <RestaurantsShape />

  return (
    <div className="route-skeleton" aria-busy="true" aria-label="Loading page" role="status">
      <div className="route-skeleton__hero">
        <div className="route-skeleton__hero-inner">
          <span className="route-skeleton__line route-skeleton__line--title" />
          <span className="route-skeleton__line route-skeleton__line--title route-skeleton__line--short" />
          <span className="route-skeleton__line route-skeleton__line--tagline" />
          <div className="route-skeleton__search-card">
            <div className="route-skeleton__search-tabs">
              {[0, 1, 2, 3].map((tab) => (
                <span className="route-skeleton__search-tab" key={tab} />
              ))}
            </div>
            <div className="route-skeleton__search-field" />
          </div>
        </div>
      </div>

      <div className="route-skeleton__body">
        {[0, 1].map((row) => (
          <div className="route-skeleton__rail" key={row}>
            <span className="route-skeleton__line route-skeleton__line--heading" />
            <div className="route-skeleton__cards">
              {[0, 1, 2, 3].map((card) => (
                <div className="route-skeleton__card" key={card}>
                  <div className="route-skeleton__card-media" />
                  <div className="route-skeleton__card-copy">
                    <span className="route-skeleton__line" />
                    <span className="route-skeleton__line route-skeleton__line--short" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
