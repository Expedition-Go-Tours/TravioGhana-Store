import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import VerticalPageTransition from '../../components/VerticalPageTransition'
import MountOnView from '../../components/MountOnView'
import PlaceCard from '../../components/PlaceCard'
import PlaceHistorySection from '../../components/places/PlaceHistorySection'
import PlaceRail from '../../components/places/PlaceRail'
import RegionCard from '../../components/places/RegionCard'
import BrowseResultsHeader from '../../components/BrowseResultsHeader'
import ExploreSidebarModal, { type ExploreSidebarItem } from '../../components/ExploreSidebarModal'
import Footer from '../../components/Footer'
import NewsletterSection from '../../components/NewsletterSection'
import SEO, { SITE_URL, buildBreadcrumbSchema } from '../../components/SEO'
import {
  usePlacesDirectory,
  usePlacesHome,
  type PlaceRail as PlaceRailData,
} from '../../hooks/usePlaces'
import { useNearbyPlace } from '../../hooks/useNearbyPlace'
import { regionImage } from '../../lib/ghanaRegionImages'
import { getLenis } from '../../lib/LenisProvider'
import './PlacesPage.css'

/**
 * The 21 sections the Places index presents, in the order the page renders
 * them. `regions` is the tile rail; every other key is a rail the backend
 * ranks (see `placeSections` on the API). The order here is the fallback for
 * the sort menu before the home payload lands, and the label source for a
 * `?section=` deep link.
 */
const SECTION_TITLES: Record<string, string> = {
  regions: 'Explore Ghana by Region',
  nearby: 'Places Nearby',
  topAttractions: 'Top Attractions in Ghana',
  trending: 'Trending Places Right Now',
  beaches: 'Beaches & Coastal Escapes',
  heritage: 'History, Culture & Heritage',
  nature: 'Nature & Wildlife',
  waterfalls: 'Waterfalls, Lakes & Rivers',
  hiddenGems: 'Discover Hidden Gems',
  adventure: 'Adventure & Recreation',
  family: 'Family-Friendly Places',
  museums: 'Museums, Art & Galleries',
  markets: 'Markets & Shopping',
  parks: 'Parks, Gardens & Outdoor Spaces',
  nightlife: 'Nightlife & Entertainment',
  romantic: 'Romantic Places for Couples',
  free: 'Free Places to Explore',
  picturePerfect: 'Picture-Perfect Places',
  localFavourites: 'Local Favourites',
  travellersFavourites: "Travellers' Favourites",
  newlyAdded: 'Newly Added Places',
}

/** Sort keys in display order, minus the region tiles (not a place filter). */
const SECTION_SORT_KEYS = Object.keys(SECTION_TITLES).filter((key) => key !== 'regions')

/** Old links and typed URLs still reach the catalogue; resolve them once. */
const SECTION_ALIASES: Record<string, string> = {
  'hidden-gems': 'hiddenGems',
}

const RATING_OPTIONS = [
  { value: 0, label: 'Any rating' },
  { value: 4, label: '4.0+' },
  { value: 4.5, label: '4.5+' },
  { value: 4.8, label: '4.8+' },
] as const

type PageToken = number | 'ellipsis-start' | 'ellipsis-end'

function paginationTokens(current: number, total: number): PageToken[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const tokens: PageToken[] = [1]
  let start = Math.max(2, current - 1)
  let end = Math.min(total - 1, current + 1)
  if (current <= 3) end = Math.min(total - 1, 4)
  if (current >= total - 2) start = Math.max(2, total - 3)
  if (start > 2) tokens.push('ellipsis-start')
  for (let page = start; page <= end; page += 1) tokens.push(page)
  if (end < total - 1) tokens.push('ellipsis-end')
  tokens.push(total)
  return tokens
}

/** The canonical key for a `?section=` value, whatever case it was written. */
function resolveSectionKey(value: string) {
  const key = (value || '').trim()
  if (!key) return ''
  const aliased = SECTION_ALIASES[key] ?? key
  if (SECTION_TITLES[aliased]) return aliased
  const lower = aliased.toLowerCase()
  return SECTION_SORT_KEYS.find((candidate) => candidate.toLowerCase() === lower) ?? aliased
}

