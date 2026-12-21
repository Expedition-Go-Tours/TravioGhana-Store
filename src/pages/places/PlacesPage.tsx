import { useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Sparkles } from 'lucide-react'
import VerticalPageTransition from '../../components/VerticalPageTransition'
import MountOnView from '../../components/MountOnView'
import PlaceCard from '../../components/PlaceCard'
import PlaceHistorySection from '../../components/places/PlaceHistorySection'
import PlaceRail from '../../components/places/PlaceRail'
import RegionCard from '../../components/places/RegionCard'
import BrowseResultsHeader from '../../components/BrowseResultsHeader'
import {
  CatalogueDrawer,
  CatalogueEmpty,
  CatalogueError,
  CataloguePagination,
  CatalogueSearch,
  FilterGroup,
  FilterPill,
  FiltersToggle,
  type ActiveChip,
} from '../../components/catalogue/CatalogueKit'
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
import { straightLineKm } from '../../lib/drivingEta'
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
        <div className="places-skeleton-card__result-badges">
          <span className="places-skeleton-line places-skeleton-line--badge" />
          <span className="places-skeleton-line places-skeleton-line--badge" />
          <span className="places-skeleton-line places-skeleton-line--badge" />
        </div>
        <span className="places-skeleton-line places-skeleton-line--result-score" />
      </div>
    </div>
  )
}

/** Results loading state: the same grid shape, so nothing jumps when data lands. */
function PlacesResultsSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="cat-skeleton-grid cat-grid" aria-hidden="true" aria-busy="true">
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
/**
 * Filter groups shared by the desktop rail and the mobile drawer. Buttons with
 * aria-pressed keep every option visible and touch-friendly — no native
 * selects or hidden off-canvas controls.
 */
