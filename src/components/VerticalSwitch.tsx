import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BedDouble, Landmark, Map, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { heroVariantFromPath } from '../lib/heroVertical'
import { prepareVerticalSwitch } from '../lib/useVerticalScrollReset'
import { prefetchPlacesHome, prefetchRestaurantHome, prefetchStaysHome, prefetchToursBrowse } from '../lib/prefetchVertical'
import './VerticalSwitch.css'

interface VerticalOption {
  id: 'tours' | 'places' | 'restaurants' | 'stays'
  homeTo: string
  browseTo: string
  labelKey: string
  label: string
  /** Phone-only compact label — the full label is kept for the a11y name. */
  shortLabel: string
  icon: LucideIcon
}

/**
 * "Tours & Activities" uses a map glyph: it reads as a guided itinerary, and
 * the location pin in the search field already owns the "place" metaphor.
 */
const OPTIONS: VerticalOption[] = [
  { id: 'tours', homeTo: '/', browseTo: '/tours', labelKey: 'hero.verticalTours', label: 'Tours & Activities', shortLabel: 'Tours', icon: Map },
  { id: 'places', homeTo: '/places', browseTo: '/places?view=all', labelKey: 'hero.verticalPlaces', label: 'Places', shortLabel: 'Places', icon: Landmark },
  { id: 'restaurants', homeTo: '/restaurants', browseTo: '/restaurants?view=all', labelKey: 'hero.verticalRestaurants', label: 'Restaurants', shortLabel: 'Restaurants', icon: UtensilsCrossed },
  { id: 'stays', homeTo: '/stays', browseTo: '/stays?sort=recommended', labelKey: 'hero.verticalHotels', label: 'Hotels & Stays', shortLabel: 'Stays', icon: BedDouble },
]

/** Prototype hero tab glyphs — kept local so the shared pill switch stays unchanged. */
const HERO_ICON_PATHS: Record<VerticalOption['id'], string> = {
  tours: 'M2 5l7 -3 6 3 7 -3v17l-7 3 -6 -3 -7 3ZM9 2v17M15 5v17',
  places: 'M2 9l10 -6 10 6ZM5 12v6m5 -6v6m4 -6v6m5 -6v6M2 21h20',
  restaurants: 'M3 2v6q0 4 4 4t4 -4V2M7 2v20M20 22V2q-5 2 -5 12h5',
  stays: 'M2 20v-8a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8M4 10V6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v4M12 4v6M2 18h20',
}

interface VerticalSwitchProps {
  /** 'pill' (default) is the compact text switch; 'hero' adds icons and the full-width tab bar. */
  variant?: 'pill' | 'hero'
  /**
   * 'home' links to vertical landing pages. 'browse' links to each vertical's
   * filter page and is used by the shared results header.
   */
  mode?: 'home' | 'browse'
}

/**
 * Route-driven choice between the storefront verticals. Links, rather than
 * local state, keep each vertical's URL shareable and let the catalogue's
 * filters and SEO work from a real address. Switching replaces the history
 * entry (tabs do not stack). Every vertical is code-split, so hovering
 * or focusing a tab warms its chunk + data (and App warms the home chunks on
 * idle), which keeps the first switch free of a Suspense fallback.
 */
export default function VerticalSwitch({ variant = 'pill', mode = 'home' }: VerticalSwitchProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = heroVariantFromPath(pathname)
  const isHero = variant === 'hero'

  return (
    <div
      className={`vertical-switch vertical-switch--four${isHero ? ' vertical-switch--hero' : ''}`}
      role="group"
      aria-label={t('hero.verticalSwitchLabel', { defaultValue: 'Browse by category' })}
    >
      {OPTIONS.map((option) => {
        const Icon = option.icon
        const isActive = active === option.id
        const prefetch =
          option.id === 'stays'
            ? prefetchStaysHome
            : option.id === 'restaurants'
              ? prefetchRestaurantHome
              : option.id === 'places'
                ? prefetchPlacesHome
                : mode === 'browse'
                  ? prefetchToursBrowse
                  : undefined
        const to = mode === 'browse' ? option.browseTo : option.homeTo

        return (
          <Link
            key={option.id}
            to={to}
            replace
            viewTransition
            className={`vertical-switch__option${isActive ? ' vertical-switch__option--active' : ''}`}
            aria-label={t(option.labelKey, { defaultValue: option.label })}
            aria-current={isActive ? 'page' : undefined}
            onMouseEnter={!isActive ? prefetch : undefined}
            onFocus={!isActive ? prefetch : undefined}
            // Finger-down is the earliest reliable intent signal on touch —
            // warm the chunk before the click commits the navigation.
            onPointerDown={!isActive ? prefetch : undefined}
            onClick={(event) => {
              // Let the browser handle new-tab / modified clicks as usual.
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              // The active browse tab must not wipe the filters the visitor
              // already applied; its href still supports opening a fresh tab.
              if (mode === 'browse' && isActive) {
                event.preventDefault()
                return
              }
              prepareVerticalSwitch(mode)
            }}
          >
            {isHero ? (
              <svg
                className="vertical-switch__icon vertical-switch__icon--hero"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={HERO_ICON_PATHS[option.id]} />
              </svg>
            ) : (
              <Icon className="vertical-switch__icon" size={16} aria-hidden="true" />
            )}
            <span className="vertical-switch__text">
              <span className="vertical-switch__label">
                <span className="vertical-switch__label-long">
                  {t(option.labelKey, { defaultValue: option.label })}
                </span>
                <span className="vertical-switch__label-short">
                  {option.shortLabel}
                </span>
              </span>
            </span>
          </Link>
        )
      })}
    </div>
  )
}
