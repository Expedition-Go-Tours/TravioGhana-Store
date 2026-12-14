import { useLocation } from 'react-router-dom'
import StaysHomeSkeleton from './StaysHomeSkeleton'
import StayDetailSkeleton from './StayDetailSkeleton'
import './RouteFallbackSkeleton.css'

const STAY_DETAIL_RESERVED_SLUGS = new Set(['bookings', 'payment'])

/** `/stays/:slug` only — checkout, bookings and payment keep their own shell. */
function isStayDetailPath(pathname: string): boolean {
  const match = /^\/stays\/([^/]+)\/?$/.exec(pathname)
  return match ? !STAY_DETAIL_RESERVED_SLUGS.has(match[1]) : false
}

/**
 * Restaurants catalogue fallback: rail-first, no hero band — matching the
 * redesigned page. Section headings with card rails, then the dark banner.
 */

export type FallbackVariant = 'listing' | 'detail' | 'form' | 'restaurants' | 'results'

/**
 * Which shape the route fallback should take for a given pathname.
 *
 * The storefront has ~70 lazy routes behind ONE Suspense boundary, so a single
 * fallback shape is wrong by construction: the home page's hero band with
 * search tabs used to flash on tour, place, restaurant and stay detail pages,
 * and on checkout. Matching the destination is the difference between "the page
 * is arriving" and "the wrong page is arriving".
 *
 * Heuristic on purpose — a route table would need editing in two places for
 * every new page, and a wrong guess only ever costs a slightly different grey
 * skeleton. Anything unmatched keeps the listing shape, which is the safe
 * default because most routes are listings or marketing pages.
 */
export function fallbackVariantFor(pathname: string, search = ''): FallbackVariant {
  const path = `/${String(pathname || '')}`.replace(/\/{2,}/g, '/').replace(/\/$/, '') || '/'
  const hasSearch = Array.from(new URLSearchParams(search).keys()).length > 0

  // Task screens: checkout, auth, booking, the review/claim forms and the
  // restaurant management shell. A catalogue hero with search tabs would read
  // as the wrong page, and on checkout it would look like a lost basket.
  if (
    /^\/(login|verify-email|booking|checkout|cancellation-choice|dashboard)(\/|$)/.test(path) ||
    /^\/stays\/(bookings|payment)(\/|$)/.test(path) ||
    /^\/stays\/[^/]+\/book(\/|$)/.test(path) ||
    /^\/(supplier\/register|supplier\/list-experience)(\/|$)/.test(path) ||
    /^\/partners\/[^/]+\/apply(\/|$)/.test(path) ||
    /^\/(places|restaurants)\/[^/]+\/(review|claim)(\/|$)/.test(path) ||
    /^\/(places|restaurants)\/[^/]+\/reviews\/[^/]+\/edit(\/|$)/.test(path) ||
    /^\/restaurants\/(manage|[^/]+\/manage)(\/|$)/.test(path)
  ) {
    return 'form'
  }

  // Detail pages: one place, venue, stay, article or supplier owns the screen,
  // so the fallback is breadcrumb + media + title + sidebar — never card rails.
  if (/^\/(places|restaurants|stays|blog|supplier)\/[^/]+(\/|$)/.test(path)) return 'detail'
  if (/^\/review\/[^/]+(\/|$)/.test(path)) return 'detail'

  // The filter/listing surfaces have no hero band. `/tours` is the tours
  // results page, and any Places/Restaurants query switches that vertical into
  // its results layout.
  if (path === '/tours') return 'results'
  if (path === '/places' && hasSearch) return 'results'
  if (path === '/restaurants') return hasSearch ? 'results' : 'restaurants'

  return 'listing'
}

/**
 * Route-level Suspense fallback. This is what a visitor sees while a lazily
 * loaded page chunk arrives — so it must read as "the page is arriving", never
 * as a blank screen and never as a different page. Shapes mirror the shared
 * storefront shell closely enough to feel continuous with every vertical.
 */
export default function RouteFallbackSkeleton() {
  const { pathname, search } = useLocation()
  if (pathname === '/stays' && !search) return <StaysHomeSkeleton />
  if (isStayDetailPath(pathname)) return <StayDetailSkeleton />
  const variant = fallbackVariantFor(pathname, search)
  if (pathname.startsWith('/dashboard')) return <DashboardShape />
  if (variant === 'restaurants') return <RestaurantsShape />
  if (variant === 'results') return <ResultsShape />

  return (
    <div
      className={`route-skeleton route-skeleton--${variant}`}
      aria-busy="true"
      aria-label="Loading page"
      role="status"
    >
      {variant === 'detail' ? <DetailShape /> : variant === 'form' ? <FormShape /> : <ListingShape />}
    </div>
  )
}

