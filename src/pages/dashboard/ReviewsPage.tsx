import { useState, Suspense } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { BedDouble, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import StarRating from '@/components/StarRating'
import OptimizedImage from '@/components/shared/OptimizedImage'
import ToursStaysFilter, { type DashboardVertical } from '@/components/dashboard/ToursStaysFilter'
import StaysEmptyState from '@/components/dashboard/StaysEmptyState'
import { useMyReviews } from '../../hooks/useExpeditionReviews'
import { useMyStayReviews } from '../../hooks/useMyStayReviews'
import { formatStayDateRange } from '../../lib/staysFormat'
import { safeLazy } from '@/lib/safeLazy'

const DotLottieReact = safeLazy(() => import('@lottiefiles/dotlottie-react'), 'DotLottieReact')

function StayReviewCard({ review }: { review: {
  id: string
  propertyName: string
  propertySlug?: string | null
  propertyPhoto?: string | null
  bookingNumber?: string | null
  roomName?: string | null
  checkIn?: string | null
  checkOut?: string | null
  rating: number
  text: string
  status: string
  reply?: string | null
  createdAt?: string
} }) {
  const navigate = useNavigate()
  const hasPropertyLink = Boolean(review.propertySlug)
  const dateLabel = review.checkIn && review.checkOut
    ? formatStayDateRange(review.checkIn, review.checkOut)
    : review.createdAt
      ? new Date(review.createdAt).toLocaleDateString()
      : ''
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -50 }}
      transition={{ duration: 0.25 }}
      className="bg-white rounded-2xl border border-[var(--bv-border)] shadow-sm overflow-hidden"
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          {review.propertyPhoto ? (
            <OptimizedImage
              src={review.propertyPhoto}
              alt={review.propertyName}
              className="w-16 h-16 rounded-xl object-cover"
              width={64}
              height={64}
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-[var(--bv-accent-soft)] text-[var(--bv-accent-strong)] grid place-items-center shrink-0">
              <BedDouble size={24} />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-semibold text-[var(--bv-ink)] truncate">
                {review.propertyName}
              </h3>
              {review.status && (
                <span className="shrink-0 rounded-full bg-[var(--bv-surface-2)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--bv-muted)]">
                  {review.status.toLowerCase()}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[var(--bv-muted)] truncate">
              {[review.roomName, review.bookingNumber ? `Ref ${review.bookingNumber}` : null, dateLabel]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <div className="flex items-center gap-1 mt-1">
              <StarRating
                value={review.rating}
                size={16}
                gap={2}
                filledColor="var(--bv-accent)"
                emptyColor="#e5e7eb"
              />
              <span className="text-sm text-[var(--bv-muted)] ml-1">
                {review.rating}/5
              </span>
            </div>
          </div>
          {hasPropertyLink && (
            <button
              type="button"
              onClick={() => navigate(`/stays/${encodeURIComponent(review.propertySlug || '')}`)}
              className="shrink-0 rounded-full border border-[var(--bv-border)] px-3 py-1.5 text-xs font-semibold text-[var(--bv-text)] hover:bg-[var(--bv-accent-soft)]"
            >
              View stay
            </button>
          )}
        </div>
        {review.text && (
          <p className="mt-3 text-sm text-[var(--bv-ink)] leading-relaxed whitespace-pre-line">
            {review.text}
          </p>
        )}
        {review.reply && (
          <div className="mt-3 rounded-xl bg-[var(--bv-surface-2)] p-3 text-xs text-[var(--bv-text)]">
            <p className="font-semibold">Response from {review.propertyName}</p>
            <p className="mt-1 leading-relaxed">{review.reply}</p>
          </div>
        )}
      </div>
    </motion.div>
  )
}

export default function ReviewsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: DashboardVertical = searchParams.get('tab') === 'stays' ? 'stays' : 'tours'
  const setTab = (next: DashboardVertical) => {
    const params = new URLSearchParams(searchParams)
    if (next === 'stays') params.set('tab', 'stays')
    else params.delete('tab')
    setSearchParams(params, { replace: true })
  }
  const { data: reviews = [], isLoading, isError } = useMyReviews()
  const {
    data: stayReviews = [],
    isLoading: staysLoading,
    isError: staysError,
    refetch: refetchStays,
  } = useMyStayReviews()
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const activeLoading = tab === 'stays' ? staysLoading : isLoading
  const activeError = tab === 'stays' ? staysError : isError

  return (
    <div className="w-full mx-auto space-y-4">
      <ToursStaysFilter
        active={tab}
        onChange={setTab}
        tourCount={reviews.length}
        stayCount={stayReviews.length}
      />

      {activeLoading ? (
        <div className="flex items-center justify-center py-20 text-sm text-[var(--bv-muted)]">
          Loading your {tab === 'stays' ? 'stay ' : ''}reviews...
        </div>
      ) : activeError ? (
        <div className="flex flex-col items-center justify-center py-20 px-6 text-center bg-white rounded-2xl border border-[var(--bv-border)] shadow-sm">
          <h3 className="text-xl font-heading font-semibold text-[var(--bv-ink)] mb-2">
            Couldn't load your {tab === 'stays' ? 'stay ' : ''}reviews
          </h3>
          <p className="text-sm text-[var(--bv-muted)] max-w-sm leading-relaxed">
            Something went wrong while fetching your reviews. Please try again later.
          </p>
          {tab === 'stays' && (
            <button
              type="button"
              onClick={() => void refetchStays()}
              className="mt-5 rounded-full border border-[var(--bv-border-strong)] px-4 py-2 text-xs font-semibold text-[var(--bv-text)] hover:bg-[var(--bv-surface-2)]"
            >
              Try again
            </button>
          )}
        </div>
      ) : tab === 'stays' ? (
        stayReviews.length === 0 ? (
          <StaysEmptyState context="reviews" />
        ) : (
          <AnimatePresence mode="popLayout">
            {stayReviews.map((review) => (
              <StayReviewCard key={review.id} review={review} />
            ))}
          </AnimatePresence>
        )
      ) : reviews.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-6 text-center bg-white rounded-2xl border border-[var(--bv-border)] shadow-sm">
          <div className="w-full max-w-md mb-5">
            <Suspense fallback={<div className="w-full aspect-[4/3]" aria-hidden="true" />}>
              <DotLottieReact
                src="/animations/reviews-empty.lottie"
                loop
                autoplay
                style={{ width: '100%', height: 'auto' }}
              />
            </Suspense>
          </div>
          <h3 className="text-xl font-heading font-semibold text-[var(--bv-ink)] mb-2">No Reviews Yet</h3>
          <p className="text-sm text-[var(--bv-muted)] max-w-sm leading-relaxed mb-7">
            You haven't reviewed any tours yet. Share your experience to help other travelers!
          </p>
          <Button
            onClick={() => navigate('/tours')}
            className="bg-[var(--bv-accent)] text-white hover:bg-[var(--bv-accent-strong)] rounded-xl"
          >
            Browse Tours
          </Button>
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          {reviews.map((review) => (
            <motion.div
              key={review.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -50 }}
              transition={{ duration: 0.25 }}
              className="bg-white rounded-2xl border border-[var(--bv-border)] shadow-sm overflow-hidden"
            >
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <OptimizedImage
                    src={review.tourImage}
                    alt={review.tourTitle}
                    className="w-16 h-16 rounded-xl object-cover"
                    width={64}
                    height={64}
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-heading font-semibold text-[var(--bv-ink)] truncate">
                      {review.tourTitle}
                    </h3>
                    <div className="flex items-center gap-1 mt-1">
                      <StarRating
                        value={review.rating}
                        size={16}
                        gap={2}
                        filledColor="var(--bv-accent)"
                        emptyColor="#e5e7eb"
                      />
                      <span className="text-sm text-[var(--bv-muted)] ml-1">
                        {review.rating}/5
                      </span>
                    </div>
                    <p className="text-xs text-[var(--bv-muted)] mt-1">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => setExpandedId(expandedId === review.id ? null : review.id)}
                    className="p-1 hover:bg-[var(--bv-accent-soft)] rounded-lg transition-colors"
                  >
                    {expandedId === review.id ? (
                      <ChevronUp size={18} className="text-[var(--bv-muted)]" />
                    ) : (
                      <ChevronDown size={18} className="text-[var(--bv-muted)]" />
                    )}
                  </button>
                </div>
                <AnimatePresence>
                  {expandedId === review.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="mt-3 text-sm text-[var(--bv-ink)] leading-relaxed">
                        {review.comment}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      )}
    </div>
  )
}
