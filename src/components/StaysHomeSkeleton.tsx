import './StaysHomeSkeleton.css'

const SKELETON_CARDS = [0, 1, 2, 3, 4]

function StayRailSkeleton({ withHeading = true }: { withHeading?: boolean }) {
  return (
    <section className="stays-home-skeleton__section">
      {withHeading && (
        <div className="stays-home-skeleton__heading">
          <span className="skeleton-block stays-home-skeleton__heading-line" />
          <span className="skeleton-block stays-home-skeleton__arrow" />
          <span className="skeleton-block stays-home-skeleton__arrow" />
        </div>
      )}
      <div className="stays-home-skeleton__rail">
        {SKELETON_CARDS.map((card) => (
          <div className="stays-home-skeleton__stay" key={card}>
            <span className="skeleton-block stays-home-skeleton__stay-image" />
            <div className="stays-home-skeleton__stay-body">
              <span className="skeleton-block stays-home-skeleton__line stays-home-skeleton__line--location" />
              <span className="skeleton-block stays-home-skeleton__line stays-home-skeleton__line--title" />
              <span className="skeleton-block stays-home-skeleton__line stays-home-skeleton__line--short" />
              <div className="stays-home-skeleton__stay-footer">
                <span className="skeleton-block stays-home-skeleton__line stays-home-skeleton__line--rating" />
                <span className="skeleton-block stays-home-skeleton__line stays-home-skeleton__line--price" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * Route-level fallback for the Stays homepage. It deliberately mirrors the
 * real composition — hero + four-field search, category rail, five-card stay
 * rails and the reviews rail — so the transition into the page does not move
 * the layout around.
 */
export default function StaysHomeSkeleton() {
  return (
    <div
      className="stays-home-skeleton"
      role="status"
      aria-busy="true"
      aria-label="Loading stays"
    >
      <div className="stays-home-skeleton__hero">
        <div className="stays-home-skeleton__hero-inner">
          <span className="skeleton-block stays-home-skeleton__hero-title" />
          <span className="skeleton-block stays-home-skeleton__hero-title stays-home-skeleton__hero-title--short" />
          <span className="skeleton-block stays-home-skeleton__hero-tagline" />

          <div className="stays-home-skeleton__search">
            <div className="stays-home-skeleton__tabs">
              {[0, 1, 2, 3].map((tab) => (
                <span className="skeleton-block stays-home-skeleton__tab" key={tab} />
              ))}
            </div>
            <span className="stays-home-skeleton__divider" />
            <div className="stays-home-skeleton__fields">
              {[0, 1, 2].map((field) => (
                <span className="skeleton-block stays-home-skeleton__field" key={field} />
              ))}
              <span className="skeleton-block stays-home-skeleton__submit" />
            </div>
          </div>
        </div>
      </div>

      <div className="stays-home-skeleton__body">
        <section className="stays-home-skeleton__section">
          <div className="stays-home-skeleton__heading">
            <span className="skeleton-block stays-home-skeleton__heading-line" />
            <span className="skeleton-block stays-home-skeleton__arrow" />
            <span className="skeleton-block stays-home-skeleton__arrow" />
          </div>
          <div className="stays-home-skeleton__category-rail">
            {SKELETON_CARDS.map((card) => (
              <span className="skeleton-block stays-home-skeleton__category" key={card} />
            ))}
          </div>
        </section>

        <StayRailSkeleton />
        <StayRailSkeleton />
        <StayRailSkeleton />

        <section className="stays-home-skeleton__section">
          <div className="stays-home-skeleton__heading">
            <span className="skeleton-block stays-home-skeleton__heading-line" />
            <span className="skeleton-block stays-home-skeleton__arrow" />
            <span className="skeleton-block stays-home-skeleton__arrow" />
          </div>
          <span className="skeleton-block stays-home-skeleton__review-summary" />
          <div className="stays-home-skeleton__review-rail">
            {[0, 1, 2].map((card) => (
              <span className="skeleton-block stays-home-skeleton__review" key={card} />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
