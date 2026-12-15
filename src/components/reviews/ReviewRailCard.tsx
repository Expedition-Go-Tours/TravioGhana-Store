import { useLayoutEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import StarRating from '../StarRating'
import type { RailReview } from './reviewRail'
import './ReviewRailCard.css'

/**
 * One review card in the detail-page rail — the tour detail page's "What
 * travellers loved" card, exactly: coloured initials avatar, name line, a
 * meta line with the long-form date and quiet source tags, small green stars,
 * 3-line clamped text and an underlined "Read more" opening the "Review
 * details" dialog. No review title (the tour card has none).
 */
const AVATAR_COLORS = ['amber', 'emerald', 'blue', 'rose', 'violet', 'orange'] as const

/** Stable per-review colour, so loop copies of the same card always match. */
function avatarColorOf(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

function Avatar({ review }: { review: RailReview }) {
  return (
    <div className={`traveller-avatar traveller-avatar--${avatarColorOf(review.id)}`} aria-hidden="true">
      {review.initial}
    </div>
  )
}

function MetaLine({ review }: { review: RailReview }) {
  return (
    <div className="traveller-meta">
      {review.dateLabel && <span>{review.dateLabel}</span>}
      {review.sourceLabel && <span className="traveller-meta__source">· {review.sourceLabel}</span>}
      {review.verified && (
        <span className="traveller-verified">
          <Check size={10} strokeWidth={3} aria-hidden="true" />
          Verified visit
        </span>
      )}
    </div>
  )
}

export default function ReviewRailCard({
  review,
  decorative = false,
  full = false,
}: {
  review: RailReview
  /** Rendered as a swipe-loop copy: hidden from AT and out of the tab order. */
  decorative?: boolean
  /** Full text, no clamp — used in the "See all reviews" list. */
  full?: boolean
}) {
  const [showModal, setShowModal] = useState(false)
  const textRef = useRef<HTMLParagraphElement>(null)
  const [isTruncated, setIsTruncated] = useState(false)

  useLayoutEffect(() => {
    const el = textRef.current
    if (!el || full) return
    const check = () => setIsTruncated(el.scrollHeight > el.clientHeight + 1)
    check()
    // The measurement is a snapshot; web fonts loading or a container shift can
    // change the clamp afterwards, so re-check when either happens instead of
    // trusting the first layout pass.
    const frame = window.requestAnimationFrame(check)
    document.fonts?.ready.then(check).catch(() => {})
    window.addEventListener('resize', check)
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        window.cancelAnimationFrame(frame)
        window.removeEventListener('resize', check)
      }
    }
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', check)
      observer.disconnect()
    }
  }, [review.text, full])

  const closeModal = () => setShowModal(false)

  return (
    <>
      <article className="traveller-card" aria-hidden={decorative || undefined}>
        <div className="traveller-card-header">
          <Avatar review={review} />
          <div>
            <p className="traveller-name">{review.authorName}</p>
            <MetaLine review={review} />
          </div>
        </div>
        <div className="traveller-stars">
          <StarRating
            value={review.rating}
            size={14}
            gap={2}
            filledColor="#179237"
            emptyColor="#e2e8f0"
          />
        </div>
        <p ref={textRef} className="traveller-text">{review.text}</p>
        {!full && isTruncated && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="traveller-readmore"
            tabIndex={decorative ? -1 : undefined}
          >
            Read more
          </button>
        )}
      </article>

      {showModal && (
        <div className="traveller-modal-overlay" onClick={closeModal}>
          <div
            className="traveller-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Review details"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="traveller-modal__close"
              onClick={closeModal}
              aria-label="Close review"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <h3 className="traveller-modal__title">Review details</h3>
            <div className="traveller-card-header">
              <Avatar review={review} />
              <div>
                <p className="traveller-name">{review.authorName}</p>
                <MetaLine review={review} />
              </div>
            </div>
            <div className="traveller-stars">
              <StarRating
                value={review.rating}
                size={14}
                gap={2}
                filledColor="#179237"
                emptyColor="#e2e8f0"
              />
            </div>
            <p className="traveller-modal__text">{review.text}</p>
          </div>
        </div>
      )}
    </>
  )
}
