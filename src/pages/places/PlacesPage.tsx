import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Sparkles } from 'lucide-react'
import { trackPlaceFilter } from '../../lib/analytics'
import VerticalPageTransition from '../../components/VerticalPageTransition'
import PlaceCard from '../../components/PlaceCard'
import OptimizedImage from '../../components/shared/OptimizedImage'
import CardRail from '../../components/places/CardRail'
import PlaceHistorySection from '../../components/places/PlaceHistorySection'
import { AttractionCard } from '../../components/TopAttractionsNearbySection'
import Footer from '../../components/Footer'
import SEO, { SITE_URL, buildBreadcrumbSchema } from '../../components/SEO'
import {
  usePlacesDirectory,
  usePlacesHome,
  type PlaceHomeCard,
  type PlaceRegionSummary,
} from '../../hooks/usePlaces'
import type { Attraction } from '../../components/attractionsData'
import './PlacesPage.css'

function placeBadge(place: PlaceHomeCard): string {
  if (place.type === 'city') return 'City'
  if (place.type === 'town') return 'Town'
  return 'Place'
}

function toAttraction(place: PlaceHomeCard): Attraction {
  return {
    name: place.name,
    slug: place.slug,
    tourCount: place.tourCount,
    heroImage: place.image,
    avgRating: place.avgRating,
    totalBookings: 0,
    startingPrice: place.startingPrice,
    lat: place.lat,
    lng: place.lng,
    _distance: place.distanceKm ?? null,
  }
}

const SECTION_TITLES: Record<string, string> = {
  recommended: 'Recommended places',
  popular: 'Popular places',
  'hidden-gems': 'Hidden gems',
  nearby: 'Nearby places',
}

function PlaceRail({
  title,
  places,
  variant = 'tour',
  viewAllLink,
}: {
  title: string
  places: PlaceHomeCard[]
  /** `nearby` keeps the Top Attractions overlay card; everything else uses
      the same card shell as the tour rails. */
  variant?: 'tour' | 'nearby'
  viewAllLink?: string
}) {
  if (places.length === 0) return null
  return (
    <CardRail title={title} viewAllLink={viewAllLink}>
      {places.map((place, index) => (
        <div className="card-rail__item" key={place.slug || place.name}>
          {variant === 'nearby' ? (
            <AttractionCard
              attraction={toAttraction(place)}
              showPrice={false}
              badgeLabel={placeBadge(place)}
              href={place.slug ? `/places/${place.slug}` : `/places?q=${encodeURIComponent(place.name)}`}
            />
          ) : (
            <PlaceCard place={place} section={title} position={index} />
          )}
        </div>
      ))}
    </CardRail>
  )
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
        <span className="places-region-card__arrow" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </span>
      </div>
    </Link>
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
  const q = (params.get('q') || '').trim()
  const region = params.get('region') || ''
  const category = params.get('category') || ''
  const section = params.get('section') || ''
  const minRating = Number(params.get('minRating')) || 0
  const page = Math.max(1, Number(params.get('page')) || 1)
  const hasFilter = q.length > 0 || region.length > 0 || category.length > 0 || section.length > 0 || minRating > 0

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
    enabled: hasFilter,
  })

  const sections = home ?? null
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
  const sectionLabel = section ? SECTION_TITLES[section] ?? null : null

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
                    {isDirectoryFetching
                      ? 'Searching…'
                      : `${total} ${total === 1 ? 'place' : 'places'} found`}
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
                    <option value="popular">Popular</option>
                    <option value="hidden-gems">Hidden gems</option>
                    <option value="nearby">Nearby</option>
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

              {isDirectoryLoading && results.length === 0 ? (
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
                        clean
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
              <CardRail title="Explore Ghana by Region">
                {sections.regions.map((entry) => (
                  <div className="card-rail__item" key={entry.name}>
                    <RegionTile region={entry} />
                  </div>
                ))}
              </CardRail>

              {/* The discovery rails, in the requested order. */}
              {sections.rails.map((rail) => (
                <PlaceRail
                  key={rail.key}
                  title={rail.title}
                  places={rail.places}
                  variant={rail.key === 'nearby' ? 'nearby' : 'tour'}
                  viewAllLink={`/places?section=${rail.key}`}
                />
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
