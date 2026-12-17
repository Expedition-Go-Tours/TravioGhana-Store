import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './NearbyExploreRail.css'
import './TourRail.css'

/**
 * One cross-vertical "explore" module: a keyword heading, a horizontal row of
 * cards and a "See all" link into the matching indexable catalogue hub.
 *
 * Used on the detail pages to connect the three verticals — places ↔ tours ↔
 * restaurants — the same way TripAdvisor's "Best nearby" blocks do. The
 * prerenderer emits the same blocks as crawlable HTML (prerenderController),
 * so crawlers and visitors receive the same graph of internal links.
 *
 * Renders nothing when the query is empty: a detail page with no neighbours
 * to show must not advertise an empty section.
 */
export default function NearbyExploreRail({
  title,
  seeAll,
  loading = false,
  empty,
  variant = 'default',
  children,
}: {
  /** Keyword-bearing heading, e.g. "Restaurants near Cape Coast Castle". */
  title: string
  seeAll?: { label: string; to: string }
  loading?: boolean
  /** True when the query resolved to zero items — the module hides. */
  empty: boolean
  /**
   * `tours` uses the shared 295px/280px tour rail so tour cards match the
   * place-detail "Tours that include ..." section on every breakpoint.
   */
  variant?: 'default' | 'tours'
  /** The cards, laid out by the caller (one per item). */
  children: ReactNode
}) {
  if (!loading && empty) return null
  const rowClassName = variant === 'tours' ? 'tour-rail' : 'nearby-rail__row'
  return (
    <section className="nearby-rail" aria-label={title}>
      <div className="nearby-rail__head">
        <h2 className="nearby-rail__title">{title}</h2>
        {seeAll && (
          <Link className="nearby-rail__see-all" to={seeAll.to}>
            {seeAll.label}
          </Link>
        )}
      </div>
      {loading ? (
        <div className={rowClassName} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div className="nearby-rail__skeleton" key={i} />
          ))}
        </div>
      ) : (
        <div className={rowClassName}>{children}</div>
      )}
    </section>
  )
}
