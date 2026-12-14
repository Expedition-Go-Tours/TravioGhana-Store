import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
} from 'lucide-react'
import SEO from '../components/SEO'
import Footer from '../components/Footer'
import VerticalPageTransition from '../components/VerticalPageTransition'
import SectionHeading from '../components/SectionHeading'
import StarRating from '../components/StarRating'
import BrowseResultsHeader from '../components/BrowseResultsHeader'
import RestaurantCard from '../components/RestaurantCard'
import MoodCarousel, { type MoodCarouselItem } from '../components/MoodCarousel'
import ExploreSidebarModal, { type ExploreSidebarItem } from '../components/ExploreSidebarModal'
import RestaurantContinueExploringSection from '../components/RestaurantContinueExploringSection'
import { fallbackImage as moodFallbackImage } from '../components/RestaurantMoodSection'
import { regionImage } from '../lib/ghanaRegionImages'
import { cuisineImage } from '../lib/cuisineImages'
import { useNearbyPlace } from '../hooks/useNearbyPlace'
import {
  useRestaurantVenuePage,
  useRestaurantVenues,
  type RestaurantSort,
  type RestaurantVenue,
  type RestaurantVenueFilters,
  type RestaurantVenueHistoryQuery,
} from '../hooks/useRestaurantVenues'
import {
  useRestaurantSearch,
  type RestaurantPlaceSuggestion,
} from '../hooks/useRestaurantSearch'
import { useLocationSearch } from '../context/LocationSearchContext'
import {
  isRestaurantHomepageSection,
  useRecommendedRestaurants,
  useRestaurantFacets,
  useRestaurantSectionIds,
} from '../hooks/useRestaurantHomepage'
import { trackRestaurantSearch } from '../lib/analytics'
import {
  RESTAURANT_CITIES,
  resolveRestaurantSearch,
  restaurantPlacePatch,
} from '../lib/restaurantScope'
import {
  useRecentRestaurantReviews,
  mixRecentReviews,
  type RecentRestaurantReview,
} from '../hooks/useRecentRestaurantReviews'
import useRafCallback from '../hooks/useRafCallback'
import './RestaurantsPage.css'

const CITIES = RESTAURANT_CITIES
const DIETARY = ['vegetarian', 'vegan', 'gluten-free', 'halal']

type Cuisine = {
  label: string
  query: RestaurantVenueFilters
  href: string
}

const CUISINES: Cuisine[] = [
  { label: 'Ghanaian', query: { cuisine: 'ghanaian' }, href: '/restaurants?cuisine=ghanaian' },
  { label: 'Nigerian', query: { cuisine: 'nigerian' }, href: '/restaurants?cuisine=nigerian' },
  { label: 'Chinese', query: { cuisine: 'chinese' }, href: '/restaurants?cuisine=chinese' },
  { label: 'Indian', query: { cuisine: 'indian' }, href: '/restaurants?cuisine=indian' },
  { label: 'Italian', query: { cuisine: 'italian' }, href: '/restaurants?cuisine=italian' },
  { label: 'Seafood', query: { cuisine: 'seafood' }, href: '/restaurants?cuisine=seafood' },
  {
    label: 'Vegetarian',
    // The catalogue stores vegetarian as a dietary attribute, not a cuisine.
    query: { dietary: ['vegetarian'] },
    href: '/restaurants?dietary=vegetarian',
  },
]

const SORTS: { value: RestaurantSort; label: string }[] = [
  { value: 'rating', label: 'Top rated' },
  { value: 'reviews', label: 'Most reviewed' },
  { value: 'demand', label: 'In demand' },
  { value: 'newest', label: 'Newest' },
]

const PRICE_BANDS = [
  { value: '1', label: 'Budget' },
  { value: '2', label: 'Mid-range' },
  { value: '3', label: 'Upscale' },
  { value: '4', label: 'Fine dining' },
]

const MIN_RATINGS = [
  { value: '4.5', label: '4.5 and up' },
  { value: '4', label: '4 and up' },
  { value: '3.5', label: '3.5 and up' },
]

const MIN_REVIEWS = [
  { value: '100', label: '100 or more' },
  { value: '50', label: '50 or more' },
  { value: '10', label: '10 or more' },
]

const REVIEW_AUTO_SCROLL_INTERVAL = 5000
/** Copies of the review rail used for the endless swipe (previous/current/next). */
const REVIEW_LOOP_COPIES = 3

function optionalNumber(value: string | null): number | undefined {
  if (!value) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function parseDietary(value: string | null): string[] | undefined {
  if (!value) return undefined
  const values = value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  return values.length ? values : undefined
}

/** "seafood,grill" -> ['seafood','grill']; used by the themed rails' links. */
function parseCsvParam(value: string | null): string[] | undefined {
  if (!value) return undefined
  const items = value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  return items.length > 0 ? items : undefined
}

/** Single value stays a string so existing chips/filters keep working. */
function parseCuisineParam(value: string | null): string | string[] | undefined {
  const items = parseCsvParam(value)
  if (!items) return undefined
  return items.length === 1 ? items[0] : items
}

function parsePriceBandParam(value: string | null): number | number[] | undefined {
  if (!value) return undefined
  const numbers = value
    .split(',')
    .map((item) => Number.parseInt(item.trim(), 10))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 4)
  if (numbers.length === 0) return undefined
  return numbers.length === 1 ? numbers[0] : numbers
}

function parseSort(value: string | null): RestaurantSort | undefined {
  return SORTS.some((option) => option.value === value) ? (value as RestaurantSort) : undefined
}

function parsePage(value: string | null): number | undefined {
  const parsed = optionalNumber(value)
  return parsed != null && Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

function buildFilters(params: URLSearchParams): RestaurantVenueFilters {
  const lat = optionalNumber(params.get('lat'))
  const lng = optionalNumber(params.get('lng'))

  return {
    q: params.get('q') || undefined,
    city: params.get('city') || undefined,
    // Venue cuisines are stored lowercase; the labels stay title-cased for
    // display only. Normalise here so the category tiles and filter radio
    // buttons both reach the same API filter.
    region: params.get('region') || undefined,
    cuisine: parseCuisineParam(params.get('cuisine')),
    amenity: parseCsvParam(params.get('amenity')),
    mealType: parseCsvParam(params.get('mealType')),
    dietary: parseDietary(params.get('dietary')),
    priceBand: parsePriceBandParam(params.get('priceBand')),
    minRating: optionalNumber(params.get('minRating')),
    minReviews: optionalNumber(params.get('minReviews')),
    featured: params.get('featured') === 'true' || undefined,
    highDemand: params.get('highDemand') === 'true' || undefined,
    hasOffer: params.get('hasOffer') === 'true' || undefined,
    lat: lat ?? undefined,
    lng: lng ?? undefined,
    radiusKm:
      (lat != null && lng != null ? optionalNumber(params.get('radiusKm')) ?? 10 : undefined) ||
      undefined,
    place: params.get('place') || undefined,
    sort: parseSort(params.get('sort')),
    page: parsePage(params.get('page')),
  }
}

function displayLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

type VenueQuery = ReturnType<typeof useRestaurantVenues>
type RankedVenueQuery = ReturnType<typeof useRecommendedRestaurants>
type RailQuery = VenueQuery | RankedVenueQuery | RestaurantVenueHistoryQuery

function railVenues(query: RailQuery): RestaurantVenue[] {
  const data = query.data
  if (!data) return []
  if (Array.isArray(data)) return data
  if ('venues' in data) return data.venues
  return data.pages.flatMap((page) => page.venues)
}

function formatReviewDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(date)
}

