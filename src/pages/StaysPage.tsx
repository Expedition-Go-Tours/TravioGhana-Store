import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import SEO from '../components/SEO'
import Footer from '../components/Footer'
import VerticalPageTransition from '../components/VerticalPageTransition'
import SectionHeading from '../components/SectionHeading'
import MountOnView from '../components/MountOnView'
import BundledImage from '../components/shared/BundledImage'
import OptimizedImage from '../components/shared/OptimizedImage'
import StayCard, { type StayCardBadge } from '../components/StayCard'
import StayContinuePlanningSection from '../components/StayContinuePlanningSection'
import {
  STAYS,
  STAYS_BY_ID,
  STAY_CATEGORIES,
  STAY_REVIEWS,
  type Stay,
} from '../data/stays'
import { useStays } from '../hooks/useStays'
import { buildStaySearchHref, hasStaySearchParams, newestStaysFirst } from '../lib/staysScope'
import { bookingThumbnailForStay } from '../lib/stayBookingMatch'
import StayResults from './stays/StayResults'
import './StaysPage.css'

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
              <BundledImage
                src={category.image}
                alt=""
                width={1200}
                height={800}
                sizes="(max-width: 640px) 220px, 240px"
                loading="lazy"
                decoding="async"
              />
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
              <OptimizedImage
                src={stay.coverPhoto ?? bookingThumbnailForStay(stay) ?? stay.photos[0]}
                alt=""
                width={40}
                height={40}
                fit="crop"
                gravity="auto"
                quality="auto:eco"
                intrinsicWidth={1200}
                sizes="40px"
                loading="lazy"
              />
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
  const allStays = useStays({})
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
          <MountOnView>
            <StayRail title="Popular Stays" stays={popular} to="/stays?sort=rating" />
          </MountOnView>
          <MountOnView>
            <StayRail title="Top Rated" stays={topRated} to="/stays?sort=rating" />
          </MountOnView>
          <MountOnView>
            <StayRail
              title="Likely To Sell Out"
              stays={urgent}
              to="/stays?sort=rating"
              badgeFor={(_, index) => (index < 5 ? 'urgent' : undefined)}
            />
          </MountOnView>
          <MountOnView>
            <StayRail
              title="Special Offers"
              stays={offers}
              to="/stays?sort=price-asc"
              badgeFor={(_, index) => (index < 5 ? 'offer' : undefined)}
            />
          </MountOnView>
          <MountOnView>
            <StayRail title="New Listings" stays={newest} to="/stays?sort=newest" />
          </MountOnView>
          <MountOnView>
            <StayRail
              title="Top Stays Nearby"
              stays={nearby}
              to="/stays?place=Accra"
            />
          </MountOnView>

          <MountOnView>
            <StayReviewsRail />
          </MountOnView>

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

export default function StaysPage() {
  const [params] = useSearchParams()
  const isResults = useMemo(() => hasStaySearchParams(params), [params])
  return isResults ? <StayResults /> : <StayHome />
}
