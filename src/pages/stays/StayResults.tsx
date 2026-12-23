import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react'
import SEO from '../../components/SEO'
import Footer from '../../components/Footer'
import StayCard from '../../components/StayCard'
import BookingStayCard from '../../components/BookingStayCard'
import StayFiltersDrawer from '../../components/stays/StayFiltersDrawer'
import StaysSearchBar from '../../components/StaysSearchBar'
import {
  STAY_GHS_PER_USD,
  STAY_CATEGORIES,
  type StayCategoryId,
} from '../../data/stays'
import { useStays } from '../../hooks/useStays'
import { useBookingStaySearch } from '../../hooks/useBookingStaySearch'
import {
  STAY_PRICE_BANDS,
  STAY_SORTS,
  formatStayDate,
  parseStayFilters,
  type StayFilters,
  type StayPriceBand,
  type StaySort,
} from '../../lib/staysScope'
import { scrollToPosition } from '../../lib/scrollToTop'
import './StayResults.css'

/** Map Booking.com's free-form property type onto our stay categories. */
function bookingCategoryFor(type: string | null): StayCategoryId | null {
  const value = String(type || '').toLowerCase()
  if (value.includes('apartment') || value.includes('condo') || value.includes('studio')) {
    return 'apartments'
  }
  if (value.includes('villa')) return 'villas'
  if (value.includes('resort')) return 'beach-resorts'
  if (value.includes('guest')) return 'guest-houses'
  if (value.includes('hotel') || value.includes('hostel')) return 'hotels'
  return null
}

/** Horizontal overflow controls for the filter strip. */
function useFilterScroll() {
  const ref = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setCanLeft(el.scrollLeft > 2)
    setCanRight(el.scrollLeft < max - 2)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return

    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [update])

  const scroll = (direction: -1 | 1) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: direction * 280, behavior: 'smooth' })
  }

  return { ref, canLeft, canRight, update, scroll }
}

function countActiveFilters(filters: StayFilters): number {
  return (
    (filters.category ? 1 : 0) +
    (filters.priceBand ? 1 : 0) +
    (filters.minRating != null ? 1 : 0) +
    (filters.amenities?.length ?? 0)
  )
}