function ListingShape() {
  return (
    <>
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
    </>
  )
}

/**
 * Detail page: breadcrumb, media, title block, then body copy beside a sticky
 * card — the geometry shared by tour/place/restaurant/stay detail screens.
 */
function DetailShape() {
  return (
    <>
      <div className="route-skeleton__crumb">
        <span className="route-skeleton__line route-skeleton__line--crumb" />
      </div>
      <div className="route-skeleton__detail">
        <div className="route-skeleton__media" />
        <div className="route-skeleton__detail-head">
          <span className="route-skeleton__line route-skeleton__line--detail-title" />
          <span className="route-skeleton__line route-skeleton__line--detail-meta" />
          <span className="route-skeleton__line route-skeleton__line--detail-meta-short" />
        </div>
        <div className="route-skeleton__detail-body">
          <div className="route-skeleton__detail-copy">
            {[0, 1, 2, 3, 4].map((line) => (
              <span className="route-skeleton__line" key={line} />
            ))}
            <span className="route-skeleton__line route-skeleton__line--short" />
          </div>
          <div className="route-skeleton__detail-card">
            <span className="route-skeleton__line route-skeleton__line--card-title" />
            <span className="route-skeleton__line route-skeleton__line--card-field" />
            <span className="route-skeleton__line route-skeleton__line--card-field" />
            <span className="route-skeleton__line route-skeleton__line--card-cta" />
          </div>
        </div>
      </div>
    </>
  )
}

/**
 * Restaurants catalogue: rail-first, no hero. Section headings with card
 * rails, then the dark owner banner — the geometry of the redesigned page.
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

/** Results / filter page: breadcrumb + switch, heading, filter row and grid. */
function ResultsShape() {
  return (
    <div className="route-skeleton route-skeleton--results" aria-busy="true" aria-label="Loading results" role="status">
      <div className="route-skeleton__results">
        <span className="route-skeleton__line route-skeleton__line--crumb" />
        <span className="route-skeleton__line route-skeleton__line--tabs" />
        <span className="route-skeleton__line route-skeleton__line--results-title" />
        <div className="route-skeleton__results-filters">
          {[0, 1, 2, 3].map((item) => (
            <span className="route-skeleton__line route-skeleton__line--filter" key={item} />
          ))}
        </div>
        <div className="route-skeleton__results-grid">
          {Array.from({ length: 8 }, (_, index) => (
            <div className="route-skeleton__card" key={index}>
              <div className="route-skeleton__card-media" />
              <div className="route-skeleton__card-copy">
                <span className="route-skeleton__line" />
                <span className="route-skeleton__line route-skeleton__line--short" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Dashboard shell: top bar with tabs and a grid of saved-card tiles. */
function DashboardShape() {
  return (
    <div className="route-skeleton route-skeleton--dashboard" aria-busy="true" aria-label="Loading dashboard" role="status">
      <div className="route-skeleton__dash">
        <div className="route-skeleton__dash-top">
          <span className="route-skeleton__line route-skeleton__line--dash-brand" />
          <div className="route-skeleton__dash-tabs">
            {[0, 1, 2, 3].map((tab) => (
              <span className="route-skeleton__line route-skeleton__line--dash-tab" key={tab} />
            ))}
          </div>
          <span className="route-skeleton__line route-skeleton__line--dash-avatar" />
        </div>
        <div className="route-skeleton__dash-body">
          <span className="route-skeleton__line route-skeleton__line--dash-title" />
          <div className="route-skeleton__results-grid">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="route-skeleton__card" key={index}>
                <div className="route-skeleton__card-media" />
                <div className="route-skeleton__card-copy">
                  <span className="route-skeleton__line" />
                  <span className="route-skeleton__line route-skeleton__line--short" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Task screen: one centred card (form, checkout, auth, management shell). */
function FormShape() {
  return (
    <div className="route-skeleton__form">
      <span className="route-skeleton__line route-skeleton__line--form-title" />
      <span className="route-skeleton__line route-skeleton__line--form-sub" />
      <div className="route-skeleton__form-card">
        <span className="route-skeleton__line route-skeleton__line--form-label" />
        <span className="route-skeleton__line route-skeleton__line--form-input" />
        <span className="route-skeleton__line route-skeleton__line--form-label" />
        <span className="route-skeleton__line route-skeleton__line--form-input" />
        <span className="route-skeleton__line route-skeleton__line--form-label" />
        <span className="route-skeleton__line route-skeleton__line--form-input" />
        <span className="route-skeleton__line route-skeleton__line--form-button" />
      </div>
    </div>
  )
}
