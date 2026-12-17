import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { AnimatePresence, MotionConfig, motion, type Variants } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { MapPin, Search, UtensilsCrossed } from 'lucide-react'
import { tourPath } from '../lib/tourPath'
import { useTranslation } from 'react-i18next'
import { useSearchAutocomplete, type SearchSuggestion } from '../hooks/useSearchAutocomplete'
import {
  useRestaurantSearch,
  type RestaurantPlaceSuggestion,
} from '../hooks/useRestaurantSearch'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import { useRecentSearches, type RecentSearch } from '../hooks/useRecentSearches'
import { useLocationSearch } from '../context/LocationSearchContext'
import {
  resolveRestaurantSearch,
  restaurantPlaceHref,
  restaurantSearchHref,
} from '../lib/restaurantScope'
import { placeSuggestionHref, resolvePlaceSearch } from '../lib/placeSearch'
import { useSearchInput } from '../context/SearchInputContext'
import { trackSearch } from '../lib/analytics'
import type { HeroVariant } from '../lib/heroVertical'
import SearchSuggestionIcon from './shared/SearchSuggestionIcon'
import OptimizedImage from './shared/OptimizedImage'
import './SearchBar.css'

interface SearchBarProps {
  variant?: HeroVariant
}

type RestaurantSuggestion =
  | {
      kind: 'restaurant'
      id: string
      name: string
      subtitle: string
      meta: string
      badge: string
      image: string | null
      venue: RestaurantVenue
    }
  | {
      kind: 'place'
      id: string
      name: string
      subtitle: string
      meta: string
      badge: string
      place: RestaurantPlaceSuggestion
    }

function displayLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function restaurantMeta(venue: RestaurantVenue): string {
  if (venue.rating != null) {
    const reviews = `${venue.reviewCount} Travio ${venue.reviewCount === 1 ? 'review' : 'reviews'}`
    return `${venue.rating.toFixed(1)} · ${reviews}`
  }
  if (venue.external?.rating != null) {
    const source = venue.external.source === 'TRIPADVISOR'
      ? 'Tripadvisor'
      : displayLabel(venue.external.source)
    return `${source} ${venue.external.rating.toFixed(1)} · external`
  }
  return 'New on Travio'
}

function toRestaurantSuggestions(
  restaurants: RestaurantVenue[],
  places: RestaurantPlaceSuggestion[],
): RestaurantSuggestion[] {
  return [
    ...restaurants.map((venue) => ({
      kind: 'restaurant' as const,
      id: `restaurant-${venue.id}`,
      name: venue.name,
      subtitle: [venue.neighbourhood, venue.city].filter(Boolean).join(', ') || 'Ghana',
      meta: venue.cuisines.length > 0
        ? `${venue.cuisines.slice(0, 2).map(displayLabel).join(' · ')} · ${restaurantMeta(venue)}`
        : restaurantMeta(venue),
      badge: 'Restaurant',
      image: venue.coverPhoto,
      venue,
    })),
    ...places.map((place) => ({
      kind: 'place' as const,
      id: `place-${place.name}-${place.latitude}-${place.longitude}`,
      name: place.name,
      subtitle: place.subtitle || 'Ghana',
      meta: `${place.restaurantCount} ${place.restaurantCount === 1 ? 'restaurant' : 'restaurants'} nearby`,
      badge: 'Place',
      place,
    })),
  ]
}

const dropdownVariants: Variants = {
  hidden: { opacity: 0, y: -8, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.18, ease: 'easeOut' },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.985,
    transition: { duration: 0.15, ease: 'easeIn' },
  },
}

function suggestionKindClass(kind: string) {
  if (kind === 'attraction') return ' suggestion--attraction'
  if (kind === 'region') return ' suggestion--region'
  if (kind === 'tour') return ' suggestion--tour'
  return ' suggestion--place'
}

