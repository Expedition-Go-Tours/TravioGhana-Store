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
import VerticalSwitch from '../components/VerticalSwitch'
import RestaurantCard from '../components/RestaurantCard'
import RestaurantHistorySections from '../components/RestaurantHistorySections'
import RestaurantContinuePlanningCard from '../components/RestaurantContinuePlanningCard'
import RestaurantMoodSection from '../components/RestaurantMoodSection'
import RestaurantContinuePlanningMobileCard from '../components/RestaurantContinuePlanningMobileCard'
import {
  useRestaurantVenueHistoryQueries,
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
import { useRestaurantViewHistory } from '../context/RestaurantViewHistoryContext'
import {
  isRestaurantHomepageSection,
  useLikelyToBookOutRestaurants,
  useRecommendedRestaurants,
  useRestaurantSectionIds,
  useSpecialOfferRestaurants,
} from '../hooks/useRestaurantHomepage'
import { trackRestaurantSearch } from '../lib/analytics'
import {
  RESTAURANT_CITIES,
  resolveRestaurantSearch,
  restaurantPlacePatch,
} from '../lib/restaurantScope'
import {
  useRecentRestaurantReviews,
  type RecentRestaurantReview,
} from '../hooks/useRecentRestaurantReviews'
import useMediaQuery from '../hooks/useMediaQuery'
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
    cuisine: params.get('cuisine')?.trim().toLowerCase() || undefined,
    dietary: parseDietary(params.get('dietary')),
    priceBand: optionalNumber(params.get('priceBand')),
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

function RestaurantRail({
  title,
  description,
  query,
  venues: directVenues,
  section,
  to,
  action,
  hideWhenEmpty = false,
  showSeeAll = true,
  hideArrowsWhenNoOverflow = false,
  cardVariant = 'standard',
  emptyMessage = 'No restaurants here yet. New places are added as we verify them.',
}: {
  title: string
  description?: string
  query?: RailQuery
  venues?: RestaurantVenue[]
  section: string
  to: string
  action?: ReactNode
  hideWhenEmpty?: boolean
  showSeeAll?: boolean
  hideArrowsWhenNoOverflow?: boolean
  cardVariant?: 'standard' | 'continue-planning'
  emptyMessage?: string
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const [hasOverflow, setHasOverflow] = useState(false)
  const reduceMotion = useReducedMotion()
  // Tours switch from the horizontal Continue Planning card to the compact
  // vertical card at 768px. Match that responsive behavior for restaurants.
  const isMobile = useMediaQuery('(max-width: 768px)')
  const isContinuePlanning = cardVariant === 'continue-planning'
  const useHorizontalCpCard = isContinuePlanning && !isMobile
  const useMobileCpCard = isContinuePlanning && isMobile
  const venues = directVenues ?? (query ? railVenues(query) : [])
  const isPending = query?.isPending ?? false
  const isError = query?.isError ?? false
  const showRail = !isPending && !isError && venues.length > 0
  const hideRail = hideWhenEmpty && !isPending && (isError || venues.length === 0)

  const measureStep = useCallback(() => {
    const el = scrollRef.current
    const first = el?.querySelector<HTMLElement>('.rh-home-card-wrap')
    if (!el || !first) return 0
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
    return first.getBoundingClientRect().width + gap
  }, [])

  const updateArrows = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setHasOverflow(maxScroll > 1)
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft < maxScroll - 2)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateArrows()
    el.addEventListener('scroll', updateArrows, { passive: true })
    window.addEventListener('resize', updateArrows)
    return () => {
      el.removeEventListener('scroll', updateArrows)
      window.removeEventListener('resize', updateArrows)
    }
  }, [showRail, hideRail, updateArrows])

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    const step = measureStep() * 3 || el.clientWidth * 0.8
    el.scrollBy({ left: direction === 'left' ? -step : step, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  if (hideRail) return null

  const railClass = useHorizontalCpCard ? ' rh-home-rail--continue-planning' : ''

  return (
    <section className={`rh-home-section${isContinuePlanning ? ' rh-home-section--continue-planning' : ''}`}>
      <div className="rh-section-head">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <div className="rh-section-head__actions">
          {action}
          {(!hideArrowsWhenNoOverflow || hasOverflow) &&
            !(isContinuePlanning && isMobile) && (
            <div className="rh-rail-arrows">
              <button
                type="button"
                className={`rh-rail-arrow${!canScrollLeft ? ' muted' : ''}`}
                onClick={() => scroll('left')}
                aria-label={`Scroll ${title} left`}
                disabled={!canScrollLeft}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`rh-rail-arrow${!canScrollRight ? ' muted' : ''}`}
                onClick={() => scroll('right')}
                aria-label={`Scroll ${title} right`}
                disabled={!canScrollRight}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          )}
          {showSeeAll && <Link to={to}>See all</Link>}
        </div>
      </div>

      {isPending && (
        <div className={`rh-home-rail${railClass}`} aria-label={`Loading ${title}`}>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="rh-home-card-wrap">
              <div className="restaurant-skeleton" />
            </div>
          ))}
        </div>
      )}

      {isError && (
        <div className="rh-home-rail-message">
          <p>We could not load these restaurants right now.</p>
          <button type="button" onClick={() => void query?.refetch()}>
            Try again
          </button>
        </div>
      )}

      {!isPending && !isError && venues.length === 0 && (
        <div className="rh-home-rail-message">
          <p>{emptyMessage}</p>
          <Link to={to}>Browse all restaurants</Link>
        </div>
      )}

      {showRail && (
        <div className="rh-rail-clip">
          <div className={`rh-home-rail${railClass}`} ref={scrollRef} aria-label={title}>
            {venues.map((venue, index) => (
              <div key={venue.id} className="rh-home-card-wrap">
                {useHorizontalCpCard ? (
                  <RestaurantContinuePlanningCard
                    venue={venue}
                    section={section}
                    position={index}
                  />
                ) : useMobileCpCard ? (
                  <RestaurantContinuePlanningMobileCard
                    venue={venue}
                    section={section}
                    position={index}
                  />
                ) : (
                  <RestaurantCard
                    venue={venue}
                    section={section}
                    position={index}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

/**
 * Restaurant counterpart to the tours search-history rails. The copy and
 * two-rail limit mirror the tours section exactly; only the cards come from
 * the restaurant catalogue.
 */
function RestaurantPreviousSearchRail({
  location,
  title,
  note,
  query,
}: {
  location: string
  title: string
  note: string
  query: RestaurantVenueHistoryQuery
}) {
  const to = `/restaurants?q=${encodeURIComponent(location)}`

  return (
    <RestaurantRail
      title={title}
      description={note}
      query={query}
      section="previous-search"
      to={to}
      hideWhenEmpty
    />
  )
}

function RestaurantPreviousSearchSections() {
  const { t } = useTranslation()
  const { hasActiveSearch, previousLocations } = useLocationSearch()
  const locations = useMemo(
    () => (hasActiveSearch ? previousLocations.slice(0, 2) : []),
    [hasActiveSearch, previousLocations],
  )
  const queries = useRestaurantVenueHistoryQueries(locations)

  // Keep loading rails visible, but drop any resolved search with no venues.
  // When every candidate is empty, the whole divider disappears too.
  const rails = locations
    .map((location, index) => ({ location, query: queries[index] }))
    .filter(({ query }) => query.isPending || railVenues(query).length > 0)

  if (rails.length === 0) return null

  return (
    <div className="previous-search">
      {rails.map(({ location, query }, index) => (
        <RestaurantPreviousSearchRail
          key={location}
          location={location}
          query={query}
          title={
            index === 0
              ? t('sections.continueSearchIn', {
                  location,
                  defaultValue: 'Continue your search in {{location}}',
                })
              : t('sections.previouslySearchedIn', {
                  location,
                  defaultValue: 'Previously searched in {{location}}',
                })
          }
          note={
            index === 0
              ? t('sections.pickUpWhereYouLeftOff', { defaultValue: 'Pick up where you left off.' })
              : t('sections.earlierDestinationSearch', {
                  defaultValue: 'Your earlier destination search.',
                })
          }
        />
      ))}
    </div>
  )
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
  // Touch users swipe the rail themselves; auto-advancing fights their scroll.
  const isMobile = useMediaQuery('(max-width: 1023px)')
  const reduceMotion = useReducedMotion()
  const isHovering = useRef(false)
  const autoScrollTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const query = useRecentRestaurantReviews()
  const reviews = useMemo(
    () => query.data?.pages.flatMap((page) => page.reviews) ?? [],
    [query.data],
  )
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
      if (setWidth > 0) {
        if (el.scrollLeft <= 1) el.scrollLeft += setWidth
        else if (el.scrollLeft >= setWidth * 2) el.scrollLeft -= setWidth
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
      if (!el || isHovering.current) return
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
    if (isMobile || reduceMotion || !sectionVisible || !pageVisible || reviews.length === 0) {
      stopAutoScroll()
      return
    }
    startAutoScroll()
    return () => stopAutoScroll()
  }, [isMobile, reduceMotion, sectionVisible, pageVisible, reviews, startAutoScroll, stopAutoScroll])

  return (
    <section className="rh-diner-reviews-section" ref={sectionRef}>
      <div className="rh-diner-reviews-container">
        <div className="rh-diner-reviews-viewport">
          <SectionHeading
            title="What Diners Are Saying"
            subtitle="Recent reviews from people who ate and reviewed on Travio."
            viewAllLink="/restaurants?sort=reviews"
            viewAllChevron
            onScrollLeft={() => scroll('left')}
            onScrollRight={() => scroll('right')}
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
              onMouseEnter={() => { isHovering.current = true }}
              onMouseLeave={() => { isHovering.current = false }}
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

function useNearbyLocation() {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [failed, setFailed] = useState(false)

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setFailed(true)
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords: position }) => {
        setCoords({ lat: position.latitude, lng: position.longitude })
        setLocating(false)
        setFailed(false)
      },
      () => {
        setFailed(true)
        setLocating(false)
      },
      { maximumAge: 600_000, timeout: 8_000 },
    )
  }

  return { coords, locating, failed, requestLocation }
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
  onUseLocation,
  locating,
  locationFailed,
}: {
  appliedValue: string
  clearable: boolean
  onApplyQuery: (value: string) => void
  onApplyPlace: (place: RestaurantPlaceSuggestion) => void
  onClear: () => void
  onUseLocation: () => void
  locating: boolean
  locationFailed: boolean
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

      <button
        className="rh-search-field__geo"
        type="button"
        disabled={locating}
        onClick={() => {
          close()
          onUseLocation()
        }}
      >
        {locating ? 'Locating…' : 'Use my location'}
      </button>
      {locationFailed && <p>Location unavailable — choose a city or place above.</p>}
    </div>
  )
}

function RestaurantContinuePlanningSection() {
  const { viewedRestaurants } = useRestaurantViewHistory()

  if (viewedRestaurants.length === 0) return null

  return (
    <RestaurantRail
      title="Recently Explored"
      venues={viewedRestaurants}
      section="continue-planning"
      to="/restaurants"
      showSeeAll={false}
      hideArrowsWhenNoOverflow
      cardVariant="continue-planning"
    />
  )
}

function RestaurantHome() {
  const recommended = useRecommendedRestaurants()
  const popular = useRestaurantVenues({ sort: 'reviews' })
  const topRated = useRestaurantVenues({ sort: 'rating' })
  const highDemand = useLikelyToBookOutRestaurants()
  const offers = useSpecialOfferRestaurants()
  const newest = useRestaurantVenues({ sort: 'newest' })
  const { coords, locating, requestLocation } = useNearbyLocation()
  const nearby = useRestaurantVenues(
    coords
      ? { lat: coords.lat, lng: coords.lng, radiusKm: 10, sort: 'rating' }
      : { city: 'Accra', sort: 'rating' },
  )

  return (
    <div className="restaurants-page restaurants-page--hero">
      <SEO
        title="Restaurants in Ghana"
        description="Find restaurants in Ghana by city, cuisine and price. Ratings come from Travio reviews, with outside scores shown separately."
        keywords="Ghana restaurants, where to eat in Ghana, Accra restaurants"
        canonical="https://www.travioghana.com/restaurants"
      />


      <VerticalPageTransition className="vertical-page-content">
      <main className="restaurants-page__main">
        <RestaurantContinuePlanningSection />

        <RestaurantHistorySections />

        <RestaurantMoodSection />

        <RestaurantRail
          title="Recommended For You"
          query={recommended}
          section="recommended"
          to="/restaurants?section=recommended"
        />

        <RestaurantRail
          title="Popular Restaurants"
          query={popular}
          section="popular"
          to="/restaurants?sort=reviews"
        />

        <RestaurantRail
          title="Top Rated"
          query={topRated}
          section="top-rated"
          to="/restaurants?sort=rating"
        />

        <RestaurantRail
          title="Likely To Book Out"
          query={highDemand}
          section="likely-to-book-out"
          to="/restaurants?section=likely-to-book-out"
        />

        <RestaurantRail
          title="Special Offers"
          query={offers}
          section="offers"
          to="/restaurants?section=offers"
        />

        <RestaurantRail
          title="New Listings"
          query={newest}
          section="new-listings"
          to="/restaurants?sort=newest"
        />

        <RestaurantRail
          title={coords ? 'Top Restaurants Nearby' : 'Top Restaurants in Accra'}
          query={nearby}
          section="nearby"
          to={coords ? '/restaurants?sort=rating' : '/restaurants?city=Accra'}
          action={
            <button
              className="rh-nearby-button"
              type="button"
              disabled={locating}
              onClick={requestLocation}
            >
              {locating ? 'Locating…' : 'Use my location'}
            </button>
          }
        />

        <DinerReviewsRail />

        <RestaurantPreviousSearchSections />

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

type ActiveChip = { key: string; label: string; value?: string }

function activeChips(filters: RestaurantVenueFilters): ActiveChip[] {
  const chips: ActiveChip[] = []
  if (filters.q) chips.push({ key: 'q', label: `Search: ${filters.q}` })
  if (filters.place) chips.push({ key: 'place', label: `Near ${filters.place}` })
  if (filters.city) chips.push({ key: 'city', label: filters.city })
  if (filters.cuisine) chips.push({ key: 'cuisine', label: displayLabel(filters.cuisine) })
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
  const { coords, locating, failed, requestLocation } = useNearbyLocation()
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
    next.delete('section')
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
    trackRestaurantSearch(value, filters.city, filters.cuisine)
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

  useEffect(() => {
    if (!coords) return
    updateParams({
      q: null,
      city: null,
      place: 'My location',
      lat: String(coords.lat),
      lng: String(coords.lng),
      radiusKm: '10',
    })
    // Geolocation is a one-off user action; re-running on every render would
    // repeatedly rewrite the same URL. The URL supplies the displayed value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords?.lat, coords?.lng])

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

      <main className="restaurants-page__main">
        <nav className="rh-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Restaurants</span>
        </nav>

        <div className="rh-results-switch">
          <VerticalSwitch />
        </div>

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
              onUseLocation={requestLocation}
              locating={locating}
              locationFailed={failed}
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
    </div>
  )
}

export default function RestaurantsPage() {
  const [searchParams] = useSearchParams()
  return Array.from(searchParams.keys()).length > 0 ? <RestaurantResults /> : <RestaurantHome />
}