/**
 * One discovery rail: the section heading, the "View all" link that opens the
 * full ranked list for that section, and the cards. Extracted so the eager and
 * the lazily-mounted rails cannot drift apart.
 */
function PlaceRailGroup({ rail }: { rail: PlaceRailData }) {
  return (
    <PlaceRail title={rail.title} viewAllLink={`/places?section=${rail.key}`}>
      {rail.places.map((place, index) => (
        <PlaceCard
          key={place.slug || place.name}
          place={place}
          section={rail.title}
          position={index}
          priority={index < 3}
        />
      ))}
    </PlaceRail>
  )
}

/**
 * Card-shaped placeholder. Every block stands in for a row of the real card —
 * two title lines, the place row, the signature row and the ruled footer — at
 * that row's own height, so the card does not change size when it loads.
 */
function PlaceCardSkeleton() {
  return (
    <div className="places-skeleton-card" aria-hidden="true">
      <div className="places-skeleton-card__media" />
      <div className="places-skeleton-card__body">
        <span className="places-skeleton-line places-skeleton-line--title" />
        <span className="places-skeleton-line places-skeleton-line--title places-skeleton-line--title-2" />
        <span className="places-skeleton-line places-skeleton-line--place" />
        <span className="places-skeleton-line places-skeleton-line--signature" />
        <div className="places-skeleton-card__foot">
          <span className="places-skeleton-line places-skeleton-line--pill" />
          <span className="places-skeleton-line places-skeleton-line--pill" />
        </div>
      </div>
    </div>
  )
}

/** Results loading state: the same grid shape, so nothing jumps when data lands. */
function PlacesResultsSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="places-results__skeleton places-grid places-results__grid" aria-hidden="true" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <PlaceCardSkeleton key={index} />
      ))}
    </div>
  )
}

/**
 * One skeleton section, in the real rail's own geometry: the same heading row
 * (title, "View all", the two arrows) and the same container-driven card
 * ladder, so the row is already the right shape when the data lands.
 */
function PlacesRailSkeleton({ children }: { children: ReactNode }) {
  return (
    <div className="place-rail places-skeleton-rail">
      <div className="places-skeleton-head">
        <span className="places-skeleton-heading" />
        <div className="places-skeleton-head__actions">
          <span className="places-skeleton-line places-skeleton-line--viewall" />
          <span className="places-skeleton-arrow" />
          <span className="places-skeleton-arrow" />
        </div>
      </div>
      <div className="place-rail__track">{children}</div>
    </div>
  )
}

/**
 * Home loading state: the three sections the page paints first — the region
 * rail and the first two card rails — in the rails' own geometry and rhythm.
 */
function PlacesHomeSkeleton() {
  return (
    <div className="places-home__skeleton" aria-hidden="true" aria-busy="true">
      <PlacesRailSkeleton>
        {Array.from({ length: 5 }).map((_, index) => (
          <div className="places-skeleton-region" key={index} />
        ))}
      </PlacesRailSkeleton>
      {[0, 1].map((row) => (
        <PlacesRailSkeleton key={row}>
          {Array.from({ length: 5 }).map((_, index) => (
            <PlaceCardSkeleton key={index} />
          ))}
        </PlacesRailSkeleton>
      ))}
    </div>
  )
}

