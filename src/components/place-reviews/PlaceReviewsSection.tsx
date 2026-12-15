import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuthContext } from '../../context/AuthContext'
import { useAuthUser } from '../../hooks/useAuthUser'
import { usePlaceReviews } from '../../hooks/usePlaceReviews'
import ReviewCarousel from '../reviews/ReviewCarousel'
import { toRailReview } from '../reviews/reviewRail'
import './PlaceReviewsSection.css'

interface PlaceReviewsSectionProps {
  slug: string
}

/**
 * Place detail reviews. Every source — Travio reviews, imported external
 * paraphrases and sample reviews — is merged into one flat list and shown in
 * the shared horizontal swipe rail, with no per-source partition.
 */
export default function PlaceReviewsSection({ slug }: PlaceReviewsSectionProps) {
  const user = useAuthUser()
  const { promptSignIn } = useAuthContext()

  const reviewsQuery = usePlaceReviews(slug)

  const pages = useMemo(() => reviewsQuery.data?.pages ?? [], [reviewsQuery.data])
  const loadedReviews = useMemo(
    () => [...pages.flatMap((page) => page.reviews), ...(pages[0]?.sampleReviews ?? [])],
    [pages],
  )
  const firstPage = pages[0] ?? null
  const externalReviews = firstPage?.externalReviews ?? []
  const summary = firstPage?.summary ?? null

  // One flat list — external paraphrases + Travio reviews + samples.
  const railReviews = useMemo(
    () => [...externalReviews, ...loadedReviews].map(toRailReview),
    [externalReviews, loadedReviews],
  )

  const reviewHref = `/places/${slug}/review`

  return (
    <section className="prv" id="place-reviews" aria-label="Traveller reviews">
      {reviewsQuery.isPending ? (
        <p className="prv-muted">Loading reviews…</p>
      ) : reviewsQuery.isError ? (
        <div className="prv-inline">
          <span>Reviews could not be loaded.</span>
          <button type="button" onClick={() => void reviewsQuery.refetch()}>
            Try again
          </button>
        </div>
      ) : railReviews.length === 0 ? (
        <div className="prv-empty">
          <strong>No Travio reviews yet</strong>
          <p>Visited this place? Share what stood out — it helps the next traveller.</p>
          <Link to={reviewHref} className="prv-button prv-button--secondary">
            Be the first to review
          </Link>
        </div>
      ) : (
        <ReviewCarousel
          reviews={railReviews}
          rating={summary?.rating ?? null}
          reviewCount={summary?.reviewCount ?? railReviews.length}
          showSeeAll={false}
          action={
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
          }
        />
      )}
    </section>
  )
}
