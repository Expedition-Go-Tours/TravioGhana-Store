import { Quote, Sparkles } from 'lucide-react'
import type { BookingReviewCategory, BookingReviewQuote } from '../../lib/bookingReviews'
import type { StayCategoryScore } from '../../lib/stayDetail'
import './StayGuestLoved.css'

function formatReviewDate(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

function sentenceCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function ReviewCard({ review }: { review: BookingReviewQuote }) {
  const date = formatReviewDate(review.date)
  const meta = [review.country, date].filter(Boolean).join(' · ')

  return (
    <li className="sd-loved-card">
      <div className="sd-loved-card-top">
        <span className="sd-loved-quote-icon" aria-hidden="true">
          <Quote size={16} />
        </span>
        <span className="sd-loved-score">{review.score.toFixed(1)}/10</span>
      </div>
      {review.title && <b className="sd-loved-title">{review.title}</b>}
      <blockquote>
        <p>{review.quote}</p>
      </blockquote>
      <footer className="sd-loved-footer">
        <cite className="sd-loved-author">{review.author ?? 'Verified guest'}</cite>
        {meta && <span className="sd-loved-meta">{meta}</span>}
        {review.travellerType && (
          <span className="sd-loved-traveller">{sentenceCase(review.travellerType)}</span>
        )}
      </footer>
    </li>
  )
}

export default function StayGuestLoved({
  reviews,
  categories,
  fallbackCategories,
  isLoading,
  sourceUrl,
  hasRatings,
}: {
  reviews: BookingReviewQuote[]
  categories: BookingReviewCategory[]
  fallbackCategories: StayCategoryScore[]
  isLoading: boolean
  sourceUrl: string | null
  hasRatings: boolean
}) {
  if (!sourceUrl) return null

  const quotes = reviews.slice(0, 3)
  const topCategories = (categories.length > 0
    ? [...categories].sort((a, b) => b.score - a.score)
    : [...fallbackCategories].sort((a, b) => b.score - a.score)
  ).slice(0, 3)

  if (!isLoading && quotes.length === 0 && (!hasRatings || topCategories.length === 0)) {
    return null
  }

  const showingQuotes = quotes.length > 0

  return (
    <section className="sd-loved" aria-labelledby="stay-loved-title">
      <div className="sd-loved-head">
        <div>
          <h3 id="stay-loved-title">See what guests loved the most:</h3>
          <p>
            {isLoading
              ? 'Loading recent Booking.com guest reviews…'
              : showingQuotes
                ? 'Recent 9+ reviews from Booking.com guests.'
                : 'The categories guests rated highest in the Booking.com guest score.'}
          </p>
        </div>
        <span className="sd-loved-source">Booking.com</span>
      </div>

      {isLoading ? (
        <ul className="sd-loved-grid" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <li className="sd-loved-card sd-loved-card--loading" key={index}>
              <span className="sd-loved-skeleton sd-loved-skeleton--score" />
              <span className="sd-loved-skeleton" />
              <span className="sd-loved-skeleton" />
              <span className="sd-loved-skeleton sd-loved-skeleton--short" />
            </li>
          ))}
        </ul>
      ) : showingQuotes ? (
        <ul className="sd-loved-grid">
          {quotes.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </ul>
      ) : (
        <ul className="sd-loved-categories">
          {topCategories.map((category) => (
            <li key={category.label}>
              <span className="sd-loved-category-icon" aria-hidden="true">
                <Sparkles size={15} />
              </span>
              <span>{category.label}</span>
              <b>{category.score.toFixed(1)}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
