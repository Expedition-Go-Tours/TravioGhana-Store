import { useLayoutEffect, useRef, useState } from 'react'
import { BadgeCheck, X } from 'lucide-react'
import StarRating from '../StarRating'
import type { RailReview } from './reviewRail'
import './ReviewRailCard.css'

/**
 * One review card in the detail-page horizontal rail. Mirrors the tours
 * "What Travellers are Saying" card: white bordered card, green stars,
 * "Name, Date", optional title, 3-line-clamped text with a "Read more" modal.
 *
 * It drops the tours card's thumbnail + tour title and its "View Experience"
 * CTA — on a place/restaurant detail page every review is about the entity
 * already on screen. A small "Verified visit" badge and external source label
 * keep the trust signal without adding weight.
 */
export default function ReviewRailCard({
  review,
  decorative = false,
}: {
  review: RailReview
  /** Rendered as a swipe-loop copy: hidden from AT and out of the tab order. */
  decorative?: boolean
}) {
  const [showModal, setShowModal] = useState(false)
  const textRef = useRef<HTMLParagraphElement>(null)
  const [isTruncated, setIsTruncated] = useState(false)

  useLayoutEffect(() => {
    const el = textRef.current
    if (!el) return
    const check = () => setIsTruncated(el.scrollHeight > el.clientHeight + 1)
    check()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => observer.disconnect()
  }, [review.text])

  const closeModal = () => setShowModal(false)

  return (
    <>
      <article className="rail-review-card" aria-hidden={decorative || undefined}>
        <div className="rail-review-card__body">
          <div className="rail-review-card__top">
            <div className="rail-review-card__stars">
              <StarRating
                value={review.rating}
                size={18}
                gap={1}
                filledColor="#16a34a"
                emptyColor="#e5e7eb"
              />
            </div>
            {(review.verified || review.sourceLabel) && (
              <div className="rail-review-card__badges">
                {review.verified && (
                  <span className="rail-review-card__badge rail-review-card__badge--verified">
                    <BadgeCheck size={12} aria-hidden="true" /> Verified visit
                  </span>
                )}
                {review.sourceLabel && (
                  <span className="rail-review-card__badge">{review.sourceLabel}</span>
                )}
              </div>
            )}
          </div>

          <div className="rail-review-card__reviewer">
            <span className="rail-review-card__avatar" aria-hidden="true">
              {review.initial}
            </span>
            <span className="rail-review-card__who">
              <span className="rail-review-card__name">{review.authorName}</span>
              {review.dateLabel && (
                <>
                  {' · '}
                  <span className="rail-review-card__date">{review.dateLabel}</span>
                </>
              )}
            </span>
          </div>

          {review.title && <p className="rail-review-card__title">{review.title}</p>}

          <p ref={textRef} className="rail-review-card__text">
            {review.text}
          </p>
          {isTruncated && (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="rail-review-card__read-more"
              tabIndex={decorative ? -1 : undefined}
            >
              Read more
            </button>
          )}
        </div>
      </article>

      {showModal && (
        <div className="rail-review-modal-overlay" onClick={closeModal}>
          <div
            className="rail-review-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Review by ${review.authorName}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="rail-review-modal__close"
              onClick={closeModal}
              aria-label="Close review"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div className="rail-review-modal__stars">
              <StarRating
                value={review.rating}
                size={20}
                gap={1}
                filledColor="#16a34a"
                emptyColor="#e5e7eb"
              />
            </div>

            <div className="rail-review-modal__reviewer">
              <span className="rail-review-card__avatar" aria-hidden="true">
                {review.initial}
              </span>
              <span className="rail-review-card__who">
                <span className="rail-review-card__name">{review.authorName}</span>
                {review.dateLabel && (
                  <>
                    {', '}
                    <span className="rail-review-card__date">{review.dateLabel}</span>
                  </>
                )}
              </span>
            </div>

            {review.title && <h3 className="rail-review-modal__title">{review.title}</h3>}

            <p className="rail-review-modal__text">{review.text}</p>
          </div>
        </div>
      )}
    </>
  )
}
