import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BedDouble, Landmark, Map, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { heroVariantFromPath } from '../lib/heroVertical'
import { prepareVerticalSwitch } from '../lib/useVerticalScrollReset'
import { prefetchPlacesHome, prefetchRestaurantHome, prefetchStaysHome } from '../lib/prefetchVertical'
import './VerticalSwitch.css'

interface VerticalOption {
  id: string
  to: string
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
  { id: 'tours', to: '/', labelKey: 'hero.verticalTours', label: 'Tours & Activities', shortLabel: 'Tours', icon: Map },
  { id: 'places', to: '/places', labelKey: 'hero.verticalPlaces', label: 'Places', shortLabel: 'Places', icon: Landmark },
  { id: 'restaurants', to: '/restaurants', labelKey: 'hero.verticalRestaurants', label: 'Restaurants', shortLabel: 'Restaurants', icon: UtensilsCrossed },
  { id: 'stays', to: '/stays', labelKey: 'hero.verticalHotels', label: 'Hotels & Stays', shortLabel: 'Stays', icon: BedDouble },
]

interface VerticalSwitchProps {
  /** 'pill' (default) is the compact text switch; 'hero' adds icons and the full-width tab bar. */
  variant?: 'pill' | 'hero'
}

/**
 * Route-driven choice between the storefront verticals. Links, rather than
 * local state, keep each vertical's URL shareable and let the catalogue's
 * filters and SEO work from a real address. Switching replaces the history
 * entry (tabs do not stack). The three verticals are code-split, so hovering
 * or focusing a tab warms its chunk + data (and App warms all three on idle),
 * which keeps the first switch free of a Suspense fallback.
 */
export default function VerticalSwitch({ variant = 'pill' }: VerticalSwitchProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = heroVariantFromPath(pathname)
  const isHero = variant === 'hero'

  return (
    <div
      className={`vertical-switch${isHero ? ' vertical-switch--hero' : ''}`}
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
                : undefined

        return (
          <Link
            key={option.id}
            to={option.to}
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
              prepareVerticalSwitch()
            }}
          >
            <Icon className="vertical-switch__icon" size={isHero ? 20 : 16} aria-hidden="true" />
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