function DinerReviewCard({
  review,
  decorative = false,
}: {
  review: RecentRestaurantReview
  decorative?: boolean
}) {
  const [showModal, setShowModal] = useState(false)
  const textRef = useRef<HTMLParagraphElement>(null)
  const [isTruncated, setIsTruncated] = useState(false)
  const author = review.author.name?.trim() || 'Travio diner'
  const formattedDate = formatReviewDate(review.createdAt)
  const venuePath = `/restaurants/${review.venueSlug}`

  useLayoutEffect(() => {
    const el = textRef.current
    if (!el) return
    const check = () => setIsTruncated(el.scrollHeight > el.clientHeight + 1)
    check()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => observer.disconnect()
  }, [review.body])

  const stars = (size: number) => (
    <StarRating
      value={review.rating}
      size={size}
      gap={1}
      filledColor="#16a34a"
      emptyColor="#e5e7eb"
    />
  )

  const reviewer = (
    <div className="rh-diner-review-card__reviewer">
      <span className="rh-diner-review-card__reviewer-name">{author}</span>
      {formattedDate && <span className="rh-diner-review-card__date">, {formattedDate}</span>}
      {review.verified && <span className="rh-diner-review-card__verified">Verified visit</span>}
    </div>
  )

  return (
    <>
      <article className="rh-diner-review-card" aria-hidden={decorative || undefined}>
        <div className="rh-diner-review-card__body">
          <div className="rh-diner-review-card__head">
            {review.venueCoverPhoto ? (
              <img
                src={review.venueCoverPhoto}
                alt=""
                aria-hidden="true"
                className="rh-diner-review-card__thumb"
                loading="lazy"
                decoding="async"
                width={56}
                height={56}
              />
            ) : (
              <span
                className="rh-diner-review-card__thumb rh-diner-review-card__thumb--placeholder"
                aria-hidden="true"
              >
                <UtensilsCrossed size={22} strokeWidth={1.8} />
              </span>
            )}
            <span className="rh-diner-review-card__venue-title">{review.venueName}</span>
            {review.venueCity && (
              <span className="rh-diner-review-card__venue-city">{review.venueCity}</span>
            )}
          </div>

          <div className="rh-diner-review-card__stars">{stars(18)}</div>
          {reviewer}

          {review.title && <h3 className="rh-diner-review-card__title">{review.title}</h3>}
          <p ref={textRef} className="rh-diner-review-card__text">
            {review.body}
          </p>
          {isTruncated && (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="rh-diner-review-card__read-more"
              tabIndex={decorative ? -1 : undefined}
            >
              Read more
            </button>
          )}

          <div className="rh-diner-review-card__footer">
            <Link
              to={`${venuePath}#reviews`}
              className="rh-diner-review-card__cta"
              tabIndex={decorative ? -1 : undefined}
            >
              View Restaurant
            </Link>
          </div>
        </div>
      </article>

      {showModal && (
        <div className="rh-diner-review-modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="rh-diner-review-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Review of ${review.venueName}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="rh-diner-review-modal__close"
              aria-label="Close review"
              onClick={() => setShowModal(false)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="rh-diner-review-modal__header">
              <span className="rh-diner-review-modal__venue-title">{review.venueName}</span>
              <div className="rh-diner-review-modal__stars">{stars(20)}</div>
              {reviewer}
            </div>

            {review.title && <h3 className="rh-diner-review-modal__title">{review.title}</h3>}
            <p className="rh-diner-review-modal__text">{review.body}</p>

            <div className="rh-diner-review-modal__footer">
              <Link to={`${venuePath}#reviews`} className="rh-diner-review-card__cta">
                View Restaurant
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function DinerReviewsRail() {
  const scrollRef = useRef<HTMLDivElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const [sectionVisible, setSectionVisible] = useState(false)
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden',
  )
  const reduceMotion = useReducedMotion()
  const isHovering = useRef(false)
  const pauseUntilRef = useRef(0)
  const autoScrollTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  // Pause auto-advance while the traveller is swiping, pointing or tabbing
  // through the rail; it resumes automatically after a short grace period.
  const pauseForInteraction = useCallback(() => {
    pauseUntilRef.current = Date.now() + 6000
  }, [])

  const query = useRecentRestaurantReviews()
  const allReviews = useMemo(
    () => query.data?.pages.flatMap((page) => page.reviews) ?? [],
    [query.data],
  )
  const reviews = useMemo(() => mixRecentReviews(allReviews, 12), [allReviews])
  const stats = query.data?.pages[0]?.stats ?? null
  const looping = reviews.length > 1

  /** One card + the rail gap, measured from the DOM so it follows the CSS. */
  const measureStep = useCallback(() => {
    const el = scrollRef.current
    if (!el) return 0
    const first = el.querySelector<HTMLElement>('.rh-diner-reviews-card-wrap')
    if (!first) return 0
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
    return first.getBoundingClientRect().width + gap
  }, [])

  const updateArrows = useCallback(() => {
    const el = scrollRef.current
    if (!el) return

    if (looping) {
      const setWidth = measureStep() * reviews.length
      if (setWidth > 0 && el.scrollLeft <= 1) {
        el.scrollLeft += setWidth
      } else if (setWidth > 0 && el.scrollLeft >= setWidth * 2) {
        el.scrollLeft -= setWidth
      }
      setCanScrollLeft(true)
      setCanScrollRight(true)
      return
    }

    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 5)
    setCanScrollRight(el.scrollLeft < maxScroll - 5)
  }, [looping, measureStep, reviews.length])
  const updateArrowsRaf = useRafCallback(updateArrows)

  const scrollTo = useCallback((target: number) => {
    const el = scrollRef.current
    if (!el) return
    if (looping) {
      el.scrollTo({ left: target, behavior: 'smooth' })
      return
    }
    const maxScroll = el.scrollWidth - el.clientWidth
    el.scrollTo({ left: Math.min(target, maxScroll), behavior: 'smooth' })
  }, [looping])

  /** Advance by a full view so the arrows never leave a clipped card behind. */
  const pageStep = () => {
    const el = scrollRef.current
    const step = measureStep()
    if (!el || !step) return 0
    return step * Math.max(1, Math.round(el.clientWidth / step))
  }

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    const delta = pageStep()
    const current = el.scrollLeft
    scrollTo(direction === 'left' ? current - delta : current + delta)
  }

  const loopedCards = useMemo(() => {
    if (!looping) {
      return reviews.map((review) => ({ key: review.id, review, decorative: false }))
    }
    const cards: { key: string; review: RecentRestaurantReview; decorative: boolean }[] = []
    for (let copy = 0; copy < REVIEW_LOOP_COPIES; copy += 1) {
      for (const review of reviews) {
        cards.push({
          key: `${copy}:${review.id}`,
          review,
          // The middle copy is the real one; the outer copies only keep the
          // swipe continuous, so they stay out of the accessibility tree.
          decorative: copy !== 1,
        })
      }
    }
    return cards
  }, [looping, reviews])

  // Start in the middle copy so the first swipe works in both directions.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el || !looping) return
    const setWidth = measureStep() * reviews.length
    if (setWidth > 0) el.scrollLeft = setWidth
  }, [looping, measureStep, reviews.length, reviews])

  const startAutoScroll = useCallback(() => {
    if (autoScrollTimer.current) return
    autoScrollTimer.current = setInterval(() => {
      const el = scrollRef.current
      if (
        !el ||
        isHovering.current ||
        Date.now() < pauseUntilRef.current
      ) return
      const step = measureStep()
      if (!step) return
      scrollTo(el.scrollLeft + step)
    }, REVIEW_AUTO_SCROLL_INTERVAL)
  }, [measureStep, scrollTo])

  const stopAutoScroll = useCallback(() => {
    if (autoScrollTimer.current) {
      clearInterval(autoScrollTimer.current)
      autoScrollTimer.current = null
    }
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateArrows()
    const onScroll = () => updateArrowsRaf()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [updateArrows, updateArrowsRaf, reviews])

  // A resize changes card width (and therefore a copy's width): recentre so the
  // rail never starts outside the middle copy.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !looping || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const setWidth = measureStep() * reviews.length
      if (setWidth <= 0) return
      if (el.scrollLeft <= 1 || el.scrollLeft >= setWidth * 2) {
        el.scrollLeft = setWidth
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [looping, measureStep, reviews.length, reviews])

  // Ambient auto-scroll only runs while the section is actually on-screen.
  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([entry]) => setSectionVisible(entry.isIntersecting),
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [reviews])

  useEffect(() => {
    const onVisibility = () => setPageVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (reduceMotion || !sectionVisible || !pageVisible || reviews.length === 0) {
      stopAutoScroll()
      return
    }
    startAutoScroll()
    return () => stopAutoScroll()
  }, [reduceMotion, sectionVisible, pageVisible, reviews, startAutoScroll, stopAutoScroll])

  return (
    <section className="rh-diner-reviews-section" ref={sectionRef}>
      <div className="rh-diner-reviews-container">
        <div className="rh-diner-reviews-viewport">
          <SectionHeading
            title="What Diners Are Saying"
            subtitle="Recent reviews from people who ate and reviewed on Travio."
            viewAllLink="/restaurants?sort=reviews"
            viewAllChevron
            onScrollLeft={() => { pauseForInteraction(); scroll('left') }}
            onScrollRight={() => { pauseForInteraction(); scroll('right') }}
            disableLeft={!canScrollLeft}
            disableRight={!canScrollRight}
          />

          {stats && (
            <div className="rh-diner-reviews-stats">
              <div className="rh-diner-reviews-stats__rating">
                <span className="rh-diner-reviews-stats__number">
                  {stats.averageRating ?? '—'}
                </span>
                <div className="rh-diner-reviews-stats__stars">
                  <StarRating
                    value={stats.averageRating ?? 0}
                    size={16}
                    gap={1}
                    filledColor="#16a34a"
                    emptyColor="#e5e7eb"
                  />
                </div>
              </div>
              <span className="rh-diner-reviews-stats__divider" />
              <span className="rh-diner-reviews-stats__text">
                From <strong>{stats.totalReviews}</strong> reviews
              </span>
            </div>
          )}

          {query.isPending && (
            <div className="rh-home-rail" aria-label="Loading diner reviews">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="restaurant-skeleton" />
              ))}
            </div>
          )}

          {query.isError && (
            <div className="rh-home-rail-message">
              <p>We could not load diner reviews right now.</p>
              <button type="button" onClick={() => void query.refetch()}>
                Try again
              </button>
            </div>
          )}

          {!query.isPending && !query.isError && reviews.length === 0 && (
            <div className="rh-home-rail-message">
              <p>Diner reviews will appear here once the first visits are verified.</p>
              <Link to="/restaurants">Browse all restaurants</Link>
            </div>
          )}

          {!query.isPending && !query.isError && reviews.length > 0 && (
            <div
              className="rh-diner-reviews-clip"
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') isHovering.current = true
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') isHovering.current = false
              }}
              onPointerDown={pauseForInteraction}
              onTouchStart={pauseForInteraction}
              onFocusCapture={pauseForInteraction}
            >
              <div
                className="rh-diner-reviews-carousel"
                ref={scrollRef}
                aria-label={looping ? 'Reviews, swipe for more' : undefined}
              >
                {loopedCards.map(({ key, review, decorative }) => (
                  <div
                    key={key}
                    className="rh-diner-reviews-card-wrap"
                    aria-hidden={decorative || undefined}
                  >
                    <DinerReviewCard review={review} decorative={decorative} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

type RestaurantSearchRow =
  | { kind: 'restaurant'; id: string; venue: RestaurantVenue }
  | { kind: 'place'; id: string; place: RestaurantPlaceSuggestion }

/**
 * The single search field for the results sidebar. It replaces the separate
 * "Search restaurants" box and location autocomplete: one input searches the
 * venue index and the location service together, exactly like the hero search,
 * so a venue name opens the venue and a city/neighbourhood scopes the list.
 */
function RestaurantSearchField({
  appliedValue,
  clearable,
  onApplyQuery,
  onApplyPlace,
  onClear,
}: {
  appliedValue: string
  clearable: boolean
  onApplyQuery: (value: string) => void
  onApplyPlace: (place: RestaurantPlaceSuggestion) => void
  onClear: () => void
}) {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [focused, setFocused] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  // While the field is focused it owns the draft the visitor is typing;
  // otherwise the URL is the source of truth, so back/forward, chip removal and
  // filter clears can never leave a stale value behind.
  const value = focused ? draft : appliedValue
  const { restaurants, places, isSearching } = useRestaurantSearch(value)
  const rows = useMemo<RestaurantSearchRow[]>(
    () => [
      ...restaurants.map((venue) => ({
        kind: 'restaurant' as const,
        id: `restaurant-${venue.id}`,
        venue,
      })),
      ...places.map((place) => ({
        kind: 'place' as const,
        id: `place-${place.name}-${place.latitude}-${place.longitude}`,
        place,
      })),
    ],
    [restaurants, places],
  )
  const hasQuery = value.trim().length >= 2
  const open = focused && hasQuery

  const close = () => {
    setFocused(false)
    setHighlightedIndex(-1)
    inputRef.current?.blur()
  }

  const chooseRow = (row: RestaurantSearchRow) => {
    setDraft('')
    close()
    if (row.kind === 'restaurant') {
      navigate(`/restaurants/${row.venue.slug}`)
      return
    }
    onApplyPlace(row.place)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = value.trim()
    setDraft('')
    close()
    if (!query) {
      onClear()
      return
    }
    // Prefer a place the location service knows, the way the tours search does;
    // a cuisine or venue keyword that matches no place stays a text search.
    const resolution = resolveRestaurantSearch(query, places)
    if (resolution.kind === 'place') onApplyPlace(resolution.place)
    else onApplyQuery(query)
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!open) return
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setHighlightedIndex((prev) => (prev < rows.length - 1 ? prev + 1 : 0))
        return
      case 'ArrowUp':
        event.preventDefault()
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : rows.length - 1))
        return
      case 'Enter':
        if (highlightedIndex >= 0 && highlightedIndex < rows.length) {
          event.preventDefault()
          chooseRow(rows[highlightedIndex])
        }
        return
      case 'Escape':
        event.preventDefault()
        close()
        return
      default:
    }
  }

  return (
    <div className="rh-search-field">
      <form className="rh-search-field__form" onSubmit={submit} role="search">
        <div className="rh-search-field__bar">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            id="restaurant-search-input"
            name="q"
            type="text"
            role="combobox"
            value={value}
            placeholder="Venue, city or cuisine"
            aria-label="Search restaurants or places"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls="restaurant-search-suggestions"
            autoComplete="off"
            onChange={(event) => {
              setDraft(event.target.value)
              setFocused(true)
              setHighlightedIndex(-1)
            }}
            onFocus={() => {
              setDraft(appliedValue)
              setFocused(true)
            }}
            onBlur={() => window.setTimeout(() => setFocused(false), 150)}
            onKeyDown={handleKeyDown}
          />
          {value && (
            <button
              className="rh-search-field__clear"
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setDraft('')
                if (clearable) onClear()
                else inputRef.current?.focus()
              }}
            >
              ×
            </button>
          )}
          <button className="rh-search-field__go" type="submit">
            Go
          </button>
        </div>

        {open && (
          <ul
            className="rh-search-field__suggestions"
            id="restaurant-search-suggestions"
            role="listbox"
            aria-label="Restaurant and place suggestions"
          >
            {rows.map((row, index) => (
              <li key={row.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={index === highlightedIndex}
                  className={index === highlightedIndex ? 'is-highlighted' : undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseRow(row)}
                >
                  <span className="rh-search-field__suggestion-icon" aria-hidden="true">
                    {row.kind === 'restaurant' ? (
                      <UtensilsCrossed size={14} />
                    ) : (
                      <MapPin size={14} />
                    )}
                  </span>
                  <span className="rh-search-field__suggestion-text">
                    <strong>
                      {row.kind === 'restaurant' ? row.venue.name : row.place.name}
                    </strong>
                    <small>
                      {row.kind === 'restaurant'
                        ? [row.venue.city, ...row.venue.cuisines.slice(0, 2).map(displayLabel)]
                            .filter(Boolean)
                            .join(' · ')
                        : [
                            row.place.subtitle,
                            row.place.restaurantCount > 0
                              ? `${row.place.restaurantCount} ${
                                  row.place.restaurantCount === 1 ? 'place' : 'places'
                                }`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </small>
                  </span>
                </button>
              </li>
            ))}
            {rows.length === 0 && !isSearching && (
              <li className="rh-search-field__empty">
                No restaurant or place matches “{value.trim()}”.
              </li>
            )}
          </ul>
        )}
      </form>
    </div>
  )
}

/* ── Prototype home surface ──────────────────────────────────────────
   The restaurant homepage mirrors the approved prototype: gradient hero
   with a tabbed search card, "Explore by Cuisine" / "Explore by Region"
   tile rails, themed card rails with View all + circular arrows, the
   diner reviews rail and the dark green owner banner. */

type RailRef = { current: HTMLDivElement | null }

function RhomeArrows({ railRef }: { railRef: RailRef }) {
  const scroll = (direction: -1 | 1) => {
    const el = railRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.92, behavior: 'smooth' })
  }
  return (
    <div className="rhome-arrows">
      <button type="button" className="rhome-circle" aria-label="Previous" onClick={() => scroll(-1)}>
        <ChevronLeft size={17} aria-hidden="true" />
      </button>
      <button type="button" className="rhome-circle" aria-label="Next" onClick={() => scroll(1)}>
        <ChevronRight size={17} aria-hidden="true" />
      </button>
    </div>
  )
}

