import { useTranslation } from 'react-i18next'
import { Landmark, Map, UtensilsCrossed } from 'lucide-react'
import './VerticalSwitch.css'
import './WishlistTabs.css'

export type WishlistTab = 'tours' | 'restaurants' | 'places'

interface WishlistTabsProps {
  active: WishlistTab
  tourCount: number
  restaurantCount: number
  placeCount: number
  onChange: (tab: WishlistTab) => void
}

/**
 * Tours / Restaurants toggle for the wishlist.
 *
 * Reuses the hero's vertical-switch pill styling (imported above) so the two
 * vertical selectors read as one family. The count lives inside each label, so
 * the tab itself says what it holds before you tap it.
 */
export default function WishlistTabs({ active, tourCount, restaurantCount, placeCount, onChange }: WishlistTabsProps) {
  const { t } = useTranslation()
  const options: { id: WishlistTab; label: string; count: number; Icon: typeof Map }[] = [
    {
      id: 'tours',
      label: t('wishlist.tabTours', { defaultValue: 'Tours' }),
      count: tourCount,
      Icon: Map,
    },
    {
      id: 'restaurants',
      label: t('wishlist.tabRestaurants', { defaultValue: 'Restaurants' }),
      count: restaurantCount,
      Icon: UtensilsCrossed,
    },
    {
      id: 'places',
      label: t('wishlist.tabPlaces', { defaultValue: 'Places' }),
      count: placeCount,
      Icon: Landmark,
    },
  ]

  return (
    <div
      className="vertical-switch wishlist-tabs"
      role="group"
      aria-label={t('wishlist.tabsLabel', { defaultValue: 'Wishlist category' })}
    >
      {options.map(({ id, label, count, Icon }) => {
        const isActive = active === id
        return (
          <button
            key={id}
            type="button"
            className={`vertical-switch__option wishlist-tabs__option${isActive ? ' vertical-switch__option--active' : ''}`}
            aria-pressed={isActive}
            onClick={() => onChange(id)}
          >
            <Icon className="vertical-switch__icon" size={16} aria-hidden="true" />
            <span className="vertical-switch__label">{label}</span>
            <span className="wishlist-tabs__count">{count}</span>
          </button>
        )
      })}
    </div>
  )
}
