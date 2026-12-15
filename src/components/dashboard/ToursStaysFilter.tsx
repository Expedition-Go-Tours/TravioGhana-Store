import { BedDouble, Map } from 'lucide-react'
import '../VerticalSwitch.css'
import '../WishlistTabs.css'
import './ToursStaysFilter.css'

export type DashboardVertical = 'tours' | 'stays'

interface ToursStaysFilterProps {
  active: DashboardVertical
  onChange: (next: DashboardVertical) => void
  tourCount?: number
  stayCount?: number
  className?: string
}

/** Shared Tours / Stays switch for the traveler dashboard pages. */
export default function ToursStaysFilter({
  active,
  onChange,
  tourCount,
  stayCount,
  className = '',
}: ToursStaysFilterProps) {
  const options: {
    id: DashboardVertical
    label: string
    count?: number
    Icon: typeof Map
  }[] = [
    { id: 'tours', label: 'Tours', count: tourCount, Icon: Map },
    { id: 'stays', label: 'Stays', count: stayCount, Icon: BedDouble },
  ]

  return (
    <div
      className={`vertical-switch wishlist-tabs tours-stays-filter ${className}`.trim()}
      role="group"
      aria-label="Filter by travel category"
    >
      {options.map(({ id, label, count, Icon }) => {
        const isActive = active === id
        return (
          <button
            key={id}
            type="button"
            className={`vertical-switch__option wishlist-tabs__option tours-stays-filter__option${isActive ? ' vertical-switch__option--active' : ''}`}
            aria-pressed={isActive}
            onClick={() => onChange(id)}
          >
            <Icon className="vertical-switch__icon" size={16} aria-hidden="true" />
            <span className="vertical-switch__label">{label}</span>
            {typeof count === 'number' && (
              <span className="wishlist-tabs__count">{count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
