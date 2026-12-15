import './PlaceDetailSkeleton.css'

/**
 * Place detail skeleton, shared by the lazy route boundary and the page's
 * own query-loading state. Living outside the lazy chunk means the route
 * fallback already paints the final geometry with its own CSS, so the page
 * never swaps one loader for another once the chunk resolves.
 */
export default function PlaceDetailSkeleton() {
  return (
    <div className="pds" role="status" aria-busy="true" aria-label="Loading place">
      <div className="pds__inner">
        <span className="pds__block pds__crumb" />
        <span className="pds__block pds__title" />
        <div className="pds__gallery">
          <span className="pds__block pds__gallery-main" />
          <div className="pds__gallery-tiles">
            <span className="pds__block pds__gallery-tile" />
            <span className="pds__block pds__gallery-tile" />
            <span className="pds__block pds__gallery-tile" />
          </div>
        </div>
      </div>
    </div>
  )
}
