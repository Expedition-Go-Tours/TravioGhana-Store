import { useTranslation } from 'react-i18next'
import './TourDetailSkeleton.css'

/**
 * Loading placeholder for a tour detail page: breadcrumb strip, gallery, title
 * block, booking widget.
 *
 * It lives OUTSIDE the lazy TourDetailPage chunk on purpose. This is also the
 * route-level Suspense fallback, so it renders while that chunk is still
 * downloading — which means it cannot import the page's stylesheet (that
 * arrives with the chunk) and cannot lean on the page's layout classes. Every
 * rule it needs is in TourDetailSkeleton.css, and the class names are its own
 * (`tds-*`) so nothing here can collide with the page once it loads.
 *
 * The geometry mirrors the loaded page: mobile is gallery → title → widget,
 * desktop puts the title row above both columns via grid rows.
 */
export default function TourDetailSkeleton() {
  const { t } = useTranslation()

  return (
    <div
      className="tds"
      role="status"
      aria-busy="true"
      aria-label={t('tourDetail.loadingTour', 'Loading tour')}
    >
      {/* Breadcrumb placeholder: full-bleed bar under the navbar (desktop only). */}
      <div className="tds-breadcrumb">
        <span className="tds-block tds-breadcrumb-line" />
      </div>

      <div className="tds-container">
        <div className="tds-grid">
          {/* Gallery — the Viator-style mobile shelf, then the 68/32 mosaic from 768px. */}
          <div className="tds-gallery">
            <div className="tds-gallery-mobile" aria-hidden="true">
              <span className="tds-block tds-gallery-primary" />
              <div className="tds-gallery-stack">
                <span className="tds-block tds-gallery-half" />
                <span className="tds-block tds-gallery-half" />
              </div>
              <span className="tds-block tds-gallery-next" />
            </div>
            <div className="tds-mosaic">
              <span className="tds-block" />
              <div className="tds-mosaic-col">
                <span className="tds-block" />
                <span className="tds-block" />
                <span className="tds-block" />
              </div>
            </div>
          </div>

          {/* Title / rating block — row 1 above both columns on desktop. */}
          <div className="tds-header">
            <span className="tds-block tds-title" />
            <span className="tds-block tds-meta" />
            <span className="tds-block tds-meta tds-meta--short" />
          </div>

          {/* Booking widget */}
          <div className="tds-widget">
            <span className="tds-block tds-w tds-w--title" />
            <span className="tds-block tds-w tds-w--label" />
            <span className="tds-block tds-w tds-w--field" />
            <span className="tds-block tds-w tds-w--label tds-w--label-2" />
            <span className="tds-block tds-w tds-w--field tds-w--field-2" />
            <span className="tds-block tds-w tds-w--total" />
            <span className="tds-block tds-w tds-w--cta" />
          </div>
        </div>
      </div>
    </div>
  )
}
