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

const EXTERNAL_SOURCE_LABELS: Record<string, string> = {
  TRIPADVISOR: 'Tripadvisor',
  GOOGLE_MAPS: 'Google Maps',
}

function externalSourceLabel(source: string | null | undefined): string {
  return EXTERNAL_SOURCE_LABELS[source || ''] || 'Web review'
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
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const reviewsQuery = usePlaceReviews(slug, { rating: ratingFilter })
  const reportReview = useReportPlaceReview(slug)

  const pages = useMemo(() => reviewsQuery.data?.pages ?? [], [reviewsQuery.data])
  const loadedReviews = useMemo(
    () => [...pages.flatMap((page) => page.reviews), ...(pages[0]?.sampleReviews ?? [])],
    [pages],
  )
  const firstPage = pages[0] ?? null
  const externalReviews = firstPage?.externalReviews ?? []
  const externalSummary = firstPage?.externalSummary ?? null
  const summary = firstPage?.summary ?? null
  const distribution = firstPage?.distribution ?? null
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
    const filtered = loadedReviews.filter((review) => {
      if (ratingFilter && review.rating !== ratingFilter) return false
      if (!needle) return true
      return [review.title, review.body, review.author.name]
        .filter(Boolean)
        .some((text) => String(text).toLowerCase().includes(needle))
    })
    return filtered.sort((a, b) => {
      if (sort === 'highest') return b.rating - a.rating
      if (sort === 'lowest') return a.rating - b.rating
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }, [loadedReviews, search, sort, ratingFilter])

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

      {externalReviews.length > 0 && (
        <section className="prv-external" aria-labelledby="prv-external-title">
          <div className="prv-external__head">
            <div>
              <span className="prv-eyebrow">From around the web</span>
              <h3 id="prv-external-title">Paraphrased reviews from Tripadvisor and Google Maps</h3>
            </div>
            {externalSummary && externalSummary.reviewCount > 0 && (
              <div className="prv-external__score">
                {externalSummary.rating != null && (
                  <>
                    <strong>{externalSummary.rating.toFixed(1)}</strong>
                    <StarRating value={externalSummary.rating} size={14} />
                  </>
                )}
                <span>
                  {externalSummary.reviewCount} {externalSummary.reviewCount === 1 ? 'review' : 'reviews'}
                </span>
              </div>
            )}
          </div>

          <div className="prv-external__list">
            {externalReviews.map((review) => {
              const label = externalSourceLabel(review.externalSource)
              const published = formatMonth(review.externalPublishedOn || review.createdAt)
              const visited = formatMonth(review.visitedAt)
              return (
                <article
                  key={review.id}
                  className={`prv-card prv-card--external${review.isHighlight ? ' prv-card--highlight' : ''}`}
                >
                  <div className="prv-card__stars">
                    <StarRating value={review.rating} size={16} filledColor="#16a34a" emptyColor="#e2e8f0" />
                  </div>
                  <header className="prv-card__head">
                    <div className="prv-card__person">
                      <strong>{label}</strong>
                      <span>
                        {published}
                        {visited ? ` · Visited ${visited}` : ''}
                      </span>
                    </div>
                    <span className="prv-card__verified prv-card__verified--external">
                      {review.isHighlight ? 'Highlight' : 'Paraphrase'}
                    </span>
                  </header>
                  {review.title && <h3 className="prv-card__title">{review.title}</h3>}
                  <div className={`prv-card__text-wrap${expanded.has(review.id) ? ' expanded' : ' collapsed'}`}>
                    <p className={`prv-card__text${expanded.has(review.id) ? '' : ' truncated'}`}>{review.body}</p>
                  </div>
                  {(review.body || '').length > 150 && (
                    <button type="button" onClick={() => toggleExpand(review.id)} className="prv-card__toggle">
                      {expanded.has(review.id) ? 'See less' : 'See more'}
                    </button>
                  )}
                  {review.companions.length > 0 && (
                    <div className="prv-card__tags">
                      {review.companions.map((companion) => (
                        <span key={companion} className="prv-card__chip">{COMPANION_LABELS[companion] || companion}</span>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          <p className="prv-external__note">
            Paraphrased summaries of published reviews from Tripadvisor and Google Maps, via
            Top-Rated.Online. Ratings are the original reviewers' and are included in the rating
            shown on this page.
          </p>
        </section>
      )}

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
          placeholder="Search Travio reviews"
          aria-label="Search Travio reviews"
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
          <div className="prv-card__stars">
            <StarRating value={review.rating} size={16} filledColor="#16a34a" emptyColor="#e2e8f0" />
          </div>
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

          {review.title && <h3 className="prv-card__title">{review.title}</h3>}
          <div className={`prv-card__text-wrap${expanded.has(review.id) ? ' expanded' : ' collapsed'}`}>
            <p className={`prv-card__text${expanded.has(review.id) ? '' : ' truncated'}`}>{review.body}</p>
          </div>
          {(review.body || '').length > 150 && (
            <button type="button" onClick={() => toggleExpand(review.id)} className="prv-card__toggle">
              {expanded.has(review.id) ? 'See less' : 'See more'}
            </button>
          )}
          {(review.sceneryRating != null || review.historyRating != null || review.valueRating != null) && (
            <div className="prv-card__subratings">
              {review.sceneryRating != null && review.sceneryRating > 0 && (
                <span className="prv-card__chip">Scenery: {review.sceneryRating}/5</span>
              )}
              {review.historyRating != null && review.historyRating > 0 && (
                <span className="prv-card__chip">History: {review.historyRating}/5</span>
              )}
              {review.valueRating != null && review.valueRating > 0 && (
                <span className="prv-card__chip">Value: {review.valueRating}/5</span>
              )}
            </div>
          )}
          {review.companions.length > 0 && (
            <div className="prv-card__tags">
              {review.companions.map((companion) => (
                <span key={companion} className="prv-card__chip">{COMPANION_LABELS[companion] || companion}</span>
              ))}
            </div>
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
        visits this place. Ratings combine every review shown on this page.
      </p>
    </section>
  )
}