export default function StayResults() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => parseStayFilters(params), [params])
  const stays = useStays(filters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const {
    ref: filterPillsRef,
    canLeft: canScrollFiltersLeft,
    canRight: canScrollFiltersRight,
    update: updateFilterScroll,
    scroll: scrollFilters,
  } = useFilterScroll()

  const place = params.get('place')?.trim() || ''
  const q = params.get('q')?.trim() || ''
  const checkIn = params.get('checkIn') || ''
  const checkOut = params.get('checkOut') || ''
  const guests = params.get('guests') || ''
  const sort = filters.sort ?? 'recommended'
  const activeAmenities = filters.amenities ?? []
  const activeFilterCount = countActiveFilters(filters)

  const liveSearchEnabled = Boolean((place || q) && checkIn && checkOut)
  const liveSearch = useBookingStaySearch({
    query: place || q,
    city: place,
    checkIn,
    checkOut,
    guests,
    enabled: liveSearchEnabled,
  })

  const liveProperties = useMemo(() => {
    let rows = liveSearch.properties
    if (filters.minRating != null) {
      rows = rows.filter((property) => (property.rating ?? 0) >= filters.minRating! * 2)
    }
    if (filters.priceBand) {
      rows = rows.filter((property) => {
        const usd = property.pricePerNight ?? property.price
        if (usd === null) return false
        const ghs = usd * STAY_GHS_PER_USD
        if (filters.priceBand === 'under-2000') return ghs <= 2000
        if (filters.priceBand === '2000-3500') return ghs > 2000 && ghs <= 3500
        return ghs > 3500
      })
    }
    if (filters.category) {
      rows = rows.filter((property) => bookingCategoryFor(property.type) === filters.category)
    }
    if (sort === 'price-asc' || sort === 'price-desc') {
      rows = [...rows].sort((a, b) => {
        const aPrice = a.pricePerNight ?? a.price ?? Number.POSITIVE_INFINITY
        const bPrice = b.pricePerNight ?? b.price ?? Number.POSITIVE_INFINITY
        return sort === 'price-asc' ? aPrice - bPrice : bPrice - aPrice
      })
    } else if (sort === 'rating') {
      rows = [...rows].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    }
    return rows
  }, [filters.category, filters.minRating, filters.priceBand, liveSearch.properties, sort])

  // Entering results from a home rail should start at the top; changing a
  // filter inside the results keeps the traveller where they were.
  useEffect(() => {
    scrollToPosition(0)
  }, [])

  // Pills and active chips change the strip's scroll width without a resize.
  useEffect(() => {
    updateFilterScroll()
  }, [
    activeAmenities.length,
    filters.category,
    filters.minRating,
    filters.priceBand,
    updateFilterScroll,
  ])

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  const clearFilters = () => {
    const next = new URLSearchParams(params)
    for (const key of ['category', 'price', 'rating', 'amenity']) next.delete(key)
    setParams(next, { replace: true })
  }

  const toggleCategory = (category: StayCategoryId) => {
    update({ category: filters.category === category ? null : category })
  }

  const toggleAmenity = (amenity: string) => {
    const next = activeAmenities.includes(amenity)
      ? activeAmenities.filter((item) => item !== amenity)
      : [...activeAmenities, amenity]
    update({ amenity: next.length ? next.join(',') : null })
  }

  const openFilters = () => {
    setFiltersOpen(true)
  }

  const focusSearch = () => {
    scrollToPosition(0)
    window.setTimeout(() => {
      searchRef.current
        ?.querySelector<HTMLInputElement>('#stays-destination')
        ?.focus()
    }, 0)
  }

  const heading = place
    ? `Stays in ${place}`
    : q
      ? `Stays matching “${q}”`
      : 'Stays in Ghana'
  const dateLabel =
    checkIn || checkOut
      ? [formatStayDate(checkIn), formatStayDate(checkOut)].filter(Boolean).join(' – ')
      : ''
  const countLabel =
    stays.length === 1 ? '1 stay found' : `${stays.length} stays found`
  const resultsLabel = stays.length === 1 ? '1 result' : `${stays.length} results`
  const scopeLabel = place
    ? `Properties in ${place}`
    : q
      ? `Properties matching “${q}”`
      : 'Properties across Ghana'

  return (
    <div className="stays-page stays-page--results">
      <SEO
        title={`${heading} | Travio Ghana Stays`}
        description={`Compare stays in ${place || 'Ghana'} and find the right hotel, apartment or resort for your trip.`}
      />

      <main className="stays-results">
        <div className="stays-results__shell">
          <header className="stays-results__header">
            <div className="stays-results__heading">
              <p className="stays-results__kicker">Hotels &amp; Stays</p>
              <h1>{heading}</h1>
              <p className="stays-results__subtitle">{countLabel}</p>
              <Link className="stays-results__back" to="/stays">
                <ArrowLeft size={15} strokeWidth={2.2} aria-hidden="true" />
                Back
              </Link>
            </div>

            <div className="stays-results__header-actions">
              <Link className="stays-results__bookings" to="/stays/bookings">
                <CalendarCheck size={15} strokeWidth={2} aria-hidden="true" />
                My stay bookings
              </Link>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="stays-results__clear"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}
            </div>
          </header>

          <div className="stays-results__search" ref={searchRef}>
            <StaysSearchBar
              key={`${place}|${q}|${checkIn}|${checkOut}|${guests}`}
              initialDestination={place || q || undefined}
              initialSearchScope={q && !place ? 'keyword' : 'place'}
              initialCheckIn={checkIn || undefined}
              initialCheckOut={checkOut || undefined}
              initialGuests={guests || undefined}
            />
          </div>

          <div className="stays-filter-bar-sticky">
            <div className="stays-filter-bar">
              <button
                type="button"
                className="stay-filter-trigger"
                onClick={openFilters}
              >
                <SlidersHorizontal size={16} strokeWidth={2.2} aria-hidden="true" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="stay-filter-trigger__badge">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                className={`stay-filter-arrow${canScrollFiltersLeft ? ' is-visible' : ''}`}
                onClick={() => scrollFilters(-1)}
                aria-label="Scroll filters left"
                aria-hidden={!canScrollFiltersLeft}
                tabIndex={canScrollFiltersLeft ? 0 : -1}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>

              <div
                ref={filterPillsRef}
                className="stay-filter-pills"
                aria-label="Quick stay filters"
              >
                {filters.minRating != null && (
                  <button
                    type="button"
                    className="stay-filter-pill is-active"
                    onClick={() => update({ rating: null })}
                    aria-label={`Remove ${filters.minRating.toFixed(1)}+ rating filter`}
                  >
                    <Star size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                    {filters.minRating.toFixed(1)}+
                    <X size={12} aria-hidden="true" />
                  </button>
                )}

                {activeAmenities.map((amenity) => (
                  <button
                    key={amenity}
                    type="button"
                    className="stay-filter-pill is-active"
                    onClick={() => toggleAmenity(amenity)}
                    aria-label={`Remove ${amenity} filter`}
                  >
                    {amenity}
                    <X size={12} aria-hidden="true" />
                  </button>
                ))}

                {STAY_CATEGORIES.map((category) => {
                  const active = filters.category === category.id
                  return (
                    <button
                      key={category.id}
                      type="button"
                      className={`stay-filter-pill${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => toggleCategory(category.id)}
                    >
                      {category.label}
                      {active && <X size={12} aria-hidden="true" />}
                    </button>
                  )
                })}

                {STAY_PRICE_BANDS.map((band) => {
                  const active = filters.priceBand === band.value
                  return (
                    <button
                      key={band.value}
                      type="button"
                      className={`stay-filter-pill${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() =>
                        update({ price: active ? null : band.value })
                      }
                    >
                      {band.label}
                      {active && <X size={12} aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                className={`stay-filter-arrow${canScrollFiltersRight ? ' is-visible' : ''}`}
                onClick={() => scrollFilters(1)}
                aria-label="Scroll filters right"
                aria-hidden={!canScrollFiltersRight}
                tabIndex={canScrollFiltersRight ? 0 : -1}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="stays-results__info">
            <Info size={14} strokeWidth={2} aria-hidden="true" />
            <span>
              Travio stays are bookable here. Booking.com properties are shown
              separately below and open on Booking.com.
            </span>
          </p>

          <section className="stays-results__section" aria-labelledby="travio-stays-heading">
            <div className="stays-results__section-head">
              <div>
                <div className="stays-results__title-row">
                  <h2 id="travio-stays-heading">Travio stays</h2>
                  <span className="stays-results__count">{resultsLabel}</span>
                </div>
                <p className="stays-results__section-sub">{scopeLabel}</p>
              </div>

              <label className="stays-results__sort" htmlFor="stays-sort">
                <span>Sort by</span>
                <select
                  id="stays-sort"
                  value={sort}
                  onChange={(event) =>
                    update({ sort: event.target.value as StaySort })
                  }
                >
                  {STAY_SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {stays.length > 0 ? (
              <div className="stays-results-grid">
                {stays.map((stay) => (
                  <StayCard key={stay.id} stay={stay} />
                ))}
              </div>
            ) : (
              <div className="stays-results__empty">
                <span className="stays-results__empty-icon" aria-hidden="true">
                  <Search size={22} strokeWidth={1.8} />
                </span>
                <h2>No Travio stays match these filters</h2>
                <p>Try a different destination or remove a filter to see more of the catalogue.</p>
                <div className="stays-results__empty-actions">
                  {activeFilterCount > 0 ? (
                    <>
                      <button
                        type="button"
                        className="is-primary"
                        onClick={clearFilters}
                      >
                        Clear filters
                      </button>
                      <button type="button" onClick={focusSearch}>
                        Modify search
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="is-primary"
                      onClick={focusSearch}
                    >
                      Change search
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {liveSearchEnabled && (
            <section className="stays-live-section" aria-labelledby="stays-live-heading">
              <div className="stays-live-section__header">
                <div>
                  <div className="stays-live-section__eyebrow">
                    <span className="stays-live-section__source">Booking.com</span>
                    <span>Live availability</span>
                  </div>
                  <div className="stays-results__title-row">
                    <h2 id="stays-live-heading">More stays from Booking.com</h2>
                    {!liveSearch.isLoading && liveProperties.length > 0 && (
                      <span className="stays-results__count">
                        {liveProperties.length}{' '}
                        {liveProperties.length === 1 ? 'property' : 'properties'}
                      </span>
                    )}
                  </div>
                  <p>
                    {liveSearch.isLoading
                      ? 'Searching live Booking.com availability…'
                      : liveProperties.length > 0
                        ? `${liveProperties.length} ${
                            liveProperties.length === 1 ? 'property' : 'properties'
                          } available for ${dateLabel || 'your dates'}${
                            guests ? ` · ${guests}` : ''
                          }.`
                        : 'Live Booking.com results for these dates.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="stays-live-section__refresh"
                  onClick={() => void liveSearch.refetch()}
                  disabled={liveSearch.isFetching}
                >
                  <RefreshCw
                    size={14}
                    strokeWidth={2.2}
                    className={liveSearch.isFetching ? 'is-spinning' : undefined}
                    aria-hidden="true"
                  />
                  {liveSearch.isFetching ? 'Refreshing…' : 'Refresh results'}
                </button>
              </div>

              {liveSearch.isLoading ? (
                <div className="stays-results-grid stays-live-grid" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((index) => (
                    <div className="booking-stay-skeleton" key={index}>
                      <span className="booking-stay-skeleton__media" />
                      <span className="booking-stay-skeleton__line booking-stay-skeleton__line--short" />
                      <span className="booking-stay-skeleton__line" />
                      <span className="booking-stay-skeleton__line booking-stay-skeleton__line--medium" />
                    </div>
                  ))}
                </div>
              ) : liveProperties.length > 0 ? (
                <div className="stays-results-grid stays-live-grid">
                  {liveProperties.map((property) => (
                    <BookingStayCard
                      key={property.propertyId ?? property.name}
                      property={property}
                    />
                  ))}
                </div>
              ) : (
                <div className="stays-live-empty">
                  <p>
                    {liveSearch.status === 'quota' || liveSearch.status === 'unavailable'
                      ? 'Live Booking.com results are temporarily unavailable. Your Travio results above are unaffected.'
                      : 'No additional Booking.com properties matched these filters.'}
                  </p>
                  <button type="button" onClick={() => void liveSearch.refetch()}>
                    Try again
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      <Footer />

      <StayFiltersDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        resultCount={stays.length}
        onSelectCategory={(category) => update({ category })}
        onSelectPrice={(band: StayPriceBand | null) => update({ price: band })}
        onSelectRating={(rating: number | null) =>
          update({ rating: rating != null ? String(rating) : null })
        }
        onToggleAmenity={toggleAmenity}
        onClear={clearFilters}
      />
    </div>
  )
}
