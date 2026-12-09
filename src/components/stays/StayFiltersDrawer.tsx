import { Check, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import {
  STAY_AMENITY_FILTERS,
  STAY_PRICE_BANDS,
  type StayFilters,
  type StayPriceBand,
} from '../../lib/staysScope'
import { STAY_CATEGORIES, type StayCategoryId } from '../../data/stays'
import { useOverlayDialog } from './useOverlayDialog'

const RATING_OPTIONS = [
  { value: '', label: 'Any rating' },
  { value: '4.5', label: '4.5 and above' },
  { value: '4', label: '4.0 and above' },
  { value: '3.5', label: '3.5 and above' },
]

interface FilterSectionProps {
  title: string
  options: { value: string; label: string }[]
  selected: string[]
  onChange: (value: string) => void
  single?: boolean
}

function FilterSection({ title, options, selected, onChange, single = false }: FilterSectionProps) {
  return (
    <section className="stay-filter-section">
      <h3 className="stay-filter-section__title">{title}</h3>
      <div
        className="stay-filter-options"
        role={single ? 'radiogroup' : 'group'}
        aria-label={title}
      >
        {options.map((option) => {
          const active = selected.includes(option.value)
          return (
            <button
              key={option.value || 'any'}
              type="button"
              role={single ? 'radio' : 'checkbox'}
              aria-checked={active}
              className={`stay-filter-option${active ? ' is-active' : ''}`}
              onClick={() => onChange(option.value)}
            >
              <span
                className={`stay-filter-option__check${
                  single ? ' stay-filter-option__check--radio' : ''
                }`}
                aria-hidden="true"
              >
                {active && <Check size={13} strokeWidth={3} />}
              </span>
              <span>{option.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

interface StayFiltersDrawerProps {
  open: boolean
  onClose: () => void
  filters: StayFilters
  resultCount: number
  onSelectCategory: (category: StayCategoryId | null) => void
  onSelectPrice: (band: StayPriceBand | null) => void
  onSelectRating: (rating: number | null) => void
  onToggleAmenity: (amenity: string) => void
  onClear: () => void
}

/**
 * Results filters in a slide-in drawer on desktop and a bottom sheet on
 * phones. Filters apply to the URL immediately; the footer gives the same
 * "show results" affordance as the Tours listing.
 */
export default function StayFiltersDrawer({
  open,
  onClose,
  filters,
  resultCount,
  onSelectCategory,
  onSelectPrice,
  onSelectRating,
  onToggleAmenity,
  onClear,
}: StayFiltersDrawerProps) {
  const panelRef = useOverlayDialog(open, onClose)
  const activeAmenities = filters.amenities ?? []
  const activeCount =
    (filters.category ? 1 : 0) +
    (filters.priceBand ? 1 : 0) +
    (filters.minRating != null ? 1 : 0) +
    activeAmenities.length

  if (!open) return null

  return createPortal(
    <div className="stay-filter-drawer-root">
      <div
        className="stay-filter-drawer__backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        ref={panelRef}
        className="stay-filter-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stay-filters-title"
        tabIndex={-1}
      >
        <header className="stay-filter-drawer__header">
          <div>
            <p className="stay-filter-drawer__kicker">Refine results</p>
            <h2 id="stay-filters-title" className="stay-filter-drawer__title">
              Filters
              {activeCount > 0 && (
                <span className="stay-filter-drawer__badge">{activeCount}</span>
              )}
            </h2>
          </div>
          <button
            type="button"
            className="stay-filter-drawer__close"
            onClick={onClose}
            aria-label="Close filters"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="stay-filter-drawer__body">
          <FilterSection
            title="Property type"
            single
            options={[
              { value: '', label: 'All property types' },
              ...STAY_CATEGORIES.map((category) => ({
                value: category.id,
                label: category.label,
              })),
            ]}
            selected={[filters.category ?? '']}
            onChange={(value) =>
              onSelectCategory((value || null) as StayCategoryId | null)
            }
          />

          <FilterSection
            title="Price per night"
            single
            options={[
              { value: '', label: 'Any price' },
              ...STAY_PRICE_BANDS.map((band) => ({
                value: band.value,
                label: band.label,
              })),
            ]}
            selected={[filters.priceBand ?? '']}
            onChange={(value) => onSelectPrice((value || null) as StayPriceBand | null)}
          />

          <FilterSection
            title="Guest rating"
            single
            options={RATING_OPTIONS}
            selected={[filters.minRating != null ? String(filters.minRating) : '']}
            onChange={(value) => onSelectRating(value ? Number(value) : null)}
          />

          <FilterSection
            title="Amenities"
            options={STAY_AMENITY_FILTERS.map((amenity) => ({
              value: amenity,
              label: amenity,
            }))}
            selected={activeAmenities}
            onChange={onToggleAmenity}
          />
        </div>

        <footer className="stay-filter-drawer__footer">
          {activeCount > 0 ? (
            <button
              type="button"
              className="stay-filter-drawer__clear"
              onClick={onClear}
            >
              Clear all
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="stay-filter-drawer__show"
            onClick={onClose}
          >
            Show {resultCount} {resultCount === 1 ? 'stay' : 'stays'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
