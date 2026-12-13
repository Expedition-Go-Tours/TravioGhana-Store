import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Sparkles } from 'lucide-react'
import { trackPlaceFilter } from '../../lib/analytics'
import VerticalPageTransition from '../../components/VerticalPageTransition'
import MountOnView from '../../components/MountOnView'
import PlaceCard from '../../components/PlaceCard'
import OptimizedImage from '../../components/shared/OptimizedImage'
import PlaceHistorySection from '../../components/places/PlaceHistorySection'
import PlaceRail from '../../components/places/PlaceRail'
import PlacesNearbyPrompt from '../../components/places/PlacesNearbyPrompt'
import Footer from '../../components/Footer'
import SEO, { SITE_URL, buildBreadcrumbSchema } from '../../components/SEO'
import {
  usePlacesDirectory,
  usePlacesHome,
  type PlaceRail as PlaceRailData,
  type PlaceRegionSummary,
} from '../../hooks/usePlaces'
import { usePlacePosition } from '../../hooks/usePlacePosition'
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

/** The canonical key for a `?section=` value, whatever case it was written. */
function resolveSectionKey(value: string) {
  const key = (value || '').trim()
  if (!key) return ''
  const aliased = SECTION_ALIASES[key] ?? key
  if (SECTION_TITLES[aliased]) return aliased
  const lower = aliased.toLowerCase()
  return SECTION_SORT_KEYS.find((candidate) => candidate.toLowerCase() === lower) ?? aliased
}

function RegionTile({ region }: { region: PlaceRegionSummary }) {
  const places = `${region.count} ${region.count === 1 ? 'place' : 'places'}`
  const context = (region.topPlaces?.length ? region.topPlaces : region.topPlace ? [region.topPlace] : [])
    .slice(0, 2)
    .join(' · ')

  return (
    <Link
      to={`/places?region=${encodeURIComponent(region.name)}`}
      className="places-region-card"
      aria-label={`Explore the ${region.name} Region — ${places}`}
      onClick={() => trackPlaceFilter({ region: region.name })}
    >
      <div className="places-region-card__media">
        {region.image ? (
          <OptimizedImage
            src={region.image}
            alt=""
            width={300}
            height={380}
            fit="crop"
            gravity="auto"
            sizes="(max-width: 640px) 80vw, 295px"
            loading="lazy"
          />
        ) : (
          <span className="places-region-card__fallback" aria-hidden="true" />
        )}
      </div>
      <span className="places-region-card__gradient" aria-hidden="true" />
      <span className="places-region-card__count">{places}</span>
      <div className="places-region-card__footer">
        <div className="places-region-card__copy">
          <h3 className="places-region-card__title">{region.name}</h3>
          {context && <p className="places-region-card__context">{context}</p>}
        </div>
      </div>
    </Link>
  )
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

/** Card-shaped placeholder that matches PlaceCard's geometry on both widths. */
function PlaceCardSkeleton() {
  return (
    <div className="places-skeleton-card" aria-hidden="true">
      <div className="places-skeleton-card__media" />
      <div className="places-skeleton-card__body">
        <span className="places-skeleton-line places-skeleton-line--xs" />
        <span className="places-skeleton-line places-skeleton-line--lg" />
        <span className="places-skeleton-line places-skeleton-line--md" />
        <span className="places-skeleton-line places-skeleton-line--pill" />
      </div>
    </div>
  )
}

/** Results loading state: the same grid shape, so nothing jumps when data lands. */
function PlacesResultsSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="places-results__skeleton places-grid" aria-hidden="true" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <PlaceCardSkeleton key={index} />
      ))}
    </div>
  )
}

