import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import SEO from '../components/SEO'
import Footer from '../components/Footer'
import VerticalPageTransition from '../components/VerticalPageTransition'
import SectionHeading from '../components/SectionHeading'
import StayCard, { type StayCardBadge } from '../components/StayCard'
import BookingStayCard from '../components/BookingStayCard'
import StaysSearchBar from '../components/StaysSearchBar'
import StayContinuePlanningSection from '../components/StayContinuePlanningSection'
import {
  STAYS,
  STAYS_BY_ID,
  STAY_CATEGORIES,
  STAY_GHS_PER_USD,
  STAY_REVIEWS,
  type Stay,
  type StayCategoryId,
} from '../data/stays'
import { useStays } from '../hooks/useStays'
import { useBookingStaySearch } from '../hooks/useBookingStaySearch'
import {
  STAY_AMENITY_FILTERS,
  STAY_PRICE_BANDS,
  STAY_SORTS,
  type StayFilters,
  type StaySort,
  buildStaySearchHref,
  formatStayDate,
  hasStaySearchParams,
  newestStaysFirst,
  parseStayFilters,
} from '../lib/staysScope'
import { scrollToPosition } from '../lib/scrollToTop'
import './StaysPage.css'

const EMPTY_FILTERS: StayFilters = {}
const MAX_RAIL_ITEMS = 12

function rotate<T>(items: T[], by: number): T[] {
  if (items.length === 0) return []
  const offset = by % items.length
  return [...items.slice(offset), ...items.slice(0, offset)]
}

/** Mirrors the reference's rotating card badges (urgent on 1st, offer on 2nd…). */
function defaultBadgeFor(index: number): StayCardBadge | undefined {
  if (index % 5 === 0) return 'urgent'
  if (index % 4 === 1) return 'offer'
  return undefined
}

/** Map Booking.com's free-form property type onto our stay categories. */
function bookingCategoryFor(type: string | null): StayCategoryId | null {
  const value = String(type || '').toLowerCase()
  if (value.includes('apartment') || value.includes('condo') || value.includes('studio')) return 'apartments'
  if (value.includes('villa')) return 'villas'
  if (value.includes('resort')) return 'beach-resorts'
  if (value.includes('guest')) return 'guest-houses'
  if (value.includes('hotel') || value.includes('hostel')) return 'hotels'
  return null
}

function useRailScroll() {
  const ref = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(true)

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
    const first = el.firstElementChild as HTMLElement | null
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 16
    const step = (first?.getBoundingClientRect().width ?? el.clientWidth * 0.8) + gap
    el.scrollBy({ left: direction * step * 2, behavior: 'smooth' })
  }

  return { ref, canLeft, canRight, scroll }
}

function StayRail({
  title,
  stays,
  to,
  badgeFor,
  priorityFirst = false,
}: {
  title: string
  stays: Stay[]
  to: string
  badgeFor?: (stay: Stay, index: number) => StayCardBadge | undefined
  priorityFirst?: boolean
}) {
  const { ref, canLeft, canRight, scroll } = useRailScroll()

  if (stays.length === 0) return null

  return (
    <section className="stay-home-section">
      <SectionHeading
        title={title}
        viewAllLink={to}
        onScrollLeft={() => scroll(-1)}
        onScrollRight={() => scroll(1)}
        disableLeft={!canLeft}
        disableRight={!canRight}
      />
      <div className="stay-rail" ref={ref} aria-label={title}>
        {stays.slice(0, MAX_RAIL_ITEMS).map((stay, index) => (
          <div className="stay-rail__item" key={stay.id}>
            <StayCard
              stay={stay}
              badge={badgeFor ? badgeFor(stay, index) : defaultBadgeFor(index)}
              priority={priorityFirst && index === 0}
            />
          </div>
        ))}
      </div>
    </section>
  )
}

