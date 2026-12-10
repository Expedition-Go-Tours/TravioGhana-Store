import FacilityIcon from './FacilityIcon'
import './StayFacilities.css'

function FacilityItem({ label }: { label: string }) {
  return (
    <li className="td-facility">
      <span className="td-facility-icon" aria-hidden="true">
        <FacilityIcon label={label} />
      </span>
      <span className="td-facility-label">{label}</span>
    </li>
  )
}

interface StayFacilitiesProps {
  features: string[]
  /** Summary block: show the heading and the "See all" action. */
  variant?: 'summary' | 'list'
  onSeeAll?: () => void
  /** Cap the summary grid; the full Facilities tab still shows every item. */
  maxItems?: number
}

/**
 * Property facilities. `summary` replaces the old stat cards with the
 * "Most popular facilities" block; `list` is the fuller Facilities-tab list.
 */
export default function StayFacilities({
  features,
  variant = 'summary',
  onSeeAll,
  maxItems,
}: StayFacilitiesProps) {
  if (features.length === 0) return null

  const summaryFeatures = maxItems ? features.slice(0, maxItems) : features

  if (variant === 'list') {
    return (
      <ul className="td-facility-list" aria-label="Property facilities">
        {features.map((feature) => (
          <FacilityItem key={feature} label={feature} />
        ))}
      </ul>
    )
  }

  return (
    <section className="td-facilities">
      <div className="td-facilities-head">
        <h2>Most popular facilities</h2>
        {onSeeAll && (
          <button type="button" className="td-facilities-see-all" onClick={onSeeAll}>
            See all facilities
          </button>
        )}
      </div>
      <ul className="td-facility-grid" aria-label="Most popular facilities">
        {summaryFeatures.map((feature) => (
          <FacilityItem key={feature} label={feature} />
        ))}
      </ul>
    </section>
  )
}