function RhomeSection({
  title,
  action,
  railRef,
  children,
}: {
  title: string
  action?: ReactNode
  railRef: RailRef
  children: ReactNode
}) {
  return (
    <section className="rhome-section">
      <div className="rhome-head">
        <h2>{title}</h2>
        <div className="rhome-head__actions">
          {action}
          <RhomeArrows railRef={railRef} />
        </div>
      </div>
      <div className="rhome-rail" ref={railRef}>
        {children}
      </div>
    </section>
  )
}

/** Card-sized shimmer that mirrors the prototype card (photo + three caption
 *  lines) so a loading rail reads as "cards arriving", never a blank gap. */
function RestaurantCardSkeleton() {
  return (
    <div className="rv-card rv-card--skeleton" aria-hidden="true">
      <div className="rv-card__photo rv-card__photo--skeleton" />
      <div className="rv-card__caption">
        <span className="rv-skel-line rv-skel-line--name" />
        <span className="rv-skel-line rv-skel-line--meta" />
        <span className="rv-skel-line rv-skel-line--cta" />
      </div>
    </div>
  )
}

function RhomeCardRail({
  title,
  venues,
  loading,
  to,
  section,
}: {
  title: string
  venues: RestaurantVenue[]
  loading?: boolean
  to: string
  section: string
}) {
  const railRef = useRef<HTMLDivElement | null>(null)
  if (!loading && venues.length === 0) return null
  return (
    <RhomeSection
      title={title}
      railRef={railRef}
      action={<Link className="rhome-link" to={to}>View all</Link>}
    >
      {loading
        ? Array.from({ length: 5 }).map((_, index) => <RestaurantCardSkeleton key={index} />)
        : venues.map((venue, index) => (
          <RestaurantCard key={venue.id} venue={venue} section={section} position={index} />
        ))}
    </RhomeSection>
  )
}

