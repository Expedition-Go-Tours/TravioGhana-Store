import { useLocation } from 'react-router-dom'
import StaysHomeSkeleton from './StaysHomeSkeleton'
import './RouteFallbackSkeleton.css'

/**
 * Route-level Suspense fallback. This is what a visitor sees while a lazily
 * loaded page chunk arrives — so it must read as "the page is arriving", never
 * as a blank screen. The Stays homepage gets its own composition because its
 * hero search and card rails have a different shape from the tours shell.
 */
export default function RouteFallbackSkeleton() {
  const { pathname, search } = useLocation()
  if (pathname === '/stays' && !search) return <StaysHomeSkeleton />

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
