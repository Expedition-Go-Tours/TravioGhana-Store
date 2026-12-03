import { useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SearchBar from './SearchBar'
import StaysSearchBar from './StaysSearchBar'
import VerticalSwitch from './VerticalSwitch'
import { heroVariantFromPath } from '../lib/heroVertical'
import './Hero.css'

const RESTAURANT_TITLE = 'Discover Your Next Favourite Table'
const RESTAURANT_SUBTITLE =
  'Reserve restaurants, rooftop spots and authentic local dining experiences.'
const STAYS_TITLE = 'Find Your Perfect Stay in Ghana'
const STAYS_SUBTITLE = 'Compare hotels, apartments and unique stays from trusted local hosts.'
const PLACES_TITLE = 'Find Your Next Unforgettable Place'
const PLACES_SUBTITLE = 'Check out the places that make Ghana worth the journey.'

export default function Hero() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const variant = heroVariantFromPath(pathname)
  const isRestaurants = variant === 'restaurants'
  const isStays = variant === 'stays'
  const isPlaces = variant === 'places'
  const title = isStays
    ? t('hero.staysTitle', { defaultValue: STAYS_TITLE })
    : isRestaurants
      ? t('hero.restaurantTitle', { defaultValue: RESTAURANT_TITLE })
      : isPlaces
        ? t('hero.placesTitle', { defaultValue: PLACES_TITLE })
        : t('hero.title')
  const subtitle = isStays
    ? t('hero.staysSubtitle', { defaultValue: STAYS_SUBTITLE })
    : isRestaurants
      ? t('hero.restaurantSubtitle', { defaultValue: RESTAURANT_SUBTITLE })
      : isPlaces
        ? t('hero.placesSubtitle', { defaultValue: PLACES_SUBTITLE })
        : t('hero.subtitle')
  const heroRef = useRef<HTMLElement>(null)

  return (
    <section
      className={`hero${isRestaurants ? ' hero--restaurants' : ''}${isPlaces ? ' hero--places' : ''}${isStays ? ' hero--stays' : ''}`}
      ref={heroRef}
    >
      <div className="hero-content">
        <h1 className="hero-headline">
          {!isRestaurants && !isPlaces && !isStays && title === 'Book Unforgettable Experiences in Ghana' ? (
            <><span className="hero-headline-line">Book Unforgettable</span>{' '}<span className="hero-headline-line">Experiences in Ghana</span></>
          ) : title}
        </h1>
        <p className="hero-tagline">{subtitle}</p>
        <div className="hero-search-card">
          <VerticalSwitch variant="hero" />
          <div className="hero-search-card__divider" aria-hidden="true" />
          {isStays ? (
            <StaysSearchBar />
          ) : (
            <SearchBar
              variant={isRestaurants ? 'restaurants' : isPlaces ? 'places' : 'tours'}
            />
          )}
        </div>
      </div>
    </section>
  )
}