type VenueTheme =
  | 'nearby'
  | 'top-rated'
  | 'ghanaian'
  | 'trending'
  | 'waterfront'
  | 'fine-dining'
  | 'brunch'
  | 'date-night'
  | 'seafood'
  | 'budget'
  | 'bars'
  | 'offers'

/**
 * Every rail proves its title.
 *
 * The themed queries are the coarse filter; this matcher is the receipt: a
 * card may only render when its venue really is what the heading promises —
 * the seafood rail shows seafood, grill or barbecue kitchens, the bars rail
 * shows bars and pubs (or venues with a full bar), the budget rail shows
 * price bands 1-2. A venue without the data to prove the claim is left out.
 */
function themeAccepts(theme: VenueTheme, venue: RestaurantVenue, nearbyCity: string | null): boolean {
  const cuisines = (venue.cuisines || []).map((c) => String(c).toLowerCase())
  const amenities = (venue.amenities || []).map((a) => String(a).toLowerCase())
  // The card shows the attributed outside score first and falls back to the
  // Travio mean. The Top Rated receipt uses the same displayed score, otherwise
  // imported Travio review averages (typically 4.1–4.4) hide venues whose card
  // clearly shows a 4.5+ Tripadvisor/Google rating.
  const displayedScore = Math.max(
    venue.external?.rating ?? 0,
    venue.rating ?? 0,
    venue.recentRating ?? 0,
  )
  const score = displayedScore
  switch (theme) {
    case 'nearby':
      // Geolocation rails are bounded by distance instead of a city name.
      return nearbyCity == null
        || String(venue.city || '').toLowerCase() === nearbyCity.toLowerCase()
    case 'top-rated':
      return displayedScore >= 4.5
    case 'ghanaian':
      // Ghanaian kitchens, not "somewhere on the menu": the venue must cook
      // Ghanaian AND be an African/Ghanaian restaurant at heart — a vegetarian
      // café or a Chinese room that also plates jollof does not qualify.
      return cuisines.includes('ghanaian') && ['ghanaian', 'african'].includes(cuisines[0])
    case 'trending':
      // The demand sort is the proof: its top 50 ARE the trending venues.
      return true
    case 'waterfront':
      return amenities.some((a) => a === 'waterfront' || a === 'beach')
    case 'fine-dining':
      return (venue.priceBand ?? 0) >= 3
    case 'brunch':
      // Meal times live on the venue detail, not the list payload; the
      // mealType query is the only place that filter can be proven.
      return true
    case 'date-night':
      return (venue.priceBand ?? 0) >= 3
        && score >= 4.2
        && !amenities.includes('drive-thru')
        && (
          amenities.some((a) => ['private-dining', 'outdoor-seating', 'live-music', 'reservations'].includes(a))
          // Occasion restaurants are also simply well-reviewed ones; a table for
          // two books where everyone else books.
          || (venue.external?.reviewCount ?? 0) >= 40
        )
    case 'seafood':
      return ['seafood', 'grill', 'barbecue'].includes(cuisines[0])
    case 'budget':
      return (venue.priceBand ?? 0) >= 1 && (venue.priceBand ?? 0) <= 2
    case 'bars':
      // A primary bar/pub/wine-bar kitchen, or a venue built around its bar —
      // "serves alcohol" is far too weak (almost every restaurant does).
      return ['bar', 'pub', 'wine bar', 'dining bars'].includes(cuisines[0])
        || amenities.some((a) => ['full-bar', 'jazz-bar', 'sports-bars', 'live-music'].includes(a))
    case 'offers':
      return (venue.offers?.length ?? 0) > 0
    default:
      return true
  }
}

