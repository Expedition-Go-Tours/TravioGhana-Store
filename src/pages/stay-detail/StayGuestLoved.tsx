import { ExternalLink, Quote, Sparkles } from 'lucide-react'
import type { GoogleReviewQuote } from '../../lib/googleReviews'
import type { StayCategoryScore } from '../../lib/stayDetail'
import './StayGuestLoved.css'

function ReviewCard({ review }: { review: GoogleReviewQuote }) {
  return (
    <li className="sd-loved-card">
      <div className="sd-loved-card-top">
        <span className="sd-loved-quote-icon" aria-hidden="true">
          <Quote size={16} />
        </span>
        <span className="sd-loved-score">{review.score.toFixed(1)}/5</span>
      </div>
      <blockquote>
        <p>{review.quote}</p>
      </blockquote>
      <footer className="sd-loved-footer">
        <cite className="sd-loved-author">{review.author ?? 'Google reviewer'}</cite>
        {review.date && <span className="sd-loved-meta">{review.date}</span>}
      </footer>
    </li>
  )
}

export default function StayGuestLoved({
  reviews,
  fallbackCategories,
  isLoading,
  reviewsUrl,
  hasRatings,
}: {
  reviews: GoogleReviewQuote[]
  fallbackCategories: StayCategoryScore[]
  isLoading: boolean
  reviewsUrl: string | null
  hasRatings: boolean
}) {
  if (!reviewsUrl) return null

  const quotes = reviews.slice(0, 3)
  const topCategories = [...fallbackCategories]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)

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
              ? 'Loading recent Google reviews…'
              : showingQuotes
                ? '5-star Google reviews.'
                : 'The categories guests rated highest in the guest score.'}
          </p>
        </div>
        {showingQuotes ? (
          <a
            className="sd-loved-source sd-loved-source--link"
            href={reviewsUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Google reviews
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        ) : (
          <span className="sd-loved-source">Guest score</span>
        )}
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
