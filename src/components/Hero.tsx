import { useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SearchBar from './SearchBar'
import StaysSearchBar from './StaysSearchBar'
import VerticalSwitch from './VerticalSwitch'
import { heroVariantFromPath } from '../lib/heroVertical'
import './Hero.css'

// One headline for every browse vertical (tours, places, restaurants): the
// brand sells the whole of Ghana — tours, attractions and tables — not one
// corner of it. Stays keeps its own copy.
const TITLE = 'Discover the Best Things to Do in Ghana'
const SUBTITLE = 'Book tours, explore attractions and find restaurants.'
const STAYS_TITLE = 'Find Your Perfect Stay in Ghana'
const STAYS_SUBTITLE = 'Compare hotels, apartments and unique stays from trusted local hosts.'

export default function Hero() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const variant = heroVariantFromPath(pathname)
  const isRestaurants = variant === 'restaurants'
  const isStays = variant === 'stays'
  const isPlaces = variant === 'places'
  const title = isStays
    ? t('hero.staysTitle', { defaultValue: STAYS_TITLE })
    : t('hero.title', { defaultValue: TITLE })
  const subtitle = isStays
    ? t('hero.staysSubtitle', { defaultValue: STAYS_SUBTITLE })
    : t('hero.subtitle', { defaultValue: SUBTITLE })
  const heroRef = useRef<HTMLElement>(null)

  return (
    <section
      // One hero design for every browse vertical — only the tab list and
      // the search target change per route. Stays keeps its own hero.
      className={`hero${isStays ? ' hero--stays' : ' hero--browse'}`}
      ref={heroRef}
    >
      <div className="hero-content">
        <h1 className="hero-headline">
          {!isStays && title === TITLE ? (
            <>
              Discover the Best{' '}
              <span className="hero-headline-break hero-headline-break--mobile" aria-hidden="true" />
              <span className="hero-headline-nowrap">Things</span>
              <span className="hero-headline-break hero-headline-break--desktop" aria-hidden="true" />
              {' '}to Do in <em className="hero-headline-emphasis">Ghana<svg className="hero-headline-swoosh" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path d="M1 12Q83 -8 199 7Q101 4 1 14" fill="#edb635" /></svg></em>
            </>
          ) : title}
        </h1>
        <p className="hero-tagline">{subtitle}</p>
        {isStays ? (
          <div className="hero-search-card">
            <VerticalSwitch variant="hero" />
            <div className="hero-search-card__divider" aria-hidden="true" />
            <StaysSearchBar />
          </div>
        ) : (
          <>
            <VerticalSwitch variant="hero" />
            <SearchBar
              variant={isRestaurants ? 'restaurants' : isPlaces ? 'places' : 'tours'}
            />
          </>
        )}
      </div>
    </section>
  )
}