function RestaurantHome() {
  const navigate = useNavigate()
  const facets = useRestaurantFacets()
  const [exploreModal, setExploreModal] = useState<'cuisine' | 'region' | null>(null)
  // Where "Restaurants Near You" measures from, resolved without asking: the
  // traveller's shared position, else the city their network address points
  // at, else the city they pick. Same logic as the places page's "Places
  // Nearby" — there is deliberately no "Use my location" button.
  const near = useNearbyPlace()

  const nearby = useRestaurantVenues(
    near.nearMe
      ? { lat: near.position.lat, lng: near.position.lng, radiusKm: 10, sort: 'rating', limit: 50 }
      : { city: near.city, sort: 'rating', limit: 50 },
  )
  const topRated = useRestaurantVenues({ sort: 'rating', minReviews: 5, limit: 50 })
  const ghanaian = useRestaurantVenues({ cuisine: 'ghanaian', sort: 'rating', limit: 50 })
  const trending = useRestaurantVenues({ sort: 'demand', limit: 50 })
  const waterfront = useRestaurantVenues({
    amenity: ['waterfront', 'beach'],
    sort: 'rating',
    limit: 50,
  })
  const fineDining = useRestaurantVenues({ priceBand: [3, 4], sort: 'rating', limit: 50 })
  const brunch = useRestaurantVenues({
    mealType: ['breakfast', 'brunch'],
    sort: 'rating',
    limit: 50,
  })
  const dateNight = useRestaurantVenues({
    priceBand: [3, 4],
    minRating: 4.3,
    sort: 'reviews',
    limit: 50,
  })
  const seafood = useRestaurantVenues({
    cuisine: ['seafood', 'grill', 'barbecue'],
    sort: 'rating',
    limit: 50,
  })
  const budget = useRestaurantVenues({ priceBand: [1, 2], sort: 'rating', limit: 50 })
  const bars = useRestaurantVenues({
    cuisine: ['bar', 'pub', 'wine bar', 'dining bars'],
    sort: 'rating',
    limit: 50,
  })
  const offers = useRestaurantVenues({ hasOffer: true, sort: 'rating', limit: 50 })

  // First-come-first-served across the page: a venue that already has a card
  // earlier on the page never repeats in a later rail, so the sections read as
  // one curated guide instead of the same top venues twelve times. Each pick
  // also has to pass its theme's receipt, so a rail only shows what its title
  // promises. Order of the picks matches the visual order of the sections.
  const rails = useMemo(() => {
    const seen = new Set<string>()
    const pick = (theme: VenueTheme, query: RailQuery, city: string | null): RestaurantVenue[] => {
      const out: RestaurantVenue[] = []
      for (const venue of railVenues(query)) {
        if (out.length >= 10) break
        if (seen.has(venue.id) || !themeAccepts(theme, venue, city)) continue
        seen.add(venue.id)
        out.push(venue)
      }
      return out
    }
    const specs: { key: string; theme: VenueTheme; query: RailQuery; city: string | null }[] = [
      { key: 'nearby', theme: 'nearby', query: nearby, city: near.nearMe ? null : near.city },
      { key: 'topRated', theme: 'top-rated', query: topRated, city: null },
      { key: 'ghanaian', theme: 'ghanaian', query: ghanaian, city: null },
      { key: 'trending', theme: 'trending', query: trending, city: null },
      { key: 'waterfront', theme: 'waterfront', query: waterfront, city: null },
      { key: 'fineDining', theme: 'fine-dining', query: fineDining, city: null },
      { key: 'brunch', theme: 'brunch', query: brunch, city: null },
      { key: 'dateNight', theme: 'date-night', query: dateNight, city: null },
      { key: 'seafood', theme: 'seafood', query: seafood, city: null },
      { key: 'budget', theme: 'budget', query: budget, city: null },
      { key: 'bars', theme: 'bars', query: bars, city: null },
      { key: 'offers', theme: 'offers', query: offers, city: null },
    ]
    // Assignment order is not display order. Sister themes share venues — a
    // Date Night restaurant is also a Fine Dining one — and letting the broad
    // rails claim first starved the narrow ones (Date Night rendered a single
    // card). Theme-exclusive rails therefore claim their matches first,
    // scarcest pool first, with the budget rail pinned among them; the broad
    // rails (near you, trending, top rated, brunch) fill from what is left.
    const exclusive: VenueTheme[] = ['offers', 'waterfront', 'date-night', 'seafood', 'bars', 'fine-dining', 'ghanaian']
    const poolSize = (spec: { theme: VenueTheme; query: RailQuery; city: string | null }) =>
      railVenues(spec.query).filter((venue) => themeAccepts(spec.theme, venue, spec.city)).length
    const allocation = [
      ...specs.filter((s) => exclusive.includes(s.theme) && s.theme !== 'budget').sort((a, b) => poolSize(a) - poolSize(b)),
      ...specs.filter((s) => s.theme === 'budget'),
      ...specs.filter((s) => !exclusive.includes(s.theme) && s.theme !== 'budget').sort((a, b) => poolSize(a) - poolSize(b)),
    ]
    const picked: Record<string, RestaurantVenue[]> = {}
    for (const spec of allocation) picked[spec.key] = pick(spec.theme, spec.query, spec.city)
    return picked
  }, [near.nearMe, near.city, nearby, topRated, ghanaian, trending, waterfront, fineDining, brunch, dateNight, seafood, budget, bars, offers])

  // The tiles use the store's curated mood imagery first — a venue cover is a
  // photo of one restaurant, not of a cuisine.
  const cuisineTiles: MoodCarouselItem[] = (facets.data?.cuisines ?? []).map((facet) => ({
    key: facet.key,
    label: facet.label,
    count: facet.count,
    image: cuisineImage(facet.key) || facet.image || moodFallbackImage(facet.key),
    href: `/restaurants?cuisine=${encodeURIComponent(facet.key)}`,
  }))

  const regionTiles: MoodCarouselItem[] = (facets.data?.regions ?? []).map((facet) => ({
    key: facet.key,
    label: facet.label,
    count: facet.count,
    image: regionImage(facet.key) || facet.image,
    href: `/restaurants?region=${encodeURIComponent(facet.key)}`,
  }))
  const regionCity = new Map((facets.data?.regions ?? []).map((facet) => [facet.key, facet.city]))
  const cuisineExploreItems: ExploreSidebarItem[] = cuisineTiles.map((tile) => ({
    key: tile.key,
    label: tile.label,
    meta: `${tile.count} restaurant${tile.count === 1 ? '' : 's'}`,
    image: tile.image,
    href: tile.href,
  }))
  const regionExploreItems: ExploreSidebarItem[] = regionTiles.map((tile) => {
    const city = regionCity.get(tile.key)
    return {
      key: tile.key,
      label: tile.label,
      meta: `${city ? `${city} · ` : ''}${tile.count} restaurant${tile.count === 1 ? '' : 's'}`,
      image: tile.image,
      href: tile.href,
    }
  })
  const exploreIsRegion = exploreModal === 'region'
  const exploreFallbackImage = exploreIsRegion
    ? (label: string) => regionImage(label) ?? moodFallbackImage(label)
    : (label: string) => cuisineImage(label) ?? moodFallbackImage(label)

  return (
    <div className="restaurants-page restaurants-page--rhome">
      <SEO
        title="Restaurants in Ghana"
        description="Find restaurants in Ghana by city, cuisine and price. Ratings come from Travio reviews, with outside scores shown separately."
        keywords="Ghana restaurants, where to eat in Ghana, Accra restaurants"
        canonical="https://www.travioghana.com/restaurants"
      />

      <VerticalPageTransition className="vertical-page-content">
        <main className="restaurants-page__main">
          <RestaurantContinueExploringSection />

          <MoodCarousel
            title="Explore by Cuisine"
            items={cuisineTiles.length > 0 ? cuisineTiles : null}
            isLoading={facets.isLoading}
            countLabel={(count) => `${count} restaurant${count === 1 ? '' : 's'}`}
            fallbackImage={(label) => cuisineImage(label) ?? moodFallbackImage(label)}
            onSelect={(item) => navigate(item.href)}
            onViewAllClick={() => setExploreModal('cuisine')}
            embedded
          />

          <RhomeCardRail
            title="Restaurants Near You"
            venues={rails.nearby}
            loading={nearby.isLoading}
            section="nearby"
            to={
              near.nearMe
                ? '/restaurants?sort=rating'
                : `/restaurants?city=${encodeURIComponent(near.city)}`
            }
          />

          <MoodCarousel
            title="Explore Restaurants by Region"
            items={regionTiles.length > 0 ? regionTiles : null}
            isLoading={facets.isLoading}
            countLabel={(count, item) => {
              const city = regionCity.get(item.key)
              return `${city ? `${city} · ` : ''}${count} restaurant${count === 1 ? '' : 's'}`
            }}
            fallbackImage={(label) => regionImage(label) ?? moodFallbackImage(label)}
            onSelect={(item) => navigate(item.href)}
            onViewAllClick={() => setExploreModal('region')}
            embedded
          />

          <RhomeCardRail
            title="Top-Rated Restaurants"
            venues={rails.topRated}
            loading={topRated.isLoading}
            section="top-rated"
            to="/restaurants?sort=rating&minReviews=5"
          />
          <RhomeCardRail
            title="Authentic Ghanaian Restaurants"
            venues={rails.ghanaian}
            loading={ghanaian.isLoading}
            section="ghanaian"
            to="/restaurants?cuisine=ghanaian"
          />
          <RhomeCardRail
            title="Trending Restaurants"
            venues={rails.trending}
            loading={trending.isLoading}
            section="trending"
            to="/restaurants?sort=demand"
          />
          <RhomeCardRail
            title="Rooftop & Waterfront Dining"
            venues={rails.waterfront}
            loading={waterfront.isLoading}
            section="waterfront"
            to="/restaurants?amenity=waterfront,beach"
          />
          <RhomeCardRail
            title="Fine Dining Experiences"
            venues={rails.fineDining}
            loading={fineDining.isLoading}
            section="fine-dining"
            to="/restaurants?priceBand=3,4"
          />
          <RhomeCardRail
            title="Breakfast, Brunch & Cafés"
            venues={rails.brunch}
            loading={brunch.isLoading}
            section="brunch"
            to="/restaurants?mealType=breakfast,brunch"
          />
          <RhomeCardRail
            title="Perfect for Date Night"
            venues={rails.dateNight}
            loading={dateNight.isLoading}
            section="date-night"
            to="/restaurants?priceBand=3,4&minRating=4.3&sort=reviews"
          />
          <RhomeCardRail
            title="Seafood & Grills"
            venues={rails.seafood}
            loading={seafood.isLoading}
            section="seafood"
            to="/restaurants?cuisine=seafood,grill,barbecue"
          />
          <RhomeCardRail
            title="Great Food on a Budget"
            venues={rails.budget}
            loading={budget.isLoading}
            section="budget"
            to="/restaurants?priceBand=1,2"
          />
          <RhomeCardRail
            title="Bars, Lounges & Nightlife"
            venues={rails.bars}
            loading={bars.isLoading}
            section="bars"
            to="/restaurants?cuisine=bar,pub,wine bar,dining bars"
          />
          <RhomeCardRail
            title="Special Offers & Dining Deals"
            venues={rails.offers}
            loading={offers.isLoading}
            section="offers"
            to="/restaurants?section=offers"
          />

          <DinerReviewsRail />

          <section className="rhome-banner">
            <div>
              <h2>Own a restaurant?</h2>
              <p>Introduce your kitchen to diners across Ghana.</p>
            </div>
            <Link className="rhome-banner__cta" to="/restaurants/own">
              List your restaurant →
            </Link>
          </section>

          <aside className="restaurants-note">
            <MapPin size={16} aria-hidden="true" />
            Restaurants are listed once we have verified details. Outside ratings are never mixed
            into the Travio score.
          </aside>
        </main>

        <ExploreSidebarModal
          isOpen={exploreModal !== null}
          onClose={() => setExploreModal(null)}
          title={exploreIsRegion ? 'Explore Restaurants by Region' : 'Explore by Cuisine'}
          subtitle={
            exploreIsRegion
              ? 'Browse every region and find restaurants across Ghana.'
              : 'Browse every cuisine served across Ghana.'
          }
          searchPlaceholder={exploreIsRegion ? 'Search regions or cities...' : 'Search cuisines...'}
          allLabel={exploreIsRegion ? 'All regions' : 'All cuisines'}
          resultSingular={exploreIsRegion ? 'region' : 'cuisine'}
          resultPlural={exploreIsRegion ? 'regions' : 'cuisines'}
          emptyText={exploreIsRegion ? 'No regions match your search.' : 'No cuisines match your search.'}
          items={exploreIsRegion ? regionExploreItems : cuisineExploreItems}
          fallbackImage={exploreFallbackImage}
        />

        <Footer />
      </VerticalPageTransition>
    </div>
  )
}