/** Results search with a 400ms debounce; Enter still commits immediately. */
function ResultsSearch({ value, onCommit }: { value: string; onCommit: (next: string) => void }) {
  const [draft, setDraft] = useState(value)
  const commitRef = useRef(onCommit)
  commitRef.current = onCommit
  const committed = useRef(value)

  useEffect(() => {
    committed.current = value
    setDraft(value)
  }, [value])

  useEffect(() => {
    if (draft === committed.current) return
    const timer = window.setTimeout(() => {
      committed.current = draft
      commitRef.current(draft.trim())
    }, 400)
    return () => window.clearTimeout(timer)
  }, [draft])

  const commitNow = (next: string) => {
    committed.current = next
    commitRef.current(next.trim())
  }

  return (
    <form
      className="places-results__search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        commitNow(draft)
      }}
    >
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Search a place or attraction"
        aria-label="Search places"
      />
      {draft && (
        <button
          type="button"
          className="places-results__search-clear"
          aria-label="Clear search"
          onClick={() => {
            setDraft('')
            commitNow('')
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
      <button type="submit" className="places-results__search-submit">Search</button>
    </form>
  )
}

/**
 * Filter groups shared by the desktop rail and the mobile drawer. Buttons with
 * aria-pressed keep every option visible and touch-friendly — no native
 * selects or hidden off-canvas controls.
 */
function PlacesFilterPanel({
  sections,
  region,
  category,
  minRating,
  onRegionChange,
  onCategoryChange,
  onRatingChange,
}: {
  sections: { regions: Array<{ name: string; count: number }>; moods: Array<{ key: string; label: string }> } | null
  region: string
  category: string
  minRating: number
  onRegionChange: (name: string) => void
  onCategoryChange: (key: string) => void
  onRatingChange: (value: number) => void
}) {
  return (
    <div className="places-filter-panel">
      <fieldset className="places-filter-group">
        <legend>Region</legend>
        <div className="places-filter-options">
          <button
            type="button"
            className={`places-filter-pill${!region ? ' active' : ''}`}
            aria-pressed={!region}
            onClick={() => onRegionChange('')}
          >
            All regions
          </button>
          {(sections?.regions ?? []).map((entry) => (
            <button
              key={entry.name}
              type="button"
              className={`places-filter-pill${region === entry.name ? ' active' : ''}`}
              aria-pressed={region === entry.name}
              onClick={() => onRegionChange(entry.name)}
            >
              {entry.name}
              <span className="places-filter-pill__count" aria-hidden="true">{entry.count}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="places-filter-group">
        <legend>Type</legend>
        <div className="places-filter-options">
          <button
            type="button"
            className={`places-filter-pill${!category ? ' active' : ''}`}
            aria-pressed={!category}
            onClick={() => onCategoryChange('')}
          >
            All types
          </button>
          {(sections?.moods ?? []).map((mood) => (
            <button
              key={mood.key}
              type="button"
              className={`places-filter-pill${category === mood.key ? ' active' : ''}`}
              aria-pressed={category === mood.key}
              onClick={() => onCategoryChange(mood.key)}
            >
              {mood.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="places-filter-group">
        <legend>Rating</legend>
        <div className="places-filter-options">
          {RATING_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`places-filter-pill${minRating === option.value ? ' active' : ''}`}
              aria-pressed={minRating === option.value}
              onClick={() => onRatingChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

function PlacesErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="places-error" role="alert">
      <h3>We couldn’t load places</h3>
      <p>Check your connection and try again — your filters are kept.</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

export default function PlacesPage() {
  const [params, setParams] = useSearchParams()
  const [regionsModalOpen, setRegionsModalOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const drawerCloseRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  // Where the "Nearby" sections measure from — the same logic the Restaurants
  // home runs for "Restaurants Near You": a city (Accra until the traveller
  // picks another) or their own position, chosen from the rail's controls.
  // The section is never empty and never asks.
  const nearby = useNearbyPlace()
  const q = (params.get('q') || '').trim()
  const region = params.get('region') || ''
  const category = params.get('category') || ''
  // Canonical, so the sort menu can show a label for any casing or old link.
  const section = resolveSectionKey(params.get('section') || '')
  const minRating = Number(params.get('minRating')) || 0
  const page = Math.max(1, Number(params.get('page')) || 1)
  const hasFilter = q.length > 0 || region.length > 0 || category.length > 0 || section.length > 0 || minRating > 0
  const isBrowseAll = params.get('view') === 'all'
  const isResults = hasFilter || isBrowseAll

  // Mobile filter drawer: lock the page, close on Escape and restore focus.
  useEffect(() => {
    if (!filtersOpen) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const root = document.documentElement
    const body = document.body
    const lenis = getLenis()
    const prevRootOverflow = root.style.overflow
    const prevBodyOverflow = body.style.overflow
    const prevPaddingRight = body.style.paddingRight
    const scrollbarWidth = window.innerWidth - root.clientWidth
    lenis?.stop()
    root.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const focusTimer = window.setTimeout(() => drawerCloseRef.current?.focus(), 0)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKey)
      lenis?.start()
      root.style.overflow = prevRootOverflow
      body.style.overflow = prevBodyOverflow
      body.style.paddingRight = prevPaddingRight
      previousFocusRef.current?.focus?.()
    }
  }, [filtersOpen])

  const { data: home, isLoading, isError, refetch: refetchHome } = usePlacesHome(nearby.position)
  const {
    data: directoryPage,
    isLoading: isDirectoryLoading,
    isFetching: isDirectoryFetching,
    isError: isDirectoryError,
    refetch: refetchDirectory,
  } = usePlacesDirectory({
    limit: 24,
    q,
    region,
    category,
    sort: section,
    minRating,
    page,
    position: nearby.position,
    enabled: isResults,
  })

  const sections = home ?? null
  const rails = sections?.rails ?? []
  // The nearby rail leads the page when there is one; the region tiles and the
  // remaining discovery rails follow it in their existing order.
  const nearbyRail = rails.find((rail) => rail.key === 'nearby')
  const discoveryRails = rails.filter((rail) => rail.key !== 'nearby')
  const regionExploreItems: ExploreSidebarItem[] = (sections?.regions ?? []).map((entry) => {
    const context = (entry.topPlaces?.length ? entry.topPlaces : entry.topPlace ? [entry.topPlace] : [])
      .slice(0, 2)
      .join(' · ')
    return {
      key: entry.name,
      label: entry.name,
      meta: `${entry.count} ${entry.count === 1 ? 'place' : 'places'}`,
      detail: context || undefined,
      image: regionImage(entry.name) || entry.image,
      href: `/places?region=${encodeURIComponent(entry.name)}`,
      searchText: context,
    }
  })
  const results = directoryPage?.rows ?? []
  const total = directoryPage?.total ?? 0
  const pages = directoryPage?.pages ?? 1

  const scrollToResultsTop = () => {
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    } catch {
      /* jsdom has no scroll implementation */
    }
    headingRef.current?.focus({ preventScroll: true })
  }

  const updateParam = (key: string, value: string | null, resetPage = true) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (resetPage) next.delete('page')
    setParams(next, { replace: true })
  }

  const goToPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > pages || nextPage === page) return
    const next = new URLSearchParams(params)
    if (nextPage > 1) next.set('page', String(nextPage))
    else next.delete('page')
    setParams(next, { replace: true })
    scrollToResultsTop()
  }

  const clearFilters = () => {
    const next = new URLSearchParams()
    next.set('view', 'all')
    setParams(next, { replace: true })
    setFiltersOpen(false)
    scrollToResultsTop()
  }

  const moodLabel = category
    ? sections?.moods.find((mood) => mood.key === category)?.label ?? null
    : null
  const sectionLabel = section
    ? sections?.rails.find((rail) => rail.key === section)?.title
      ?? SECTION_TITLES[section]
      ?? null
    : null

  // Collections mirror the rails the page actually renders, so the chip row
  // can never offer a curated list the API does not serve. Sharing one
  // scrollable row keeps the editorial collections separate from filters.
  const collectionOptions: Array<{ key: string; title: string }> = [
    { key: '', title: 'All places' },
    ...(rails.length
      ? rails.map((rail) => ({ key: rail.key, title: rail.title }))
      : SECTION_SORT_KEYS.map((key) => ({ key, title: SECTION_TITLES[key] }))),
  ]
  if (!collectionOptions.some((option) => option.key === 'nearby')) {
    collectionOptions.splice(2, 0, { key: 'nearby', title: SECTION_TITLES.nearby })
  }
  if (section && !collectionOptions.some((option) => option.key === section)) {
    collectionOptions.push({ key: section, title: sectionLabel ?? section })
  }

  const activeChips: Array<{ key: string; label: string; remove: () => void }> = []
  if (q) {
    activeChips.push({ key: 'q', label: `Search: “${q}”`, remove: () => updateParam('q', null) })
  }
  if (region) {
    activeChips.push({ key: 'region', label: region, remove: () => updateParam('region', null) })
  }
  if (category) {
    activeChips.push({
      key: 'category',
      label: moodLabel ?? category,
      remove: () => updateParam('category', null),
    })
  }
  if (minRating > 0) {
    activeChips.push({
      key: 'minRating',
      label: `${minRating}+ rating`,
      remove: () => updateParam('minRating', null),
    })
  }
  if (section) {
    activeChips.push({
      key: 'section',
      label: sectionLabel ?? section,
      remove: () => updateParam('section', null),
    })
  }

  const pageSize = 24
  const rangeStart = results.length > 0 ? (page - 1) * pageSize + 1 : 0
  const rangeEnd = results.length > 0 ? rangeStart + results.length - 1 : 0

  const filterDrawer = typeof document !== 'undefined'
    ? createPortal(
        <AnimatePresence>
          {filtersOpen && (
            <>
              <motion.div
                className="places-drawer-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                onClick={() => setFiltersOpen(false)}
              />
              <motion.aside
                id="places-mobile-filters"
                role="dialog"
                aria-modal="true"
                aria-labelledby="places-mobile-filters-title"
                className="places-filter-drawer"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="places-filter-drawer__head">
                  <h2 id="places-mobile-filters-title">Filters</h2>
                  <button
                    ref={drawerCloseRef}
                    type="button"
                    className="places-filter-drawer__close"
                    aria-label="Close filters"
                    onClick={() => setFiltersOpen(false)}
                  >
                    <X size={20} aria-hidden="true" />
                  </button>
                </div>
                <div className="places-filter-drawer__body" data-lenis-prevent>
                  <PlacesFilterPanel
                    sections={sections}
                    region={region}
                    category={category}
                    minRating={minRating}
                    onRegionChange={(name) => updateParam('region', name)}
                    onCategoryChange={(key) => updateParam('category', key)}
                    onRatingChange={(value) => updateParam('minRating', value > 0 ? String(value) : null)}
                  />
                </div>
                <div className="places-filter-drawer__foot">
                  {hasFilter && (
                    <button
                      type="button"
                      className="places-filter-drawer__clear"
                      onClick={clearFilters}
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    className="places-filter-drawer__apply"
                    onClick={() => setFiltersOpen(false)}
                  >
                    {isDirectoryFetching
                      ? 'Show results'
                      : `Show ${total} ${total === 1 ? 'place' : 'places'}`}
                  </button>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>,
        document.body,
      )
    : null

  return (
    <>
      <SEO
        title="Places to Visit in Ghana | Attractions, Towns & Hidden Gems"
        description="Explore Ghana's places and attractions: cities, heritage sites, national parks and beaches — then book the tours that take you there."
        keywords="places to visit in Ghana, Ghana attractions, Ghana landmarks, things to see in Ghana, Accra attractions, Cape Coast Castle, Kakum National Park, Mole National Park"
        jsonLd={(() => {
          const list = (sections?.rails.find((r) => r.key === 'topAttractions')?.places ?? []).slice(0, 10)
          return [
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_URL}/` },
              { name: 'Places', url: `${SITE_URL}/places` },
            ]),
            {
              '@context': 'https://schema.org',
              '@type': 'TouristDestination',
              name: 'Ghana',
              description: "Ghana's cities, towns, national parks, castles and coastlines, with the tours that visit them.",
              url: `${SITE_URL}/places`,
              includesAttraction: list.map((place) => ({
                '@type': 'TouristAttraction',
                name: place.name,
                url: `${SITE_URL}/places/${place.slug}`,
              })),
            },
            {
              '@context': 'https://schema.org',
              '@type': 'ItemList',
              name: 'Places to visit in Ghana',
              itemListElement: list.map((place, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: place.name,
                url: `${SITE_URL}/places/${place.slug}`,
              })),
            },
          ]
        })()}
      />
      <VerticalPageTransition className="vertical-page-content places-page">
        <div className={`places-page__inner${isResults ? ' places-page__inner--results' : ''}`}>
          {isLoading && !isResults ? (
            <PlacesHomeSkeleton />
          ) : !isResults && isError ? (
            <PlacesErrorState onRetry={() => void refetchHome()} />
          ) : isResults ? (
            <>
            <BrowseResultsHeader vertical="places" />
            <section className="places-results" aria-labelledby="places-results-title">
              <div className="places-results__head">
                <div className="places-results__heading">
                  <h1 id="places-results-title" ref={headingRef} tabIndex={-1}>
                    {q
                      ? `Places matching “${q}”`
                      : moodLabel
                        ? `${moodLabel} places`
                        : sectionLabel
                          ? sectionLabel
                          : region
                            ? `Places in ${region}`
                            : 'Places in Ghana'}
                  </h1>
                  <p className="places-results__summary" aria-live="polite">
                    {isDirectoryFetching
                      ? 'Searching…'
                      : results.length > 0
                        ? `Showing ${rangeStart}–${rangeEnd} of ${total} ${total === 1 ? 'place' : 'places'}`
                        : 'No places found'}
                  </p>
                </div>
                <ResultsSearch
                  value={q}
                  onCommit={(next) => {
                    if (next !== q) updateParam('q', next)
                  }}
                />
              </div>

              <div className="places-results__layout">
                <aside className="places-filter-rail" aria-label="Place filters" data-lenis-prevent>
                  <div className="places-filter-rail__head">
                    <h2>Filters</h2>
                    {hasFilter && (
                      <button type="button" className="places-filter-rail__clear" onClick={clearFilters}>
                        Clear all
                      </button>
                    )}
                  </div>
                  <PlacesFilterPanel
                    sections={sections}
                    region={region}
                    category={category}
                    minRating={minRating}
                    onRegionChange={(name) => updateParam('region', name)}
                    onCategoryChange={(key) => updateParam('category', key)}
                    onRatingChange={(value) => updateParam('minRating', value > 0 ? String(value) : null)}
                  />
                </aside>

                <div className="places-results__main">
                  <div className="places-toolbar">
                    <div className="places-collections" role="group" aria-label="Collections">
                      {collectionOptions.map((option) => (
                        <button
                          key={option.key || 'all'}
                          type="button"
                          className={`places-collection-chip${section === option.key ? ' active' : ''}`}
                          aria-pressed={section === option.key}
                          onClick={() => updateParam('section', option.key || null)}
                        >
                          {option.title}
                        </button>
                      ))}
                    </div>
                    <div className="places-toolbar__actions">
                      <button
                        type="button"
                        className="places-filters-toggle"
                        aria-expanded={filtersOpen}
                        aria-controls="places-mobile-filters"
                        onClick={() => setFiltersOpen(true)}
                      >
                        <SlidersHorizontal size={16} aria-hidden="true" />
                        Filters
                        {activeChips.length > 0 && (
                          <span className="places-filters-toggle__count">{activeChips.length}</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {activeChips.length > 0 && (
                    <div className="places-active-filters" aria-label="Active filters">
                      {activeChips.map((chip) => (
                        <button
                          key={chip.key}
                          type="button"
                          onClick={chip.remove}
                          aria-label={`Remove ${chip.label} filter`}
                        >
                          {chip.label}
                          <X size={13} aria-hidden="true" />
                        </button>
                      ))}
                      <button
                        type="button"
                        className="places-active-filters__clear"
                        onClick={clearFilters}
                      >
                        Clear filters
                      </button>
                    </div>
                  )}

                  {isDirectoryLoading && results.length === 0 ? (
                    <PlacesResultsSkeleton />
                  ) : isDirectoryError && results.length === 0 ? (
                    <PlacesErrorState onRetry={() => void refetchDirectory()} />
                  ) : results.length > 0 ? (
                    <>
                      <div
                        className={`places-grid places-results__grid${isDirectoryFetching ? ' places-grid--stale' : ''}`}
                        aria-busy={isDirectoryFetching}
                      >
                        {results.map((place, index) => (
                          <PlaceCard
                            key={`${place.slug}-${index}`}
                            place={place}
                            variant="results"
                            priority={index < 4}
                            section="places-results"
                            position={index}
                          />
                        ))}
                      </div>
                      {pages > 1 && (
                        <nav className="places-pagination" aria-label="Places pages">
                          <button
                            type="button"
                            className="places-pagination__arrow"
                            disabled={page <= 1}
                            onClick={() => goToPage(page - 1)}
                          >
                            <ChevronLeft size={15} aria-hidden="true" />
                            Previous
                          </button>
                          <div className="places-pagination__pages">
                            {paginationTokens(page, pages).map((token, index) =>
                              typeof token === 'number' ? (
                                <button
                                  key={token}
                                  type="button"
                                  className={`places-pagination__page${token === page ? ' active' : ''}`}
                                  aria-current={token === page ? 'page' : undefined}
                                  aria-label={`Page ${token}`}
                                  onClick={() => goToPage(token)}
                                >
                                  {token}
                                </button>
                              ) : (
                                <span key={`${token}-${index}`} className="places-pagination__ellipsis" aria-hidden="true">
                                  …
                                </span>
                              ),
                            )}
                          </div>
                          <button
                            type="button"
                            className="places-pagination__arrow"
                            disabled={page >= pages}
                            onClick={() => goToPage(page + 1)}
                          >
                            Next
                            <ChevronRight size={15} aria-hidden="true" />
                          </button>
                          <span className="places-pagination__status">
                            Page {page} of {pages}
                          </span>
                        </nav>
                      )}
                    </>
                  ) : !isDirectoryLoading ? (
                    <div className="places-empty">
                      <Search size={22} aria-hidden="true" />
                      <h3>No places match that search yet</h3>
                      <p>Try a city, region or attraction name — or reset the filters to browse every place.</p>
                      <button type="button" onClick={clearFilters}>Show all places</button>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>
            {filterDrawer}
            </>
          ) : sections ? (
            <>
              {/* Continue Exploring: a returning visitor resumes where they
                  left off. It renders nothing on a first visit, in which case
                  the region tiles lead the page. */}
              <PlaceHistorySection />

              {/* Places Nearby leads when available: it measures from the
                  position the network address resolves to, so it carries no
                  picker of its own. */}
              {nearbyRail && <PlaceRailGroup rail={nearbyRail} />}

              {/* Explore Ghana by Region — the primary browse affordance. */}
              <PlaceRail
                title={SECTION_TITLES.regions}
                onViewAllClick={() => setRegionsModalOpen(true)}
              >
                {sections.regions.map((entry) => (
                  <RegionCard region={entry} key={entry.name} />
                ))}
              </PlaceRail>

              {/* The remaining discovery rails, in the requested order. The
                  first two paint with the page — three sections of real content
                  above the fold — and the rest mount as they approach the
                  viewport, so a 231-place catalogue does not build nineteen
                  carousels before anyone has scrolled. */}
              {discoveryRails.map((rail, railIndex) =>
                railIndex < 2 ? (
                  <PlaceRailGroup key={rail.key} rail={rail} />
                ) : (
                  <MountOnView key={rail.key}>
                    <PlaceRailGroup rail={rail} />
                  </MountOnView>
                ),
              )}

            </>
          ) : (
            <div className="places-empty">
              <Sparkles size={22} aria-hidden="true" />
              <h3>The place guide is being prepared</h3>
              <p>Check back shortly — curated places are on their way.</p>
              <Link to="/tours">Browse tours instead</Link>
            </div>
          )}
        </div>
        <ExploreSidebarModal
          isOpen={regionsModalOpen}
          onClose={() => setRegionsModalOpen(false)}
          title={SECTION_TITLES.regions}
          subtitle="Browse every region and discover places across Ghana."
          searchPlaceholder="Search regions or places..."
          allLabel="All regions"
          resultSingular="region"
          resultPlural="regions"
          emptyText="No regions match your search."
          items={regionExploreItems}
          fallbackImage={(label) => regionImage(label)}
        />
        <NewsletterSection />
        <Footer />
      </VerticalPageTransition>
    </>
  )
}