function useCompactSearchPlaceholder() {
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(max-width: 650px)').matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(max-width: 650px)')
    const sync = () => setCompact(media.matches)
    sync()
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', sync)
      return () => media.removeEventListener('change', sync)
    }
    media.addListener?.(sync)
    return () => media.removeListener?.(sync)
  }, [])
  return compact
}

export default function SearchBar({ variant = 'tours' }: SearchBarProps) {
  const { t } = useTranslation()
  const compactPlaceholder = useCompactSearchPlaceholder()
  const navigate = useNavigate()
  const { setLocation } = useLocationSearch()
  const { searchValue, setSearchValue } = useSearchInput()
  const isRestaurants = variant === 'restaurants'
  const isPlaces = variant === 'places'
  const [restaurantValue, setRestaurantValue] = useState('')
  const activeValue = isRestaurants ? restaurantValue : searchValue
  const [showDropdown, setShowDropdown] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [isFocused, setIsFocused] = useState(false)
  const [isPersonalizing, setIsPersonalizing] = useState(false)
  const {
    suggestions,
    isSearching: isTourSearching,
    stats,
  } = useSearchAutocomplete(activeValue, {
    // The Places bar hides tours; request only what it renders so tours cannot
    // consume every result slot.
    kinds: isPlaces ? 'place,attraction,region' : undefined,
  })
  const {
    restaurants,
    places,
    isSearching: isRestaurantSearching,
  } = useRestaurantSearch(isRestaurants ? activeValue : '')
  const { recentSearches, addSearch, removeSearch, clearAll } = useRecentSearches()
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const suppressBlurRef = useRef(false)

  const isSearching = isRestaurants ? isRestaurantSearching : isTourSearching
  const restaurantSuggestions = useMemo(
    () => isRestaurants ? toRestaurantSuggestions(restaurants, places) : [],
    [isRestaurants, restaurants, places],
  )
  // Places searches destinations and attractions only — a tour title is a
  // booking result, not a place, so it stays on the tours vertical.
  const visibleSuggestions = useMemo(
    () => isPlaces ? suggestions.filter((s) => s.kind !== 'tour') : suggestions,
    [isPlaces, suggestions],
  )
  const setActiveValue = useCallback((next: string) => {
    if (isRestaurants) setRestaurantValue(next)
    else setSearchValue(next)
  }, [isRestaurants, setSearchValue])

  const navigateToSuggestion = useCallback((suggestion: SearchSuggestion) => {
    setShowDropdown(false)
    setActiveValue('')
    setHighlightedIndex(-1)
    setIsFocused(false)
    inputRef.current?.blur()

    // Places: open the place's own page (or the region's filtered list) —
    // exactly what the recent-search entry will reopen later.
    if (isPlaces) {
      const href = placeSuggestionHref(suggestion)
      addSearch({
        slug: suggestion.slug || suggestion.name,
        title: suggestion.name,
        type: 'destination',
        region: suggestion.region,
        href,
      })
      if (suggestion.region) setLocation(suggestion.region)
      navigate(href)
      return
    }

    // Tour: go to product page, set region for homepage personalization
    if (suggestion.kind === 'tour' && suggestion.slug) {
      addSearch({ id: suggestion.tourId, slug: suggestion.slug, title: suggestion.name, type: 'tour', image: suggestion.image, city: suggestion.city, region: suggestion.region })
      if (suggestion.region) setLocation(suggestion.region)
      navigate(tourPath(suggestion.tourId, suggestion.slug))
      return
    }

    // Attraction: go to search results with attraction param, set region
    if (suggestion.kind === 'attraction') {
      addSearch({ slug: suggestion.name, title: suggestion.name, type: 'destination', region: suggestion.region })
      if (suggestion.region) setLocation(suggestion.region)
      setIsPersonalizing(true)
      navigate(`/tours?attraction=${encodeURIComponent(suggestion.name)}&place=${encodeURIComponent(suggestion.region || '')}`)
      return
    }

    // Place: go to place-scoped listing, set region for homepage personalization
    if (suggestion.kind === 'place') {
      addSearch({ slug: suggestion.name, title: suggestion.name, type: 'destination', region: suggestion.region })
      if (suggestion.region) setLocation(suggestion.region)
      setIsPersonalizing(true)
      navigate(`/tours?place=${encodeURIComponent(suggestion.name)}`)
      return
    }

    // Region: go to region listing, set region for homepage personalization
    if (suggestion.kind === 'region') {
      addSearch({ slug: suggestion.name, title: suggestion.name, type: 'destination', region: suggestion.region })
      // suggestion.name is e.g. "Ashanti Region" — store raw region for API matching
      const rawRegion = suggestion.region || suggestion.name.replace(/\s*Region$/i, '')
      setLocation(rawRegion)
      setIsPersonalizing(true)
      navigate(`/tours?place=${encodeURIComponent(suggestion.name)}`)
      return
    }

    // Fallback: text search
    addSearch({ slug: suggestion.name, title: suggestion.name, type: 'destination' })
    setIsPersonalizing(true)
    navigate(`/tours?place=${encodeURIComponent(suggestion.name)}`)
  }, [navigate, addSearch, setLocation, setActiveValue, isPlaces])

  const navigateToRestaurantSuggestion = useCallback((item: RestaurantSuggestion) => {
    setShowDropdown(false)
    setRestaurantValue('')
    setHighlightedIndex(-1)
    setIsFocused(false)
    inputRef.current?.blur()

    if (item.kind === 'restaurant') {
      navigate(`/restaurants/${item.venue.slug}`)
      return
    }

    const { place } = item
    // Restaurant history rails query the catalogue by city/place, so record the
    // same name used by the results URL. Raw coordinates never invent history.
    setLocation(place.name)
    // A city becomes the City facet; any other place is a radius scope. The
    // sidebar search and the results heading read the same filters.
    navigate(restaurantPlaceHref(place))
  }, [navigate, setLocation])

  const navigateToRecent = useCallback((item: RecentSearch) => {
    setShowDropdown(false)
    setActiveValue('')
    setHighlightedIndex(-1)
    setIsFocused(false)
    inputRef.current?.blur()
    // Personalize the homepage exactly like the live suggestion does. Entries
    // carry the region; ones saved before that only have the tour's city.
    const region = item.region || item.city
    if (region) setLocation(region)
    if (item.type === 'destination') {
      if (isPlaces) {
        // Reopen exactly where the suggestion first landed (place page or
        // region filter); entries saved before hrefs existed fall back to a
        // text search on the index.
        navigate(item.href || `/places?q=${encodeURIComponent(item.title)}`)
      } else {
        setIsPersonalizing(true)
        navigate(`/tours?place=${encodeURIComponent(item.title)}`)
      }
    } else if (item.type === 'tour' && item.slug) {
      navigate(tourPath(item.id, item.slug))
    }
  }, [navigate, setLocation, setActiveValue, isPlaces])

  const navigateToSearchPage = useCallback(() => {
    setShowDropdown(false)
    setHighlightedIndex(-1)
    const q = activeValue.trim()
    if (!q) return
    if (isRestaurants) {
      // Same rule as tours: a typed place resolves to a place scope, and only
      // an unmatched keyword becomes a text search. Only the resolved place
      // records history — a cuisine or venue keyword must not invent one.
      const resolution = resolveRestaurantSearch(q, places)
      if (resolution.kind === 'place') setLocation(resolution.place.name)
      navigate(restaurantSearchHref(q, places))
      return
    }
    // Places: a typed place resolves to its own page and a region to its
    // filtered list, exactly like the tours and restaurants searches. Only an
    // unmatched keyword becomes a text search on the index.
    if (isPlaces) {
      trackSearch(q)
      const resolution = resolvePlaceSearch(q, suggestions)
      if (resolution.kind === 'place') {
        navigate(`/places/${resolution.slug}`)
      } else if (resolution.kind === 'region') {
        const region = resolution.region || resolution.name.replace(/\s*Region$/i, '')
        navigate(`/places?region=${encodeURIComponent(region)}`)
      } else {
        navigate(`/places?q=${encodeURIComponent(q)}`)
      }
      return
    }
    trackSearch(q)
    // Use the top suggestion to route to the correct page type
    if (suggestions.length > 0) {
      // Prefer place/region over attraction for Enter — user likely wants the destination, not a single site
      const top = suggestions[0]
      // Find a place/region that actually matches the query (not a random substring match)
      const matchingPlace = suggestions.find(s =>
        (s.kind === 'place' || s.kind === 'region') &&
        (s.name.toLowerCase().startsWith(q.toLowerCase()) ||
         q.toLowerCase().startsWith(s.name.toLowerCase()))
      )
      if (matchingPlace) {
        if (matchingPlace.region) setLocation(matchingPlace.region)
        navigate(`/tours?place=${encodeURIComponent(matchingPlace.name)}`)
      } else if (top.kind === 'place' || top.kind === 'region') {
        if (top.region) setLocation(top.region)
        navigate(`/tours?place=${encodeURIComponent(top.name)}`)
      } else {
        // Tour / attraction / no match — land on the All Tours page for the
        // query (a tour keyword becomes a text search there; a place becomes
        // place-scoped). Selecting a tour from the dropdown still opens the
        // tour page — this is only the Enter / Search-button path.
        const regionName = top.region || ''
        if (regionName) setLocation(regionName)
        navigate(`/tours?place=${encodeURIComponent(q)}`)
      }
    } else {
      navigate(`/tours?place=${encodeURIComponent(q)}`)
    }
  }, [activeValue, isRestaurants, isPlaces, navigate, setLocation, suggestions, places])

  useEffect(() => {
    if (visibleSuggestions.length > 0 && activeValue.trim().length >= 2) {
      window.setTimeout(() => setShowDropdown(true), 0)
      window.setTimeout(() => setHighlightedIndex(-1), 0)
    } else if (!isSearching && activeValue.trim().length >= 2) {
      // No suggestions — still show dropdown for "no matches" state
      window.setTimeout(() => setShowDropdown(true), 0)
      window.setTimeout(() => setHighlightedIndex(-1), 0)
    } else {
      window.setTimeout(() => setShowDropdown(false), 0)
      window.setTimeout(() => setHighlightedIndex(-1), 0)
    }
  }, [visibleSuggestions, activeValue, isSearching])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const insideContainer = containerRef.current?.contains(e.target as Node)
      const insideDropdown = dropdownRef.current?.contains(e.target as Node)
      if (!insideContainer && !insideDropdown) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const dropdownOpen = isRestaurants
    ? isFocused && activeValue.trim().length >= 2
    : (isFocused && recentSearches.length > 0) ||
      (showDropdown && (visibleSuggestions.length > 0 || activeValue.trim().length >= 2)) ||
      (isSearching && isFocused)

  const showSkeleton = isRestaurants
    ? isSearching && restaurantSuggestions.length === 0 && activeValue.trim().length >= 2
    : isSearching && isFocused && visibleSuggestions.length === 0 && activeValue.trim().length < 2

  useEffect(() => {
    if (!dropdownOpen) return
    // Dismiss only once the search bar itself leaves the viewport. Small
    // swipes (and the scroll jostle from mobile keyboards) keep the dropdown
    // open, matching the restaurants variant's behavior.
    const onScroll = () => {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setShowDropdown(false)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [dropdownOpen])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setActiveValue(e.target.value)
    // Typing starts a fresh interaction, so drop the "handing off to the results
    // page" flag. This used to be reset from an effect watching isSearching,
    // which set state synchronously during an effect and cascaded a render.
    if (isPersonalizing) setIsPersonalizing(false)
  }

  const handleItemMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    suppressBlurRef.current = true
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const itemCount = isRestaurants ? restaurantSuggestions.length : visibleSuggestions.length
    if (!dropdownOpen) {
      if (e.key === 'ArrowDown' && itemCount > 0) {
        e.preventDefault()
        setShowDropdown(true)
        setHighlightedIndex(0)
      }
      return
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setHighlightedIndex(prev => (prev < itemCount - 1 ? prev + 1 : 0))
        break
      case 'ArrowUp':
        e.preventDefault()
        setHighlightedIndex(prev => (prev > 0 ? prev - 1 : itemCount - 1))
        break
      case 'Enter':
        e.preventDefault()
        if (highlightedIndex >= 0 && highlightedIndex < itemCount) {
          if (isRestaurants) navigateToRestaurantSuggestion(restaurantSuggestions[highlightedIndex])
          else navigateToSuggestion(visibleSuggestions[highlightedIndex])
        } else {
          navigateToSearchPage()
        }
        break
      case 'Tab':
        if (highlightedIndex >= 0 && highlightedIndex < itemCount) {
          e.preventDefault()
          if (isRestaurants) navigateToRestaurantSuggestion(restaurantSuggestions[highlightedIndex])
          else navigateToSuggestion(visibleSuggestions[highlightedIndex])
        } else {
          setShowDropdown(false)
        }
        break
      case 'Escape':
        e.preventDefault()
        setShowDropdown(false)
        setHighlightedIndex(-1)
        inputRef.current?.blur()
        break
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // The Search button ALWAYS runs the search — it must never open a suggestion.
    // It used to fall through to the highlighted row, and because the hover
    // handler fed the same index the arrow keys use, a mouse crossing the
    // dropdown made the button open whichever tour it passed over. Suggestions
    // now open only on an explicit click (or via Tab).
    navigateToSearchPage()
  }

  const hasQuery = activeValue.trim().length >= 2

  return (
    <div className={`hero-search-wrap${isSearching ? ' searching' : ''}`} ref={containerRef}>
      <form className="hero-search-form" onSubmit={handleSubmit}>
        <div id="hero-search-bar" className={`hero-search-bar${isFocused ? ' focused' : ''}`} ref={barRef}>
          <div className="hero-search-input-wrap">
            <span className="hero-search-icon-slot" aria-hidden="true">
              {isSearching || isPersonalizing ? (
                <span className="search-loading-spinner" />
              ) : (
                <MapPin className="hero-search-icon" size={24} />
              )}
            </span>
            <div className="hero-search-input-inner">
              <input
                ref={inputRef}
                id="hero-search-input"
                type="text"
                className="hero-search-input"
                placeholder={isRestaurants
                  ? compactPlaceholder
                    ? 'Restaurant or cuisine'
                    : 'Search by restaurant, city or cuisine'
                  : isPlaces
                    ? compactPlaceholder
                      ? 'Find a place'
                      : 'Search landmarks, attractions or cities'
                    : isPersonalizing
                      ? `${t('hero.search')}...`
                      : compactPlaceholder
                        ? 'Where to?'
                        : t('hero.destinationPlaceholder', { defaultValue: 'Search tours by city, region or activity' })}
                autoComplete="off"
                role={isRestaurants ? 'combobox' : undefined}
                aria-label={
                  isRestaurants
                    ? 'Search restaurants by name or place'
                    : isPlaces
                      ? t('hero.placesLabel', { defaultValue: 'Where do you want to explore?' })
                      : t('hero.destinationLabel', { defaultValue: 'Where do you want to go?' })
                }
                aria-expanded={isRestaurants ? dropdownOpen : undefined}
                aria-autocomplete="list"
                aria-controls="search-dropdown"
                value={activeValue}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                onFocus={() => {
                  setIsFocused(true)
                  if (visibleSuggestions.length > 0 && activeValue.trim().length >= 2) {
                    setShowDropdown(true)
                  }
                }}
                onBlur={() => {
                  if (suppressBlurRef.current) {
                    suppressBlurRef.current = false
                    return
                  }
                  setTimeout(() => setIsFocused(false), 150)
                }}
              />
            </div>
          </div>
          <div className="hero-search-btn-wrap">
            <button
              type="submit"
              className="hero-search-submit"
              aria-label={t('hero.search', { defaultValue: 'Search' })}
            >
              <Search size={18} className="hero-search-submit-icon" aria-hidden="true" />
            </button>
          </div>
        </div>

        <MotionConfig reducedMotion="user">
          <AnimatePresence initial={false}>
            {dropdownOpen && (
              <motion.div
                className="search-dropdown"
                id="search-dropdown"
                ref={dropdownRef}
                variants={dropdownVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                role="listbox"
              >
                {showSkeleton ? (
                  <div className="search-skeleton" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <div className="search-skeleton-row" key={i}>
                        <div className="search-skeleton-icon" />
                        <div className="search-skeleton-lines">
                          <div className="search-skeleton-line search-skeleton-line-title" />
                          <div className="search-skeleton-line search-skeleton-line-sub" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : isRestaurants ? (
                  <>
                    {restaurantSuggestions.length > 0 && (
                      <div className="search-smart-header">
                        <strong>Best matches</strong>
                        <span>Matching &ldquo;{activeValue.trim()}&rdquo;</span>
                      </div>
                    )}

                    {restaurantSuggestions.map((item, idx) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut', delay: Math.min(idx * 0.03, 0.45) }}
                      >
                        <div
                          className={`search-suggestion${item.kind === 'restaurant' ? ' suggestion--tour' : ' suggestion--place'}${idx === highlightedIndex ? ' highlighted' : ''}`}
                          role="option"
                          aria-selected={idx === highlightedIndex}
                          onMouseDown={(e) => {
                            handleItemMouseDown(e)
                            navigateToRestaurantSuggestion(item)
                          }}
                        >
                          {item.kind === 'restaurant' && item.image ? (
                            <div className="search-suggestion-thumb">
                              <OptimizedImage
                                src={item.image}
                                alt=""
                                width={42}
                                height={42}
                                fit="fill"
                                gravity="auto"
                                sizes="42px"
                                loading="eager"
                              />
                            </div>
                          ) : (
                            <div className="search-suggestion-icon-wrap">
                              <span className="search-suggestion-icon">
                                {item.kind === 'restaurant'
                                  ? <UtensilsCrossed size={18} aria-hidden="true" />
                                  : <MapPin size={18} aria-hidden="true" />}
                              </span>
                            </div>
                          )}
                          <div className="search-suggestion-text">
                            <span className="search-suggestion-title">{item.name}</span>
                            {item.subtitle && <span className="search-suggestion-sub">{item.subtitle}</span>}
                            {item.meta && <span className="search-suggestion-meta">{item.meta}</span>}
                          </div>
                          <span className="search-suggestion-badge">{item.badge}</span>
                        </div>
                      </motion.div>
                    ))}

                    {restaurantSuggestions.length === 0 && !isSearching && hasQuery && (
                      <div className="search-suggestion-empty">
                        <b>No matching restaurant or place found</b>
                        Try another Ghana city, neighbourhood or cuisine.
                      </div>
                    )}

                    {restaurantSuggestions.length > 0 && (
                      <div className="search-smart-footer">
                        <span>{restaurants.length} restaurants · {places.length} places</span>
                        <span>Ghana restaurant directory</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {/* Recent searches — only when idle (no query typed) */}
                    {isFocused && !hasQuery && recentSearches.length > 0 && (
                      <>
                        <div className="search-recent-panel">
                          <div className="search-recent-heading">{t('search.recentSearches')}</div>
                          {recentSearches.map((item) => (
                            <div
                              key={item.slug}
                              className="search-recent-item"
                              onMouseDown={(e) => {
                                handleItemMouseDown(e)
                                navigateToRecent(item)
                              }}
                            >
                              <div className="search-recent-clock">◷</div>
                              <div className="search-recent-text">
                                <span className="search-recent-title">{item.title}</span>
                                <span className="search-recent-sub">{item.type === 'destination' ? t('search.destination') : t('search.tour')}</span>
                              </div>
                              <button
                                type="button"
                                className="search-recent-remove"
                                onMouseDown={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  removeSearch(item.slug)
                                }}
                                aria-label={t('search.removeRecent')}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                          <div className="search-recent-clear" onMouseDown={(e) => { e.preventDefault(); clearAll() }}>
                            {t('search.clearRecent')}
                          </div>
                        </div>
                        {showDropdown && visibleSuggestions.length > 0 && <div className="search-recent-divider" />}
                      </>
                    )}

                    {/* Best matches header */}
                    {showDropdown && visibleSuggestions.length > 0 && (
                      <div className="search-smart-header">
                        <strong>Best matches</strong>
                        <span>Matching &ldquo;{activeValue.trim()}&rdquo;</span>
                      </div>
                    )}

                    {/* Suggestion items */}
                    {showDropdown && visibleSuggestions.length > 0 && (
                      <>
                        {visibleSuggestions.map((suggestion, idx) => {
                          const isHighlighted = idx === highlightedIndex
                          return (
                            <motion.div
                              key={suggestion.id}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.18, ease: 'easeOut', delay: Math.min(idx * 0.03, 0.45) }}
                            >
                              <div
                                className={`search-suggestion${suggestionKindClass(suggestion.kind)}${isHighlighted ? ' highlighted' : ''}`}
                                role="option"
                                aria-selected={isHighlighted}
                                onMouseDown={(e) => {
                                  handleItemMouseDown(e)
                                  navigateToSuggestion(suggestion)
                                }}
                              >
                                {(suggestion.kind === 'tour' || isPlaces) && suggestion.image ? (
                                  <div className="search-suggestion-thumb">
                                    {/* The payload's photo is full size; transform it to
                                        the 42px thumbnail box instead of downloading the
                                        whole original (up to ~370KB) per suggestion. */}
                                    <OptimizedImage
                                      src={suggestion.image}
                                      alt=""
                                      width={42}
                                      height={42}
                                      fit="fill"
                                      gravity="auto"
                                      sizes="42px"
                                      loading="eager"
                                    />
                                  </div>
                                ) : (
                                  <div className="search-suggestion-icon-wrap">
                                    <span className="search-suggestion-icon">
                                      <SearchSuggestionIcon kind={suggestion.kind} />
                                    </span>
                                  </div>
                                )}
                                <div className="search-suggestion-text">
                                  <span className="search-suggestion-title">{suggestion.name}</span>
                                  {suggestion.subtitle && (
                                    <span className="search-suggestion-sub">{suggestion.subtitle}</span>
                                  )}
                                  {suggestion.meta && (
                                    <span className="search-suggestion-meta">{suggestion.meta}</span>
                                  )}
                                </div>
                                <span className="search-suggestion-badge">{suggestion.badge}</span>
                              </div>
                            </motion.div>
                          )
                        })}
                      </>
                    )}

                    {/* No matches state */}
                    {showDropdown && visibleSuggestions.length === 0 && !isSearching && hasQuery && (
                      <div className="search-suggestion-empty">
                        <b>No matching place or attraction found</b>
                        Try another Ghana city, town, region or attraction name.
                      </div>
                    )}

                    {/* Stats footer */}
                    {showDropdown && visibleSuggestions.length > 0 && (
                      <div className="search-smart-footer">
                        <span>
                          {isPlaces
                            ? `${stats.places} destinations · ${stats.attractions} attractions · ${stats.regions} regions`
                            : `${stats.places} destinations · ${stats.attractions} attractions · ${stats.tours} tours · ${stats.regions} regions`}
                        </span>
                        <span>{isPlaces ? 'Ghana place guide' : 'Ghana search database'}</span>
                      </div>
                    )}
                  </>
                )}
                </motion.div>
              )}
            </AnimatePresence>
        </MotionConfig>
      </form>
    </div>
  )
}