type ActiveChip = { key: string; label: string; value?: string }

function activeChips(filters: RestaurantVenueFilters): ActiveChip[] {
  const chips: ActiveChip[] = []
  if (filters.q) chips.push({ key: 'q', label: `Search: ${filters.q}` })
  if (filters.place) chips.push({ key: 'place', label: `Near ${filters.place}` })
  if (filters.city) chips.push({ key: 'city', label: filters.city })
  if (filters.cuisine) chips.push({ key: 'cuisine', label: displayLabel(String(filters.cuisine)) })
  if (filters.dietary) {
    for (const item of filters.dietary) chips.push({ key: 'dietary', label: displayLabel(item), value: item })
  }
  if (filters.priceBand) {
    const band = PRICE_BANDS.find((option) => option.value === String(filters.priceBand))
    chips.push({ key: 'priceBand', label: band?.label ?? `Price ${filters.priceBand}` })
  }
  if (filters.minRating) chips.push({ key: 'minRating', label: `${filters.minRating} and up` })
  if (filters.minReviews) chips.push({ key: 'minReviews', label: `${filters.minReviews}+ reviews` })
  if (filters.featured) chips.push({ key: 'featured', label: 'Featured' })
  if (filters.highDemand) chips.push({ key: 'highDemand', label: 'Likely to book out' })
  if (filters.hasOffer) chips.push({ key: 'hasOffer', label: 'Special offers' })
  return chips
}