function StayCategoryRail() {
  const { ref, canLeft, canRight, scroll } = useRailScroll()

  return (
    <section className="stay-home-section stay-home-section--categories">
      <SectionHeading
        title="What are you looking for?"
        onScrollLeft={() => scroll(-1)}
        onScrollRight={() => scroll(1)}
        disableLeft={!canLeft}
        disableRight={!canRight}
      />
      <div className="stay-category-rail" ref={ref}>
        {STAY_CATEGORIES.map((category) => {
          const count = STAYS.filter((stay) => stay.categories.includes(category.id)).length
          return (
            <Link
              key={category.id}
              className="stay-category-card"
              to={buildStaySearchHref({ category: category.id })}
            >
              <img src={category.image} alt="" loading="lazy" decoding="async" />
              <span className="stay-category-card__shade" aria-hidden="true" />
              <span className="stay-category-card__top">
                <span className="stay-category-card__pill">{category.label}</span>
                <span className="stay-category-card__count">
                  {count} {count === 1 ? 'listing' : 'listings'}
                </span>
              </span>
              <span className="stay-category-card__bottom">
                <span className="stay-category-card__name">{category.label}</span>
                <span className="stay-category-card__go" aria-hidden="true">›</span>
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

function StayReviewsRail() {
  const { ref, canLeft, canRight, scroll } = useRailScroll()
  const reviews = STAY_REVIEWS.map((review) => ({
    review,
    stay: STAYS_BY_ID.get(review.stayId),
  })).filter((entry): entry is { review: (typeof STAY_REVIEWS)[number]; stay: Stay } => Boolean(entry.stay))

  return (
    <section className="stay-home-section stay-reviews">
      <SectionHeading
        title="What Travellers are Saying"
        onScrollLeft={() => scroll(-1)}
        onScrollRight={() => scroll(1)}
        disableLeft={!canLeft}
        disableRight={!canRight}
      />
      <div className="stay-reviews__summary">
        <span className="stay-reviews__score">4.9</span>
        <span className="stay-reviews__stars" aria-hidden="true">★★★★★</span>
        <span className="stay-reviews__divider" aria-hidden="true" />
        <span className="stay-reviews__across">
          From <b>1,081</b> reviews across
        </span>
        <span className="stay-reviews__platforms">
          <span className="stay-reviews__platform">◉ Tripadvisor</span>
          <span className="stay-reviews__platform stay-reviews__platform--booking">B. Booking.com</span>
          <span className="stay-reviews__platform stay-reviews__platform--google">G Google</span>
        </span>
      </div>
      <div className="stay-reviews__rail" ref={ref}>
        {reviews.map(({ review, stay }) => (
          <article className="stay-review-card" key={review.id}>
            <p className="stay-review-card__stay">{stay.name}</p>
            <p className="stay-review-card__stars" aria-label={`${review.rating} out of 5`}>
              {'★'.repeat(review.rating)}
            </p>
            <div className="stay-review-card__reviewer">
              <img src={stay.coverPhoto ?? stay.photos[0]} alt="" loading="lazy" decoding="async" />
              <div>
                <b>{review.author}</b>
                <span>{review.date}</span>
              </div>
            </div>
            <h3>{review.headline}</h3>
            <p className="stay-review-card__body">{review.body}</p>
            <div className="stay-review-card__footer">
              <span>◉ {review.source}</span>
              <Link to={`/stays/${stay.slug}`}>Check rooms</Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function StayHome() {
  const allStays = useStays(EMPTY_FILTERS)
  const recommended = allStays.slice(0, MAX_RAIL_ITEMS)
  const popular = rotate(allStays, 2).slice(0, MAX_RAIL_ITEMS)
  const topRated = [...allStays].sort((a, b) => b.rating - a.rating).slice(0, MAX_RAIL_ITEMS)
  const urgent = rotate(allStays, 4).slice(0, MAX_RAIL_ITEMS)
  const offers = rotate(allStays, 6).slice(0, MAX_RAIL_ITEMS)
  const newest = newestStaysFirst(allStays).slice(0, MAX_RAIL_ITEMS)
  const nearby = allStays.filter((stay) => stay.city === 'Accra').slice(0, MAX_RAIL_ITEMS)

  return (
    <div className="stays-page stays-page--home">
      <SEO
        title="Stays in Ghana | Hotels, Apartments & Unique Stays"
        description="Find hotels, apartments, beach resorts and unique stays across Ghana. Compare trusted local properties for your next trip."
        keywords="Ghana hotels, Ghana stays, Accra hotels, beach resorts Ghana, apartments Ghana"
        canonical="https://www.travioghana.com/stays"
      />
      <VerticalPageTransition className="vertical-page-content">
        <main className="stays-main">
          <StayContinuePlanningSection />
          <StayCategoryRail />

          <StayRail
            title="Recommended For You"
            stays={recommended}
            to="/stays?sort=recommended"
            priorityFirst
          />
          <StayRail title="Popular Stays" stays={popular} to="/stays?sort=rating" />
          <StayRail title="Top Rated" stays={topRated} to="/stays?sort=rating" />
          <StayRail
            title="Likely To Sell Out"
            stays={urgent}
            to="/stays?sort=rating"
            badgeFor={(_, index) => (index < 5 ? 'urgent' : undefined)}
          />
          <StayRail
            title="Special Offers"
            stays={offers}
            to="/stays?sort=price-asc"
            badgeFor={(_, index) => (index < 5 ? 'offer' : undefined)}
          />
          <StayRail title="New Listings" stays={newest} to="/stays?sort=newest" />
          <StayRail
            title="Top Stays Nearby"
            stays={nearby}
            to="/stays?place=Accra"
          />

          <StayReviewsRail />

          <aside className="stays-note">
            <MapPin size={16} aria-hidden="true" />
            <span>
              Stays are shown for discovery while partner inventory is being connected. Request a
              stay and the property confirms rooms and the final rate.
            </span>
          </aside>
        </main>
        <Footer />
      </VerticalPageTransition>
    </div>
  )
}

function FilterChip({
  active,
  children,
  onClick,
}: {
  active?: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`stays-filter-chip${active ? ' is-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function CriteriaChip({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="stays-criteria-chip">
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label="Remove filter">
          ×
        </button>
      )}
    </span>
  )
}

function StayResults() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => parseStayFilters(params), [params])
  const stays = useStays(filters)
  const place = params.get('place')?.trim() || ''
  const q = params.get('q')?.trim() || ''
  const checkIn = params.get('checkIn') || ''
  const checkOut = params.get('checkOut') || ''
  const guests = params.get('guests') || ''
  const sort = filters.sort ?? 'recommended'
  const activeAmenities = filters.amenities ?? []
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

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  const clearAll = () => {
    setParams(new URLSearchParams(), { replace: true })
    scrollToPosition(0)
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

  const heading = place
    ? `Stays in ${place}`
    : q
      ? `Stays matching “${q}”`
      : 'Stays in Ghana'
  const dateLabel =
    checkIn || checkOut
      ? [formatStayDate(checkIn), formatStayDate(checkOut)].filter(Boolean).join(' – ')
      : ''

  return (
    <div className="stays-page stays-page--results">
      <SEO
        title={`${heading} | Travio Ghana Stays`}
        description={`Compare stays in ${place || 'Ghana'} and find the right hotel, apartment or resort for your trip.`}
        canonical="https://www.travioghana.com/stays"
      />
      <main className="stays-results">
        <div className="stays-results__shell">
          <Link className="stays-results__back" to="/stays">
            ← Stays home
          </Link>

          <header className="stays-results__header">
            <div>
              <p className="stays-results__kicker">Hotels &amp; Stays</p>
              <h1>{heading}</h1>
              <p className="stays-results__subtitle">
                {stays.length} {stays.length === 1 ? 'stay' : 'stays'} available
                {place ? ` · ${place}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link className="stays-results__clear" to="/stays/bookings">
                My stay bookings
              </Link>
              <button className="stays-results__clear" type="button" onClick={clearAll}>
                Clear all filters
              </button>
            </div>
          </header>

          <div className="stays-results__search">
            <StaysSearchBar
              key={`${place}|${q}|${checkIn}|${checkOut}|${guests}`}
              initialDestination={place || q || undefined}
              initialCheckIn={checkIn || undefined}
              initialCheckOut={checkOut || undefined}
              initialGuests={guests || undefined}
            />
          </div>

          {(place || q || dateLabel || guests || filters.category || filters.priceBand || filters.minRating) && (
            <div className="stays-criteria-row">
              {q && <CriteriaChip onRemove={() => update({ q: null })}>Search: {q}</CriteriaChip>}
              {place && (
                <CriteriaChip onRemove={() => update({ place: null })}>
                  <MapPin size={13} aria-hidden="true" /> {place}
                </CriteriaChip>
              )}
              {dateLabel && (
                <CriteriaChip
                  onRemove={() => update({ checkIn: null, checkOut: null })}
                >
                  {dateLabel}
                </CriteriaChip>
              )}
              {guests && (
                <CriteriaChip onRemove={() => update({ guests: null })}>{guests}</CriteriaChip>
              )}
              {filters.category && (
                <CriteriaChip onRemove={() => update({ category: null })}>
                  {STAY_CATEGORIES.find((category) => category.id === filters.category)?.label}
                </CriteriaChip>
              )}
              {filters.priceBand && (
                <CriteriaChip onRemove={() => update({ price: null })}>
                  {STAY_PRICE_BANDS.find((band) => band.value === filters.priceBand)?.label}
                </CriteriaChip>
              )}
              {activeAmenities.map((amenity) => (
                <CriteriaChip key={amenity} onRemove={() => toggleAmenity(amenity)}>
                  {amenity}
                </CriteriaChip>
              ))}
            </div>
          )}

          <div className="stays-filters">
            <div className="stays-filters__group">
              <span className="stays-filters__label">Property type</span>
              <FilterChip active={!filters.category} onClick={() => update({ category: null })}>
                All
              </FilterChip>
              {STAY_CATEGORIES.map((category) => (
                <FilterChip
                  key={category.id}
                  active={filters.category === category.id}
                  onClick={() => toggleCategory(category.id)}
                >
                  {category.label}
                </FilterChip>
              ))}
            </div>

            <div className="stays-filters__group">
              <span className="stays-filters__label">Amenities</span>
              {STAY_AMENITY_FILTERS.slice(0, 6).map((amenity) => (
                <FilterChip
                  key={amenity}
                  active={activeAmenities.includes(amenity)}
                  onClick={() => toggleAmenity(amenity)}
                >
                  {amenity}
                </FilterChip>
              ))}
            </div>

            <div className="stays-filters__group">
              <span className="stays-filters__label">Price</span>
              {STAY_PRICE_BANDS.map((band) => (
                <FilterChip
                  key={band.value}
                  active={filters.priceBand === band.value}
                  onClick={() =>
                    update({ price: filters.priceBand === band.value ? null : band.value })
                  }
                >
                  {band.label}
                </FilterChip>
              ))}
            </div>

            <div className="stays-filters__sort">
              <label htmlFor="stays-sort">Sort by</label>
              <select
                id="stays-sort"
                value={sort}
                onChange={(event) => update({ sort: event.target.value as StaySort })}
              >
                {STAY_SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="stays-results__inventory">
            <b>Live inventory:</b> Travio stays are bookable here. Booking.com properties are
            shown separately below when a destination and dates are selected; completing those
            bookings opens Booking.com.
          </p>

          {checkIn && checkOut && (
            <p className="stays-results__date-note">
              Travio catalogue stays are shown for discovery. Booking.com results below reflect
              your selected dates and guests.
            </p>
          )}

          {stays.length > 0 ? (
            <div className="stays-grid">
              {stays.map((stay) => (
                <StayCard key={stay.id} stay={stay} />
              ))}
            </div>
          ) : (
            <div className="stays-results__empty">
              <h2>No Travio stays match these filters</h2>
              <p>Try a different destination or remove a filter to see more of the catalogue.</p>
              <button type="button" onClick={clearAll}>
                Clear all filters
              </button>
            </div>
          )}

          {liveSearchEnabled && (
            <section className="stays-live-section" aria-labelledby="stays-live-heading">
              <div className="stays-live-section__header">
                <div>
                  <p className="stays-live-section__kicker">Live from Booking.com</p>
                  <h2 id="stays-live-heading">More stays in Ghana</h2>
                  <p>
                    {liveSearch.isLoading
                      ? 'Searching live Booking.com inventory…'
                      : liveProperties.length > 0
                        ? `${liveProperties.length} additional ${liveProperties.length === 1 ? 'property' : 'properties'} found for these dates.`
                        : 'Live Booking.com results for these dates.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="stays-live-section__refresh"
                  onClick={() => void liveSearch.refetch()}
                  disabled={liveSearch.isFetching}
                >
                  {liveSearch.isFetching ? 'Refreshing…' : 'Refresh results'}
                </button>
              </div>

              {liveSearch.isLoading ? (
                <div className="stays-grid stays-live-grid" aria-hidden="true">
                  {[0, 1, 2, 3].map((index) => (
                    <div className="booking-stay-skeleton" key={index}>
                      <span className="booking-stay-skeleton__media" />
                      <span className="booking-stay-skeleton__line booking-stay-skeleton__line--short" />
                      <span className="booking-stay-skeleton__line" />
                      <span className="booking-stay-skeleton__line booking-stay-skeleton__line--medium" />
                    </div>
                  ))}
                </div>
              ) : liveProperties.length > 0 ? (
                <div className="stays-grid stays-live-grid">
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
    </div>
  )
}

export default function StaysPage() {
  const [params] = useSearchParams()
  const isResults = useMemo(() => hasStaySearchParams(params), [params])
  return isResults ? <StayResults /> : <StayHome />
}
