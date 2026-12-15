import {
  BedDouble,
  Briefcase,
  Car,
  Check,
  Coffee,
  Dumbbell,
  Mountain,
  Plane,
  Sparkles,
  Trees,
  Utensils,
  Waves,
  Wifi,
} from 'lucide-react'
import './StayFacilities.css'

function FacilityIcon({ label }: { label: string }) {
  const value = label.toLowerCase()
  if (/pool|beach|water|riverfront|oceanfront/.test(value)) {
    return <Waves size={18} strokeWidth={2.2} />
  }
  if (/spa|wellness/.test(value)) return <Sparkles size={18} strokeWidth={2.2} />
  if (/wi-?fi/.test(value)) return <Wifi size={18} strokeWidth={2.2} />
  if (/parking/.test(value)) return <Car size={18} strokeWidth={2.2} />
  if (/airport|shuttle/.test(value)) return <Plane size={18} strokeWidth={2.2} />
  if (/fitness|gym/.test(value)) return <Dumbbell size={18} strokeWidth={2.2} />
  if (/restaurant|dining/.test(value)) return <Utensils size={18} strokeWidth={2.2} />
  if (/breakfast/.test(value)) return <Coffee size={18} strokeWidth={2.2} />
  if (/apartment|suite|kitchen|room/.test(value)) return <BedDouble size={18} strokeWidth={2.2} />
  if (/business|conference|event/.test(value)) return <Briefcase size={18} strokeWidth={2.2} />
  if (/garden|wildlife|safari/.test(value)) return <Trees size={18} strokeWidth={2.2} />
  if (/view|mountain|terrace/.test(value)) return <Mountain size={18} strokeWidth={2.2} />
  return <Check size={18} strokeWidth={2.2} />
}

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