/** Home loading state: region strip then two rail rows, mirroring the real page. */
function PlacesHomeSkeleton() {
  return (
    <div className="places-home__skeleton" aria-hidden="true" aria-busy="true">
      <div className="places-skeleton-rail">
        <span className="places-skeleton-heading" />
        <div className="places-skeleton-regions">
          {Array.from({ length: 5 }).map((_, index) => (
            <div className="places-skeleton-region" key={index} />
          ))}
        </div>
      </div>
      {[0, 1].map((row) => (
        <div className="places-skeleton-rail" key={row}>
          <span className="places-skeleton-heading" />
          <div className="places-skeleton-cards">
            {Array.from({ length: 5 }).map((_, index) => (
              <PlaceCardSkeleton key={index} />
            ))}
          </div>
        </div>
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

  return (
    <form
      className="places-results__search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        committed.current = draft
        commitRef.current(draft.trim())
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
      <button type="submit">Search</button>
    </form>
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
  // Location is the only thing that makes "Places Nearby" true: the shared
  // device fix when there is one, otherwise the network's city-level guess.
  // With neither, the API omits the rail and this page asks for the one thing
  // the section needs instead of showing an unrelated list under that heading.
  const position = usePlacePosition()
  const hasFix = position != null
  const q = (params.get('q') || '').trim()
  const region = params.get('region') || ''
  const category = params.get('category') || ''
  // Canonical, so the sort menu can show a label for any casing or old link.
  const section = resolveSectionKey(params.get('section') || '')
  const minRating = Number(params.get('minRating')) || 0
  const page = Math.max(1, Number(params.get('page')) || 1)
  const hasFilter = q.length > 0 || region.length > 0 || category.length > 0 || section.length > 0 || minRating > 0
  // A "Nearby" results list without a fix is the national list wearing the
  // wrong label; the prompt stands in for it instead.
  const nearbyBlocked = section === 'nearby' && !hasFix

  const { data: home, isLoading, isError, refetch: refetchHome } = usePlacesHome()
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
    enabled: hasFilter && !nearbyBlocked,
  })

  const sections = home ?? null
  // The API returns a Nearby rail either way (a national fallback without a
  // fix); drop it here so the slot can ask for location instead.
  const rails = (sections?.rails ?? []).filter((rail) => hasFix || rail.key !== 'nearby')
  const results = directoryPage?.rows ?? []
  const total = directoryPage?.total ?? 0
  const pages = directoryPage?.pages ?? 1

  const updateParam = (key: string, value: string, resetPage = true) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (resetPage) next.delete('page')
    setParams(next, { replace: true })
  }

  const clearFilters = () => {
    const next = new URLSearchParams(params)
    for (const key of ['q', 'region', 'category', 'section', 'minRating', 'page']) next.delete(key)
    setParams(next, { replace: true })
  }

  const moodLabel = category
    ? sections?.moods.find((mood) => mood.key === category)?.label ?? null
    : null
  const sectionLabel = section
    ? sections?.rails.find((rail) => rail.key === section)?.title
      ?? SECTION_TITLES[section]
      ?? null
    : null

  // The sort menu mirrors the rails the page actually renders, so it can never
  // offer a section the API does not serve. Nearby is always listed — choosing
  // it is one route to the location prompt. While the home payload is still in
  // flight (or failed) the static section list stands in.
  const sortOptions: Array<{ key: string; title: string }> = rails.length
    ? rails.map((rail) => ({ key: rail.key, title: rail.title }))
    : SECTION_SORT_KEYS.map((key) => ({ key, title: SECTION_TITLES[key] }))
  if (!sortOptions.some((option) => option.key === 'nearby')) {
    sortOptions.splice(1, 0, { key: 'nearby', title: SECTION_TITLES.nearby })
  }
  if (section && !sortOptions.some((option) => option.key === section)) {
    sortOptions.push({ key: section, title: sectionLabel ?? section })
  }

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
        <div className={`places-page__inner${hasFilter ? ' places-page__inner--results' : ''}`}>
          {isLoading && !hasFilter ? (
            <PlacesHomeSkeleton />
          ) : !hasFilter && isError ? (
            <PlacesErrorState onRetry={() => void refetchHome()} />
          ) : hasFilter ? (
            <section className="places-results" aria-live="polite">
              <div className="places-results__head">
                <div>
                  <h2>
                    {q
                      ? `Places matching “${q}”`
                      : moodLabel
                        ? `${moodLabel} places`
                        : sectionLabel
                          ? sectionLabel
                          : `Places in ${region}`}
                  </h2>
                  <p>
                    {nearbyBlocked
                      ? 'Turn on location to sort by distance'
                      : isDirectoryFetching
                        ? 'Searching…'
                        : `${total} ${total === 1 ? 'place' : 'places'} found${
                            section === 'nearby' && position?.accuracy === 'approximate'
                              ? ' · ordered from an approximate position'
                              : ''
                          }`}
                  </p>
                </div>
                <button type="button" className="places-results__clear" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>

              <ResultsSearch
                value={q}
                onCommit={(next) => {
                  if (next !== q) updateParam('q', next)
                }}
              />

              <div className="places-filters">
                <label className="places-filter">
                  <span>Region</span>
                  <select value={region} onChange={(e) => updateParam('region', e.target.value)}>
                    <option value="">All regions</option>
                    {(sections?.regions ?? []).map((entry) => (
                      <option key={entry.name} value={entry.name}>{entry.name}</option>
                    ))}
                  </select>
                </label>
                <label className="places-filter">
                  <span>Type</span>
                  <select value={category} onChange={(e) => updateParam('category', e.target.value)}>
                    <option value="">All types</option>
                    {(sections?.moods ?? []).map((mood) => (
                      <option key={mood.key} value={mood.key}>{mood.label}</option>
                    ))}
                  </select>
                </label>
                <label className="places-filter">
                  <span>Sort</span>
                  <select value={section} onChange={(e) => updateParam('section', e.target.value)}>
                    <option value="">Recommended</option>
                    {sortOptions.map((option) => (
                      <option key={option.key} value={option.key}>{option.title}</option>
                    ))}
                  </select>
                </label>
                <label className="places-filter">
                  <span>Rating</span>
                  <select
                    value={String(minRating)}
                    onChange={(e) => updateParam('minRating', e.target.value)}
                  >
                    <option value="0">Any</option>
                    <option value="4">4.0+</option>
                    <option value="4.5">4.5+</option>
                    <option value="4.8">4.8+</option>
                  </select>
                </label>
              </div>

              {nearbyBlocked ? (
                <PlacesNearbyPrompt />
              ) : isDirectoryLoading && results.length === 0 ? (
                <PlacesResultsSkeleton />
              ) : isDirectoryError && results.length === 0 ? (
                <PlacesErrorState onRetry={() => void refetchDirectory()} />
              ) : results.length > 0 ? (
                <>
                  <div
                    className={`places-grid${isDirectoryFetching ? ' places-grid--stale' : ''}`}
                    aria-busy={isDirectoryFetching}
                  >
                    {results.map((place, index) => (
                      <PlaceCard
                        key={`${place.slug}-${index}`}
                        place={place}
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
                        disabled={page <= 1}
                        onClick={() => updateParam('page', String(page - 1), false)}
                      >
                        Previous
                      </button>
                      <span>Page {page} of {pages}</span>
                      <button
                        type="button"
                        disabled={page >= pages}
                        onClick={() => updateParam('page', String(page + 1), false)}
                      >
                        Next
                      </button>
                    </nav>
                  )}
                </>
              ) : !isDirectoryLoading ? (
                <div className="places-empty">
                  <Search size={22} aria-hidden="true" />
                  <h3>No places match that search yet</h3>
                  <p>Try a city, region or attraction name — or browse every place below.</p>
                  <button type="button" onClick={clearFilters}>Show all places</button>
                </div>
              ) : null}
            </section>
          ) : sections ? (
            <>
              {/* Continue Exploring: a returning visitor resumes where they
                  left off. It renders nothing on a first visit, in which case
                  the region tiles lead the page. */}
              <PlaceHistorySection />

              {/* Explore Ghana by Region — the primary browse affordance. */}
              <PlaceRail title={SECTION_TITLES.regions}>
                {sections.regions.map((entry) => (
                  <RegionTile region={entry} key={entry.name} />
                ))}
              </PlaceRail>

              {/* Places Nearby — the rail whenever there is a position to rank
                  by. With none, the slot asks for one, because a national
                  best-of list under a "Nearby" heading is simply wrong. A
                  network-level guess does fill the rail, but its distances are
                  only city-accurate, so it carries its own note and the offer
                  to sharpen them. */}
              {!hasFix ? (
                <PlacesNearbyPrompt title={SECTION_TITLES.nearby} />
              ) : position?.accuracy === 'approximate' ? (
                <PlacesNearbyPrompt approximate={position.city ?? 'you'} />
              ) : null}

              {/* The discovery rails, in the requested order. The first two
                  paint with the page — three sections of real content above
                  the fold — and the rest mount as they approach the viewport,
                  so a 231-place catalogue does not build nineteen carousels
                  before anyone has scrolled. */}
              {rails.map((rail, railIndex) => (
                railIndex < 2 ? (
                  <PlaceRailGroup key={rail.key} rail={rail} />
                ) : (
                  <MountOnView key={rail.key}>
                    <PlaceRailGroup rail={rail} />
                  </MountOnView>
                )
              ))}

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
        <Footer />
      </VerticalPageTransition>
    </>
  )
}