export default function PlacesPage() {
  const [params, setParams] = useSearchParams()
  const [regionsModalOpen, setRegionsModalOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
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
  const near = (params.get('near') || '').trim()
  const nearLat = params.get('lat') != null && params.get('lat') !== '' ? Number(params.get('lat')) : null
  const nearLng = params.get('lng') != null && params.get('lng') !== '' ? Number(params.get('lng')) : null
  const nearCoords =
    nearLat != null && nearLng != null && Number.isFinite(nearLat) && Number.isFinite(nearLng)
      ? { lat: nearLat, lng: nearLng }
      : null
  const nearRadiusKm = Math.min(
    Math.max(Number(params.get('radiusKm')) || 50, 1),
    100,
  )
  const hasNear = Boolean(near && nearCoords)
  const hasFilter =
    q.length > 0 || region.length > 0 || category.length > 0 || section.length > 0 || minRating > 0 || hasNear
  const isBrowseAll = params.get('view') === 'all'
  const isResults = hasFilter || isBrowseAll
  const pageSize = 24

  const { data: home, isLoading, isError, refetch: refetchHome } = usePlacesHome(nearby.position)
  const {
    data: directoryPage,
    isLoading: isDirectoryLoading,
    isFetching: isDirectoryFetching,
    isError: isDirectoryError,
    refetch: refetchDirectory,
  } = usePlacesDirectory({
    limit: hasNear ? 100 : pageSize,
    q,
    region,
    category,
    sort: hasNear ? section || 'nearby' : section,
    minRating,
    page: hasNear ? 1 : page,
    position: hasNear ? nearCoords : nearby.position,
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
  const directoryRows = directoryPage?.rows ?? []
  let results = directoryRows
  let total = directoryPage?.total ?? 0
  let pages = directoryPage?.pages ?? 1
  if (hasNear && nearCoords) {
    const ranked = directoryRows
      .map((row, index) => ({
        row,
        index,
        distanceKm:
          row.lat != null && row.lng != null
            ? straightLineKm(nearCoords, { lat: row.lat, lng: row.lng })
            : null,
      }))
      .filter((entry) => entry.distanceKm != null && entry.distanceKm <= nearRadiusKm)
    if (!section) {
      ranked.sort((a, b) => (a.distanceKm! - b.distanceKm!) || a.index - b.index)
    }
    total = ranked.length
    pages = Math.max(1, Math.ceil(total / pageSize))
    const safePage = Math.min(page, pages)
    results = ranked.slice((safePage - 1) * pageSize, safePage * pageSize).map((entry) => entry.row)
  }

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

  const activeChips: ActiveChip[] = []
  if (q) {
    activeChips.push({ key: 'q', label: `Search: “${q}”`, remove: () => updateParam('q', null) })
  }
  if (hasNear) {
    activeChips.push({
      key: 'near',
      label: `Near ${near}`,
      remove: () => {
        const next = new URLSearchParams(params)
        next.delete('near')
        next.delete('lat')
        next.delete('lng')
        next.delete('radiusKm')
        next.delete('page')
        setParams(next, { replace: true })
      },
    })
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

  // One filter panel, rendered in the desktop rail and the mobile drawer.
  const filterPanel = (
    <div className="cat-panel">
      <FilterGroup legend="Collections">
        {collectionOptions.map((option) => (
          <FilterPill
            key={option.key || 'all'}
            active={section === option.key}
            onClick={() => updateParam('section', option.key || null)}
          >
            {option.title}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend="Region">
        <FilterPill active={!region} onClick={() => updateParam('region', null)}>
          All regions
        </FilterPill>
        {(sections?.regions ?? []).map((entry) => (
          <FilterPill
            key={entry.name}
            active={region === entry.name}
            count={entry.count}
            onClick={() => updateParam('region', entry.name)}
          >
            {entry.name}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend="Type">
        <FilterPill active={!category} onClick={() => updateParam('category', null)}>
          All types
        </FilterPill>
        {(sections?.moods ?? []).map((mood) => (
          <FilterPill
            key={mood.key}
            active={category === mood.key}
            onClick={() => updateParam('category', mood.key)}
          >
            {mood.label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend="Rating">
        {RATING_OPTIONS.map((option) => (
          <FilterPill
            key={option.value}
            active={minRating === option.value}
            onClick={() => updateParam('minRating', option.value > 0 ? String(option.value) : null)}
          >
            {option.label}
          </FilterPill>
        ))}
      </FilterGroup>
    </div>
  )

  const rangeStart = results.length > 0 ? (page - 1) * pageSize + 1 : 0
  const rangeEnd = results.length > 0 ? rangeStart + results.length - 1 : 0

  return (
    <>
      <SEO
        title={hasNear ? `Places near ${near} | Travio Ghana` : 'Places to Visit in Ghana | Attractions, Towns & Hidden Gems'}
        robots={
          region && isResults && !isDirectoryLoading && !isDirectoryError && total === 0
            ? 'noindex, follow'
            : undefined
        }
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
            <CatalogueError
              title="We couldn’t load places"
              body="Check your connection and try again — your filters are kept."
              onRetry={() => void refetchHome()}
            />
          ) : isResults ? (
            <>
            <BrowseResultsHeader vertical="places" />
            <section className="cat-results" aria-labelledby="places-results-title">
              <div className="cat-head">
                <div className="cat-head__heading">
                  <h1 id="places-results-title" ref={headingRef} tabIndex={-1}>
                    {q
                      ? `Places matching “${q}”`
                      : hasNear
                        ? `Places near ${near}`
                        : moodLabel
                          ? `${moodLabel} places`
                          : sectionLabel
                            ? sectionLabel
                            : region
                              ? `Places in ${region}`
                              : 'Places in Ghana'}
                  </h1>
                  <p className="cat-summary" aria-live="polite">
                    {isDirectoryFetching
                      ? 'Searching…'
                      : results.length > 0
                        ? `Showing ${rangeStart}–${rangeEnd} of ${total} ${total === 1 ? 'place' : 'places'}`
                        : 'No places found'}
                  </p>
                </div>
                <CatalogueSearch
                  value={q}
                  onCommit={(next) => {
                    if (next !== q) updateParam('q', next)
                  }}
                  placeholder="Search a place or attraction"
                  label="Search places"
                />
                <FiltersToggle
                  onClick={() => setFiltersOpen(true)}
                  count={activeChips.length}
                />
              </div>

              <div className="cat-layout">
                <aside className="cat-rail" aria-label="Place filters" data-lenis-prevent>
                  <div className="cat-rail__head">
                    <h2>Filters</h2>
                    {hasFilter && (
                      <button type="button" className="cat-rail__clear" onClick={clearFilters}>
                        Clear all
                      </button>
                    )}
                  </div>
                  {filterPanel}
                </aside>

                <div className="cat-main">
                  {isDirectoryLoading && results.length === 0 ? (
                    <PlacesResultsSkeleton />
                  ) : isDirectoryError && results.length === 0 ? (
                    <CatalogueError
                      title="We couldn’t load places"
                      body="Check your connection and try again — your filters are kept."
                      onRetry={() => void refetchDirectory()}
                    />
                  ) : results.length > 0 ? (
                    <>
                      <div
                        className={`cat-grid${isDirectoryFetching ? ' cat-grid--stale' : ''}`}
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
                      <CataloguePagination
                        page={page}
                        pages={pages}
                        onPage={goToPage}
                        label="Places pages"
                      />
                    </>
                  ) : !isDirectoryLoading ? (
                    <CatalogueEmpty
                      icon={<Search size={22} aria-hidden="true" />}
                      title="No places match that search yet"
                      body="Try a city, region or attraction name — or reset the filters to browse every place."
                      action={
                        <button type="button" onClick={clearFilters}>
                          Show all places
                        </button>
                      }
                    />
                  ) : null}
                </div>
              </div>
            </section>
            <CatalogueDrawer
              open={filtersOpen}
              onClose={() => setFiltersOpen(false)}
              title="Filters"
              footer={
                <>
                  {hasFilter && (
                    <button type="button" className="cat-drawer__clear" onClick={clearFilters}>
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    className="cat-drawer__apply"
                    onClick={() => setFiltersOpen(false)}
                  >
                    {isDirectoryFetching
                      ? 'Show results'
                      : `Show ${total} ${total === 1 ? 'place' : 'places'}`}
                  </button>
                </>
              }
            >
              {filterPanel}
            </CatalogueDrawer>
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
            <CatalogueEmpty
              icon={<Sparkles size={22} aria-hidden="true" />}
              title="The place guide is being prepared"
              body="Check back shortly — curated places are on their way."
              action={<Link to="/tours">Browse tours instead</Link>}
            />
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