function RestaurantResults() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const filters = useMemo(() => buildFilters(searchParams), [searchParams])
  const chips = useMemo(() => activeChips(filters), [filters])
  const { setLocation, resetLocation } = useLocationSearch()
  const { data, isPending, isError, error, refetch } = useRestaurantVenuePage(filters)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const sectionParam = searchParams.get('section')
  const section = isRestaurantHomepageSection(sectionParam) ? sectionParam : null
  const sectionIds = useRestaurantSectionIds(section, {
    city: filters.city,
    lat: filters.lat,
    lng: filters.lng,
  })

  const allVenues = useMemo(() => data?.venues ?? [], [data])
  const venues = useMemo(() => {
    if (!section || !sectionIds.data) return allVenues
    const byId = new Map(allVenues.map((venue) => [venue.id, venue]))
    return sectionIds.data
      .map((id) => byId.get(id))
      .filter((venue): venue is RestaurantVenue => venue != null)
  }, [allVenues, section, sectionIds.data])
  const dietary = filters.dietary ?? []

  const totalPages = Math.max(1, data?.pagination?.totalPages ?? 1)
  const currentPage = Math.min(Math.max(filters.page ?? 1, 1), totalPages)
  const hasPrevPage = currentPage > 1
  const hasNextPage = currentPage < totalPages

  const returnToResultsTop = () => {
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    headingRef.current?.focus({ preventScroll: true })
  }

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return
    const next = new URLSearchParams(searchParams)
    next.set('page', String(page))
    setSearchParams(next, { replace: true })
    returnToResultsTop()
  }

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    next.delete('cursor')
    next.delete('page')
    setSearchParams(next, { replace: true })
  }

  const clearFilters = () => {
    const next = new URLSearchParams()
    next.set('view', 'all')
    if (filters.sort) next.set('sort', filters.sort)
    setSearchParams(next, { replace: true })
    setMobileFiltersOpen(false)
    resetLocation()
  }

  const removeChip = (chip: ActiveChip) => {
    if (chip.key === 'dietary') {
      const remaining = dietary.filter((item) => item !== chip.value)
      updateParams({ dietary: remaining.length ? remaining.join(',') : null })
      return
    }
    if (chip.key === 'place') {
      updateParams({ place: null, lat: null, lng: null, radiusKm: null })
      resetLocation()
      return
    }
    if (chip.key === 'city') {
      updateParams({ city: null })
      resetLocation()
      return
    }
    updateParams({ [chip.key]: null })
  }

  // A search field holds one scope. Applying a place replaces whatever text or
  // city scope was applied before, so "Search: accra" and "Near Accra" can no
  // longer stack as two chips for the same intent.
  const choosePlace = (place: RestaurantPlaceSuggestion) => {
    updateParams({
      q: null,
      city: null,
      place: null,
      lat: null,
      lng: null,
      radiusKm: null,
      ...restaurantPlacePatch(place),
    })
    setLocation(place.name)
  }

  const applyQuery = (raw: string) => {
    const value = raw.trim()
    updateParams({
      q: value || null,
      place: null,
      lat: null,
      lng: null,
      radiusKm: null,
    })
    trackRestaurantSearch(value, filters.city, filters.cuisine ? String(filters.cuisine) : undefined)
  }

  const clearSearch = () => {
    updateParams({
      q: null,
      city: null,
      place: null,
      lat: null,
      lng: null,
      radiusKm: null,
    })
    if (filters.place || filters.city) resetLocation()
  }

  const chooseCity = (city: string) => {
    updateParams({ city, place: null, lat: null, lng: null, radiusKm: null })
    setLocation(city)
  }

  const chooseAllCities = () => {
    updateParams({ city: null, place: null, lat: null, lng: null, radiusKm: null })
    resetLocation()
  }

  // A shared /restaurants?place=… or ?city=… link must restore the same
  // location history that picking the place inside the page would. GPS
  // ("My location") is not a named place, so it never creates an entry.
  const urlLocation =
    filters.place && filters.place !== 'My location'
      ? filters.place
      : (filters.city ?? null)

  useEffect(() => {
    if (urlLocation) setLocation(urlLocation)
  }, [urlLocation, setLocation])

  const toggleDietary = (value: string, checked: boolean) => {
    const next = new Set(dietary)
    if (checked) next.add(value)
    else next.delete(value)
    updateParams({ dietary: next.size ? [...next].join(',') : null })
  }

  // The heading follows the scope the visitor actually applied. It used to be
  // hardcoded, so a search for "accra" still said "Restaurants in Ghana" while
  // the count underneath said "near Accra".
  const nearLabel = filters.place === 'My location' ? 'you' : filters.place
  const resultsHeading = filters.place
    ? `Restaurants near ${nearLabel}`
    : filters.city
      ? `Restaurants in ${filters.city}`
      : filters.q
        ? `Restaurants matching “${filters.q}”`
        : 'Restaurants in Ghana'
  const scopeLabel = filters.place
    ? ` near ${nearLabel}`
    : filters.city
      ? ` in ${filters.city}`
      : filters.q
        ? ` matching “${filters.q}”`
        : ''
  const scopeName =
    filters.place && filters.place !== 'My location' ? filters.place : filters.city
  const seoDescription = scopeName
    ? `Find restaurants in ${scopeName} by cuisine, price and dietary needs. Ratings come from Travio reviews.`
    : filters.q
      ? `Restaurants matching “${filters.q}” in Ghana, filtered by city, cuisine and price. Ratings come from Travio reviews.`
      : 'Filter Ghana restaurants by city, cuisine, price, rating and dietary needs. Ratings come from Travio reviews.'

  return (
    <div className="restaurants-page restaurants-page--results">
      <SEO
        title={resultsHeading}
        description={seoDescription}
        keywords="Ghana restaurants, Accra restaurants, restaurants by cuisine"
        canonical="https://www.travioghana.com/restaurants"
      />

      <VerticalPageTransition className="vertical-page-content">
      <main className="restaurants-page__main">
        <BrowseResultsHeader vertical="restaurants" />

        <div className="rh-results-heading">
          <div>
            <h1 ref={headingRef} tabIndex={-1}>{resultsHeading}</h1>
            <p>Narrow the list by city, cuisine, price and what diners reported.</p>
          </div>
          <div className="rh-results-toolbar">
            <label className="rh-sort">
              <span>Sort by</span>
              <select
                value={filters.sort ?? 'rating'}
                onChange={(event) => updateParams({ sort: event.target.value || null })}
              >
                {SORTS.map((sort) => (
                  <option key={sort.value} value={sort.value}>
                    {sort.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              className="rh-mobile-filter-toggle"
              type="button"
              aria-expanded={mobileFiltersOpen}
              onClick={() => setMobileFiltersOpen((open) => !open)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              {mobileFiltersOpen ? 'Hide filters' : 'Show filters'}
              {chips.length > 0 && <span>{chips.length}</span>}
            </button>
          </div>
        </div>

        {chips.length > 0 && (
          <div className="rh-active-filters" aria-label="Active filters">
            {chips.map((chip) => (
              <button
                key={`${chip.key}-${chip.value ?? chip.label}`}
                type="button"
                onClick={() => removeChip(chip)}
                aria-label={`Remove ${chip.label} filter`}
              >
                {chip.label}
                <span aria-hidden="true">×</span>
              </button>
            ))}
            <button className="rh-active-filters__clear" type="button" onClick={clearFilters}>
              Clear all
            </button>
          </div>
        )}

        <div className="rh-results-layout">
          <aside
            className={`rh-filters${mobileFiltersOpen ? ' rh-filters--open' : ''}`}
            aria-label="Restaurant filters"
            data-lenis-prevent
          >
            <div className="rh-filters__head">
              <h2>Filters</h2>
              {chips.length > 0 && (
                <button type="button" onClick={clearFilters}>
                  Clear all
                </button>
              )}
            </div>

            <RestaurantSearchField
              appliedValue={filters.q || filters.place || filters.city || ''}
              clearable={Boolean(filters.q || filters.place || filters.city)}
              onApplyQuery={applyQuery}
              onApplyPlace={choosePlace}
              onClear={clearSearch}
            />

            <fieldset className="rh-filter-group">
              <legend>City</legend>
              <label>
                <input
                  type="radio"
                  name="city"
                  checked={!filters.city}
                  onChange={chooseAllCities}
                />
                All cities
              </label>
              {CITIES.map((city) => (
                <label key={city}>
                  <input
                    type="radio"
                    name="city"
                    checked={filters.city === city}
                    onChange={() => chooseCity(city)}
                  />
                  {city}
                </label>
              ))}
            </fieldset>

            <fieldset className="rh-filter-group">
              <legend>Cuisine</legend>
              <label>
                <input
                  type="radio"
                  name="cuisine"
                  checked={!filters.cuisine}
                  onChange={() => updateParams({ cuisine: null })}
                />
                Any cuisine
              </label>
              {CUISINES.map(({ label }) => (
                <label key={label}>
                  <input
                    type="radio"
                    name="cuisine"
                    checked={filters.cuisine === label.toLowerCase()}
                    onChange={() => updateParams({ cuisine: label.toLowerCase() })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            <fieldset className="rh-filter-group">
              <legend>Price</legend>
              <label>
                <input
                  type="radio"
                  name="priceBand"
                  checked={!filters.priceBand}
                  onChange={() => updateParams({ priceBand: null })}
                />
                Any price
              </label>
              {PRICE_BANDS.map((band) => (
                <label key={band.value}>
                  <input
                    type="radio"
                    name="priceBand"
                    checked={filters.priceBand?.toString() === band.value}
                    onChange={() => updateParams({ priceBand: band.value })}
                  />
                  {band.label}
                </label>
              ))}
            </fieldset>

            <fieldset className="rh-filter-group">
              <legend>Travio rating</legend>
              <label>
                <input
                  type="radio"
                  name="minRating"
                  checked={!filters.minRating}
                  onChange={() => updateParams({ minRating: null })}
                />
                Any rating
              </label>
              {MIN_RATINGS.map((rating) => (
                <label key={rating.value}>
                  <input
                    type="radio"
                    name="minRating"
                    checked={filters.minRating?.toString() === rating.value}
                    onChange={() => updateParams({ minRating: rating.value })}
                  />
                  {rating.label}
                </label>
              ))}
            </fieldset>

            <fieldset className="rh-filter-group">
              <legend>Dietary needs</legend>
              {DIETARY.map((item) => (
                <label key={item}>
                  <input
                    type="checkbox"
                    checked={dietary.includes(item)}
                    onChange={(event) => toggleDietary(item, event.target.checked)}
                  />
                  {displayLabel(item)}
                </label>
              ))}
            </fieldset>

            <fieldset className="rh-filter-group">
              <legend>Minimum reviews</legend>
              <label>
                <input
                  type="radio"
                  name="minReviews"
                  checked={!filters.minReviews}
                  onChange={() => updateParams({ minReviews: null })}
                />
                Any number
              </label>
              {MIN_REVIEWS.map((count) => (
                <label key={count.value}>
                  <input
                    type="radio"
                    name="minReviews"
                    checked={filters.minReviews?.toString() === count.value}
                    onChange={() => updateParams({ minReviews: count.value })}
                  />
                  {count.label}
                </label>
              ))}
            </fieldset>

            <fieldset className="rh-filter-group">
              <legend>Listing</legend>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(filters.featured)}
                  onChange={(event) => updateParams({ featured: event.target.checked ? 'true' : null })}
                />
                Featured restaurants
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(filters.highDemand)}
                  onChange={(event) =>
                    updateParams({ highDemand: event.target.checked ? 'true' : null })
                  }
                />
                Likely to book out
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(filters.hasOffer)}
                  onChange={(event) => updateParams({ hasOffer: event.target.checked ? 'true' : null })}
                />
                Special offers
              </label>
            </fieldset>
          </aside>

          <section className="rh-results-results" aria-live="polite">
            {isPending && (
              <>
                <p className="restaurants-count">Loading restaurants…</p>
                <div className="restaurants-grid">
                  {Array.from({ length: 6 }, (_, index) => (
                    <div key={index} className="restaurant-skeleton" />
                  ))}
                </div>
              </>
            )}

            {isError && (
              <div className="restaurants-state">
                <h2>We could not load restaurants</h2>
                <p>{error instanceof Error ? error.message : 'Check your connection and try again.'}</p>
                <button type="button" onClick={() => void refetch()}>
                  Try again
                </button>
              </div>
            )}

            {!isPending && !isError && venues.length === 0 && (
              <div className="restaurants-state">
                <h2>No restaurants match yet</h2>
                <p>Try another city or clear your filters.</p>
                <div className="restaurants-state__actions">
                  {chips.length > 0 && (
                    <button type="button" onClick={clearFilters}>
                      Clear filters
                    </button>
                  )}
                  <Link to="/">Browse tours and activities</Link>
                </div>
              </div>
            )}

            {!isPending && !isError && venues.length > 0 && (
              <>
                <p className="restaurants-count">
                  Showing {venues.length}
                  {data?.pagination?.total != null && !section
                    ? ` of ${data.pagination.total}`
                    : ''}{' '}
                  {(data?.pagination?.total ?? venues.length) === 1 ? 'place' : 'places'}
                  {scopeLabel}
                </p>
                <div className="restaurants-grid">
                  {venues.map((venue, index) => (
                    <RestaurantCard
                      key={venue.id}
                      venue={venue}
                      section={section ?? 'restaurant'}
                      position={index}
                    />
                  ))}
                </div>
                {(hasNextPage || hasPrevPage) && !section && (
                  <div className="restaurants-pagination">
                    <div className="pagination-controls">
                      <button
                        className="all-tours-load-btn"
                        type="button"
                        onClick={() => goToPage(currentPage - 1)}
                        disabled={!hasPrevPage}
                        style={{ opacity: hasPrevPage ? 1 : 0.4 }}
                      >
                        <ChevronLeft size={14} />
                        {t('allTours.prev', { defaultValue: 'Previous' })}
                      </button>
                      <span className="pagination-indicator" aria-live="polite">
                        {t('allTours.pageOf', {
                          page: currentPage,
                          total: totalPages,
                          defaultValue: 'Page {{page}} of {{total}}',
                        })}
                      </span>
                      <button
                        className="all-tours-load-btn"
                        type="button"
                        onClick={() => goToPage(currentPage + 1)}
                        disabled={!hasNextPage}
                        style={{ opacity: hasNextPage ? 1 : 0.4 }}
                      >
                        {t('allTours.next', { defaultValue: 'Next' })}
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <aside className="restaurants-note">
          <MapPin size={16} aria-hidden="true" />
          Restaurants are listed once we have verified details. Outside ratings are never mixed
          into the Travio score.
        </aside>
      </main>

      <Footer />
      </VerticalPageTransition>
    </div>
  )
}

export default function RestaurantsPage() {
  const [searchParams] = useSearchParams()
  return Array.from(searchParams.keys()).length > 0 ? <RestaurantResults /> : <RestaurantHome />
}
