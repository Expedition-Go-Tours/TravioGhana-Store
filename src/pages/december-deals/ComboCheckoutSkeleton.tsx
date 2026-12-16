import './ComboCheckoutSkeleton.css'

interface ComboCheckoutSkeletonProps {
  /** Number of tour cards selected in the combo (2–4). */
  tourCount?: number
}

/** Read the selected combo size from a checkout URL query string. */
export function comboCheckoutTourCountFromSearch(search: string): number {
  const raw = new URLSearchParams(search).get('tours') || ''
  const count = raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean).length
  return Math.min(4, Math.max(2, count || 2))
}

/**
 * Layout-matched skeleton for the December combo checkout. Used both as the
 * lazy route's Suspense fallback and while the selected tours load, so the
 * first frame on arrival is always a checkout-shaped page (never a spinner or
 * blank) and swapping in real content doesn't shift the layout.
 */
export default function ComboCheckoutSkeleton({ tourCount = 2 }: ComboCheckoutSkeletonProps) {
  const cards = Math.min(4, Math.max(2, Math.floor(tourCount) || 2))
  const tours = Array.from({ length: cards })

  return (
    <div className="dc-skel-page" role="status" aria-live="polite" aria-busy="true">
      <span className="dc-skel-sr">Loading your December combo…</span>

      <div className="dc-skel-topbar" aria-hidden="true">
        <span className="dc-skel-bar dc-skel-topbar-back" />
        <span className="dc-skel-bar dc-skel-topbar-title" />
        <span className="dc-skel-bar dc-skel-topbar-step" />
      </div>

      <div className="dc-skel-shell" aria-hidden="true">
        <div className="dc-skel-head">
          <span className="dc-skel-bar dc-skel-eyebrow" />
          <span className="dc-skel-bar dc-skel-title" />
          <span className="dc-skel-bar dc-skel-lead" />
          <span className="dc-skel-bar dc-skel-lead dc-skel-lead-short" />
        </div>

        <div className="dc-skel-layout">
          <div className="dc-skel-main">
            {/* Dates + tour cards */}
            <section className="dc-skel-card dc-skel-sweep">
              <div className="dc-skel-card-head">
                <span className="dc-skel-bar dc-skel-badge" />
                <span className="dc-skel-bar dc-skel-heading" />
              </div>
              <span className="dc-skel-bar dc-skel-sub" />

              <div className="dc-skel-tours">
                {tours.map((_, index) => (
                  <div className="dc-skel-tour" key={index}>
                    <span className="dc-skel-bar dc-skel-thumb" />
                    <div className="dc-skel-tour-body">
                      <span className="dc-skel-bar dc-skel-kicker" />
                      <span className="dc-skel-bar dc-skel-tour-title" />
                      <span className="dc-skel-bar dc-skel-tour-meta" />
                      <div className="dc-skel-fields">
                        <span className="dc-skel-bar dc-skel-field" />
                        <span className="dc-skel-bar dc-skel-field" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Travelers */}
            <section className="dc-skel-card dc-skel-sweep">
              <div className="dc-skel-card-head">
                <span className="dc-skel-bar dc-skel-badge" />
                <span className="dc-skel-bar dc-skel-heading dc-skel-heading-short" />
              </div>
              <span className="dc-skel-bar dc-skel-sub" />
              <div className="dc-skel-travelers">
                {[0, 1, 2].map((row) => (
                  <div className="dc-skel-traveler-row" key={row}>
                    <div className="dc-skel-traveler-copy">
                      <span className="dc-skel-bar dc-skel-traveler-label" />
                      <span className="dc-skel-bar dc-skel-traveler-age" />
                    </div>
                    <span className="dc-skel-bar dc-skel-stepper" />
                  </div>
                ))}
              </div>
            </section>

            {/* Pickup / contact */}
            <section className="dc-skel-card dc-skel-sweep">
              <div className="dc-skel-card-head">
                <span className="dc-skel-bar dc-skel-badge" />
                <span className="dc-skel-bar dc-skel-heading dc-skel-heading-short" />
              </div>
              <span className="dc-skel-bar dc-skel-sub" />
              <span className="dc-skel-bar dc-skel-input" />
              <div className="dc-skel-contact-grid">
                <span className="dc-skel-bar dc-skel-field" />
                <span className="dc-skel-bar dc-skel-field" />
              </div>
            </section>
          </div>

          {/* Order summary */}
          <aside className="dc-skel-summary dc-skel-sweep">
            <span className="dc-skel-bar dc-skel-sum-kicker" />
            <span className="dc-skel-bar dc-skel-sum-title" />

            <div className="dc-skel-sum-list">
              {tours.map((_, index) => (
                <div className="dc-skel-sum-item" key={index}>
                  <span className="dc-skel-bar dc-skel-sum-name" />
                  <span className="dc-skel-bar dc-skel-sum-meta" />
                  <span className="dc-skel-bar dc-skel-sum-price" />
                </div>
              ))}
            </div>

            <span className="dc-skel-divider" />

            <div className="dc-skel-sum-row">
              <span className="dc-skel-bar dc-skel-sum-label" />
              <span className="dc-skel-bar dc-skel-sum-value" />
            </div>
            <div className="dc-skel-sum-row">
              <span className="dc-skel-bar dc-skel-sum-label dc-skel-sum-label-short" />
              <span className="dc-skel-bar dc-skel-sum-value" />
            </div>
            <div className="dc-skel-sum-total">
              <span className="dc-skel-bar dc-skel-sum-label" />
              <span className="dc-skel-bar dc-skel-sum-total-value" />
            </div>

            <span className="dc-skel-bar dc-skel-cta" />
            <span className="dc-skel-bar dc-skel-note" />
          </aside>
        </div>
      </div>
    </div>
  )
}
