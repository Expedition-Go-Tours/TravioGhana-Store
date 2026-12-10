import { useState } from 'react'
import {
  BedDouble,
  Building2,
  BrushCleaning,
  ChevronDown,
  ExternalLink,
  MapPin,
  MessageSquare,
  Star,
  Users,
  Wallet,
} from 'lucide-react'
import type { StayReview } from '../../data/stays'
import type { StayCategoryScore } from '../../lib/stayDetail'
import type { StayDetailView } from '../../lib/stayDetailView'
import { useStayGoogleReviews } from '../../hooks/useStayGoogleReviews'
import StayGuestLoved from './StayGuestLoved'
import './StayReviewsSection.css'

function CategoryIcon({ label }: { label: string }) {
  const value = label.toLowerCase()
  const props = { size: 15, strokeWidth: 2.2, 'aria-hidden': true as const }

  if (/staff/.test(value)) return <Users {...props} />
  if (/facilit/.test(value)) return <Building2 {...props} />
  if (/clean/.test(value)) return <BrushCleaning {...props} />
  if (/comfort/.test(value)) return <BedDouble {...props} />
  if (/value|money/.test(value)) return <Wallet {...props} />
  if (/location/.test(value)) return <MapPin {...props} />
  return <Star {...props} />
}

function reviewScoreLabel(score: number, scale: 5 | 10): string {
  if (scale === 10) {
    if (score >= 9) return 'Exceptional'
    if (score >= 8) return 'Very good'
    if (score >= 7) return 'Good'
    return 'Guest score'
  }
  if (score >= 4.8) return 'Exceptional'
  if (score >= 4.5) return 'Excellent'
  if (score >= 4) return 'Very good'
  return 'Guest score'
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function ReviewCard({ review }: { review: StayReview }) {
  const [expanded, setExpanded] = useState(false)
  const isLong = review.body.length > 170

  return (
    <article className="sd-review-card">
      <div className="sd-review-card-head">
        <span className="sd-review-avatar" aria-hidden="true">
          {initials(review.author)}
        </span>
        <div>
          <b>{review.author}</b>
          <span>{review.date}</span>
        </div>
        <span className="sd-review-source">{review.source}</span>
      </div>
      <div className="sd-review-stars" aria-label={`${review.rating} out of 5`}>
        {Array.from({ length: 5 }, (_, index) => (
          <Star
            key={index}
            size={13}
            strokeWidth={1.8}
            fill={index < review.rating ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        ))}
      </div>
      <h3>{review.headline}</h3>
      <p className={expanded ? '' : 'is-clamped'}>{review.body}</p>
      {isLong && (
        <button type="button" className="sd-read-more" onClick={() => setExpanded((current) => !current)}>
          {expanded ? 'Read less' : 'Read more'}
          <ChevronDown size={14} className={expanded ? 'is-open' : ''} aria-hidden="true" />
        </button>
      )}
    </article>
  )
}

export default function StayReviewsSection({
  view,
  reviews,
  categoryScores,
  googleReview,
}: {
  view: StayDetailView
  reviews: StayReview[]
  categoryScores: StayCategoryScore[]
  googleReview?: { propertyToken: string; reviewsUrl: string } | null
}) {
  const [showAll, setShowAll] = useState(false)
  const liveApiStay = view.stay.source === 'live-api'
  const rating = view.rating
  const reviewLink = view.bookingUrl
  const hasRatings = rating.count > 0 && rating.value > 0
  const guestLoved = useStayGoogleReviews(googleReview?.propertyToken ?? null)

  const visibleReviews = showAll ? reviews : reviews.slice(0, 3)
  const canShowMore = reviews.length > 3

  return (
    <section className="sd-reviews" id="stay-reviews" aria-labelledby="stay-reviews-title">
      <div className="sd-reviews-heading">
        <div>
          <h2 id="stay-reviews-title">Guest reviews</h2>
          <p>
            {rating.source === 'Booking.com'
              ? 'Live Booking.com rating for this property.'
              : 'Travio guest rating from the curated review set.'}
          </p>
        </div>
        {reviewLink && (
          <a className="sd-text-link sd-reviews-link" href={reviewLink} target="_blank" rel="noopener noreferrer">
            Read all reviews on Booking.com
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="sd-reviews-summary">
        <div className={`sd-review-score-box${hasRatings ? '' : ' is-new'}`}>
          {hasRatings ? (
            <span className="sd-review-score-big">
              {rating.value.toFixed(1)}
              <small>/{rating.scale === 10 ? 10 : 5}</small>
            </span>
          ) : (
            <span className="sd-review-score-big">New</span>
          )}
          <span className="sd-review-score-label">
            {hasRatings ? rating.label : 'New listing'}
          </span>
          <span className="sd-review-score-count">
            {rating.count.toLocaleString()} reviews · {rating.source}
          </span>
        </div>

        {hasRatings ? (
          <div className="sd-review-bars" aria-label="Guest score breakdown">
            {categoryScores.map((category) => (
              <div className="sd-review-bar" key={category.label}>
                <span className="sd-review-bar-icon" aria-hidden="true">
                  <CategoryIcon label={category.label} />
                </span>
                <span className="sd-review-bar-label">{category.label}</span>
                <span
                  className="sd-review-bar-track"
                  role="img"
                  aria-label={`${category.label}: ${category.score.toFixed(1)} out of ${rating.scale}`}
                >
                  <span className="sd-review-bar-fill" style={{ width: `${category.percent}%` }} />
                </span>
                <span className="sd-review-bar-score">{category.score.toFixed(1)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="sd-review-bars-empty">
            This property does not have a guest score yet. Category bars will appear after the
            first reviews.
          </p>
        )}
      </div>

      <StayGuestLoved
        reviews={guestLoved.data?.status === 'ok' ? guestLoved.data.data?.reviews ?? [] : []}
        fallbackCategories={categoryScores}
        isLoading={guestLoved.isLoading}
        reviewsUrl={googleReview?.reviewsUrl ?? null}
        hasRatings={hasRatings}
      />

      <p className="sd-reviews-note">
        {hasRatings
          ? (rating.source === 'Booking.com'
            ? 'The overall score is live from Booking.com. Review highlights come from Google when available; category bars are estimated from the score.'
            : 'Ratings and review cards are illustrative while partner review feeds are being connected.')
          : liveApiStay
            ? 'This property is newly listed. Reviews will appear here as guests share their stays.'
            : 'This property is newly listed. Live Booking.com reviews are available from the listing link when present.'}
      </p>

      {reviews.length > 0 ? (
        <>
          <div className="sd-review-list">
            {visibleReviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>

          {canShowMore && (
            <button type="button" className="sd-reviews-more" onClick={() => setShowAll((current) => !current)}>
              {showAll ? 'Show fewer reviews' : `Read all ${reviews.length} Travio reviews`}
            </button>
          )}
        </>
      ) : (
        <div className="sd-reviews-empty">
          <span className="sd-reviews-empty-icon" aria-hidden="true">
            <MessageSquare size={22} />
          </span>
          <div>
            <h3>No Travio review cards yet</h3>
            <p>
              {reviewLink
                ? `Booking.com shows ${rating.count.toLocaleString()} reviews for this property. Open the live listing to read them.`
                : 'Reviews for this property will appear here as guests share their stays.'}
            </p>
            {reviewLink && (
              <a className="sd-text-link" href={reviewLink} target="_blank" rel="noopener noreferrer">
                Read reviews on Booking.com
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}

      <div className="sd-review-provenance">
        <Star size={14} aria-hidden="true" />
        {!hasRatings
          ? 'New property · no guest reviews yet.'
          : rating.source === 'Booking.com'
            ? 'Live score and review count from Booking.com. Review cards are curated by Travio.'
            : `${reviewScoreLabel(rating.value, rating.scale)} · curated Travio guest reviews.`}
      </div>
    </section>
  )
}
