import './StayDetailSkeleton.css'

/**
 * Property detail skeleton, shared by the lazy route boundary and the page's
 * data-loading state. Standalone CSS keeps the route fallback visually equal
 * to the in-page loader once the lazy chunk resolves.
 */
export default function StayDetailSkeleton() {
  return (
    <div
      className="stay-detail-skeleton sds"
      role="status"
      aria-busy="true"
      aria-label="Loading property"
    >
      <div className="sds__inner">
        <span className="sds__block sds__crumb" />

        <div className="sds__grid">
          <div className="sds__gallery">
            <span className="sds__block sds__gallery-mobile" />
            <div className="sds__gallery-desktop">
              {Array.from({ length: 5 }, (_, index) => (
                <span className="sds__block sds__gallery-tile" key={index} />
              ))}
            </div>
          </div>

          <div className="sds__header">
            <span className="sds__block sds__title" />
            <span className="sds__block sds__meta" />
            <span className="sds__block sds__meta sds__meta--short" />
          </div>

          <aside className="sds__book">
            <span className="sds__block sds__book-line sds__book-line--short" />
            <span className="sds__block sds__book-price" />
            <span className="sds__block sds__book-line" />
            <span className="sds__block sds__book-field" />
            <span className="sds__block sds__book-line sds__book-line--short" />
            <span className="sds__block sds__book-field" />
            <span className="sds__block sds__book-cta" />
          </aside>

          <div className="sds__bottom">
            <div className="sds__tabs">
              {Array.from({ length: 4 }, (_, index) => (
                <span className="sds__block sds__tab" key={index} />
              ))}
            </div>
            <div className="sds__content">
              <span className="sds__block sds__heading" />
              <span className="sds__block sds__line" />
              <span className="sds__block sds__line sds__line--wide" />
              <span className="sds__block sds__line sds__line--medium" />
              <span className="sds__block sds__panel" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
