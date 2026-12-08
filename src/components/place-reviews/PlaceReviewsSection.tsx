import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Image as ImageIcon, MessageSquare } from 'lucide-react'
import StarRating from '../StarRating'
import OptimizedImage from '../shared/OptimizedImage'
import { useAuthContext } from '../../context/AuthContext'
import { useAuthUser } from '../../hooks/useAuthUser'
import {
  COMPANION_LABELS,
  PLACE_REVIEW_REPORT_REASONS,
  usePlaceReviews,
  useReportPlaceReview,
  type PlaceReview,
} from '../../hooks/usePlaceReviews'
import './PlaceReviewsSection.css'

function formatMonth(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'T'
}

function average(values: (number | null)[]): number | null {
  const present = values.filter((value): value is number => value != null)
  if (present.length === 0) return null
  return Math.round((present.reduce((sum, value) => sum + value, 0) / present.length) * 10) / 10
}

interface PlaceReviewsSectionProps {
  slug: string
}

export default function PlaceReviewsSection({ slug }: PlaceReviewsSectionProps) {
  const user = useAuthUser()
  const { promptSignIn } = useAuthContext()
  const [ratingFilter, setRatingFilter] = useState<number | null>(null)
  const [sort, setSort] = useState<'recent' | 'highest' | 'lowest'>('recent')
  const [search, setSearch] = useState('')
  const [reportTarget, setReportTarget] = useState<PlaceReview | null>(null)
  const [reportReason, setReportReason] = useState<string>(PLACE_REVIEW_REPORT_REASONS[0])
  const [reportDetail, setReportDetail] = useState('')

  const reviewsQuery = usePlaceReviews(slug, { rating: ratingFilter })
  const reportReview = useReportPlaceReview(slug)

  const pages = reviewsQuery.data?.pages ?? []
  const loadedReviews = useMemo(() => pages.flatMap((page) => page.reviews), [pages])
  const summary = pages[0]?.summary ?? null
  const distribution = pages[0]?.distribution ?? null
  const distributionTotal = distribution
    ? Object.values(distribution).reduce((sum, value) => sum + Number(value || 0), 0)
    : 0

  const subScores = useMemo(
    () => ({
      scenery: average(loadedReviews.map((review) => review.sceneryRating)),
      history: average(loadedReviews.map((review) => review.historyRating)),
      value: average(loadedReviews.map((review) => review.valueRating)),
    }),
    [loadedReviews],
  )

  const visibleReviews = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const filtered = needle
      ? loadedReviews.filter((review) =>
          [review.title, review.body, review.author.name]
            .filter(Boolean)
            .some((text) => String(text).toLowerCase().includes(needle)),
        )
      : [...loadedReviews]
    return filtered.sort((a, b) => {
      if (sort === 'highest') return b.rating - a.rating
      if (sort === 'lowest') return a.rating - b.rating
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }, [loadedReviews, search, sort])

  const startReport = (review: PlaceReview) => {
    if (!user) {
      promptSignIn(`/places/${slug}`)
      return
    }
    setReportTarget(review)
    setReportReason(PLACE_REVIEW_REPORT_REASONS[0])
    setReportDetail('')
  }

  const submitReport = () => {
    if (!reportTarget) return
    reportReview.mutate(
      { reviewId: reportTarget.id, reason: reportReason, detail: reportDetail.trim() || undefined },
      {
        onSuccess: () => setReportTarget(null),
      },
    )
  }

  const reviewHref = `/places/${slug}/review`

  return (
    <section className="prv" id="place-reviews" aria-labelledby="place-reviews-title">
      <div className="prv-head">
        <div>
          <span className="prv-eyebrow">Traveller reviews</span>
          <h2 id="place-reviews-title">What travellers say</h2>
        </div>
        <Link
          to={reviewHref}
          className="prv-button prv-button--primary"
          onClick={(event) => {
            if (!user) {
              event.preventDefault()
              promptSignIn(reviewHref)
            }
          }}
        >
          Write a review
        </Link>
      </div>

      <div className="prv-summary">
        <div className="prv-summary__score">
          <strong>{summary?.rating != null ? summary.rating.toFixed(1) : '—'}</strong>
          <StarRating value={summary?.rating ?? 0} size={18} />
          <span>{summary?.reviewCount ?? 0} {summary?.reviewCount === 1 ? 'review' : 'reviews'}</span>
        </div>
        <div className="prv-summary__bars">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = Number(distribution?.[String(star)] ?? 0)
            const pct = distributionTotal > 0 ? Math.round((count / distributionTotal) * 100) : 0
            return (
              <div className="prv-bar" key={star}>
                <span className="prv-bar__label">{star}★</span>
                <span className="prv-bar__track">
                  <span className="prv-bar__fill" style={{ width: `${pct}%` }} />
                </span>
                <span className="prv-bar__count">{count}</span>
              </div>
            )
          })}
        </div>
        {(subScores.scenery != null || subScores.history != null || subScores.value != null) && (
          <div className="prv-summary__subs">
            {subScores.scenery != null && <span>Scenery {subScores.scenery.toFixed(1)}</span>}
            {subScores.history != null && <span>History {subScores.history.toFixed(1)}</span>}
            {subScores.value != null && <span>Value {subScores.value.toFixed(1)}</span>}
          </div>
        )}
      </div>

      <div className="prv-tools">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search reviews"
          aria-label="Search reviews"
        />
        <select
          value={ratingFilter ?? ''}
          onChange={(event) => setRatingFilter(event.target.value ? Number(event.target.value) : null)}
          aria-label="Filter by rating"
        >
          <option value="">All ratings</option>
          {[5, 4, 3, 2, 1].map((star) => (
            <option key={star} value={star}>
              {star}★ only
            </option>
          ))}
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Sort reviews">
          <option value="recent">Most recent</option>
          <option value="highest">Highest rated</option>
          <option value="lowest">Lowest rated</option>
        </select>
      </div>

      {reviewsQuery.isPending && <p className="prv-muted">Loading reviews…</p>}
      {reviewsQuery.isError && (
        <div className="prv-inline">
          <span>Reviews could not be loaded.</span>
          <button type="button" onClick={() => void reviewsQuery.refetch()}>Try again</button>
        </div>
      )}

      {!reviewsQuery.isPending && loadedReviews.length === 0 && (
        <div className="prv-empty">
          <StarRating value={0} size={20} />
          <strong>No Travio reviews yet</strong>
          <p>Visited this place? Share what stood out — it helps the next traveller.</p>
          <Link to={reviewHref} className="prv-button prv-button--secondary">Be the first to review</Link>
        </div>
      )}

      {visibleReviews.map((review) => (
        <article className="prv-card" key={review.id}>
          <header className="prv-card__head">
            <span className="prv-card__avatar-wrap">
              {review.author.photoURL ? (
                <img src={review.author.photoURL} alt="" aria-hidden="true" className="prv-card__avatar" loading="lazy" />
              ) : (
                <span className="prv-card__avatar prv-card__avatar--fallback" aria-hidden="true">
                  {initials(review.author.name)}
                </span>
              )}
            </span>
            <div className="prv-card__person">
              <strong>{review.author.name}</strong>
              <span>{formatMonth(review.visitedAt || review.createdAt)}</span>
            </div>
            {review.verified && (
              <span className="prv-card__verified">
                <BadgeCheck size={14} aria-hidden="true" /> Verified visit
              </span>
            )}
          </header>

          <StarRating value={review.rating} size={15} />
          {review.title && <h3>{review.title}</h3>}
          {review.body && <p>{review.body}</p>}
          {review.companions.length > 0 && (
            <p className="prv-card__trip">
              Trip type:{' '}
              {review.companions.map((companion) => COMPANION_LABELS[companion] || companion).join(', ')}
            </p>
          )}
          {review.photos.length > 0 && (
            <div className="prv-card__photos">
              {review.photos.slice(0, 5).map((photo) => (
                <OptimizedImage
                  key={photo}
                  src={photo}
                  alt=""
                  width={150}
                  height={110}
                  fit="crop"
                  sizes="150px"
                />
              ))}
            </div>
          )}
          <footer className="prv-card__footer">
            <span className="prv-card__helpful">
              <MessageSquare size={14} aria-hidden="true" /> Helpful · {review.helpfulCount}
            </span>
            <button type="button" className="prv-card__report" onClick={() => startReport(review)}>
              Report
            </button>
          </footer>

          {reportTarget?.id === review.id && (
            <div className="prv-report">
              <label>
                Why are you reporting this review?
                <select value={reportReason} onChange={(event) => setReportReason(event.target.value)}>
                  {PLACE_REVIEW_REPORT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>{reason}</option>
                  ))}
                </select>
              </label>
              <textarea
                value={reportDetail}
                onChange={(event) => setReportDetail(event.target.value)}
                maxLength={1000}
                placeholder="Anything else the moderators should know? (optional)"
                rows={3}
              />
              <div className="prv-report__actions">
                <button type="button" className="prv-button prv-button--primary" onClick={submitReport} disabled={reportReview.isPending}>
                  {reportReview.isPending ? 'Sending…' : 'Send report'}
                </button>
                <button type="button" className="prv-button prv-button--ghost" onClick={() => setReportTarget(null)}>
                  Cancel
                </button>
              </div>
              {reportReview.isError && <p className="prv-error">{(reportReview.error as Error).message}</p>}
            </div>
          )}
        </article>
      ))}

      {search && visibleReviews.length === 0 && loadedReviews.length > 0 && (
        <p className="prv-muted">No reviews match that search.</p>
      )}

      {reviewsQuery.hasNextPage && (
        <button
          type="button"
          className="prv-load-more"
          onClick={() => void reviewsQuery.fetchNextPage()}
          disabled={reviewsQuery.isFetchingNextPage}
        >
          {reviewsQuery.isFetchingNextPage ? 'Loading…' : 'Show more reviews'}
        </button>
      )}

      <p className="prv-note">
        <ImageIcon size={14} aria-hidden="true" /> Verified reviews come from travellers who booked a tour that
        visits this place. Only Travio reviews shape this rating — outside scores stay separate.
      </p>
    </section>
  )
}
