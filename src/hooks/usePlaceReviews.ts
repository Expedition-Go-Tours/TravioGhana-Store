import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'

/**
 * Place reviews — the storefront face of the place review API.
 *
 * Read: one cursor-paginated list per place; the response carries the
 * summary/distribution so the page never needs a second call. Write: upload
 * photos first, then submit. A correction archives the old review, so the
 * mutation invalidates the same keys a create does.
 */

export interface PlaceReview {
  id: string
  rating: number
  sceneryRating: number | null
  historyRating: number | null
  valueRating: number | null
  title: string | null
  body: string | null
  photos: string[]
  companions: string[]
  visitedAt: string | null
  source: 'TRAVIO_VERIFIED' | 'TRAVIO_COMMUNITY' | 'IMPORTED'
  verified: boolean
  /** Set on imported paraphrases: the external site the review came from. */
  externalSource?: 'TRIPADVISOR' | 'GOOGLE_MAPS' | null
  /** The date the external review was published, when the source carries it. */
  externalPublishedOn?: string | null
  /** The one selected account featured for this place. */
  isHighlight?: boolean
  /** True for AI-written fictional samples (illustrative only, never rated). */
  isSample?: boolean
  helpfulCount: number
  author: { name: string; photoURL: string | null }
  createdAt: string
}

export interface PlaceReviewSummary {
  rating: number | null
  reviewCount: number
  distribution: Record<string, number> | null
}

/**
 * Imported published reviews (paraphrased Tripadvisor / Google Maps accounts).
 * Kept apart from Travio's own reviews and rating: outside scores stay outside.
 */
export interface PlaceExternalReviewSummary {
  rating: number | null
  reviewCount: number
  sources: { TRIPADVISOR: number; GOOGLE_MAPS: number }
}

export interface PlaceReviewsPage {
  attractionId: string
  reviews: PlaceReview[]
  /** Published imported paraphrases, highlight first. Never includes samples. */
  externalReviews?: PlaceReview[]
  /** Fictional sample entries, labelled and excluded from every rating. */
  sampleReviews?: PlaceReview[]
  /** The selected highlight for this place (published or sample). */
  highlight?: PlaceReview | null
  /** Travio's own review aggregate and distribution. */
  summary: PlaceReviewSummary
  externalSummary?: PlaceExternalReviewSummary
  distribution: Record<string, number> | null
  pagination: { limit: number; hasMore: boolean; nextCursor: string | null }
}

export interface PlaceReviewInput {
  rating: number
  sceneryRating?: number
  historyRating?: number
  valueRating?: number
  title?: string
  body: string
  companions?: string[]
  photos?: string[]
  visitedAt?: string
}

export interface AuthorPlaceReview extends Omit<PlaceReviewInput, 'visitedAt'> {
  id: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'FLAGGED' | 'ARCHIVED' | 'REMOVED'
  // The author's own row is read back from the server, where an unset visit
  // date is null rather than an absent key — wider than the create payload.
  visitedAt?: string | null
  verified?: boolean
}

const REVIEW_PAGE_SIZE = 10

function reviewsPath(slug: string) {
  return `/places/${encodeURIComponent(slug)}/reviews`
}

function reviewPhotosPath(slug: string) {
  return `/places/${encodeURIComponent(slug)}/review-photos`
}

async function readJson<T>(res: Response, label: string): Promise<T> {
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}))
    const error = new Error(payload.message || `${label} failed (${res.status})`)
    ;(error as Error & { code?: string; status?: number }).code = payload.errorCode || payload.code
    ;(error as Error & { status?: number }).status = res.status
    throw error
  }
  const payload = await res.json().catch(() => ({}))
  return (payload.data ?? payload) as T
}

export function usePlaceReviews(slug: string | undefined, options: { rating?: number | null } = {}) {
  const rating = options.rating ?? null
  return useInfiniteQuery({
    queryKey: ['place-reviews', slug, rating],
    enabled: Boolean(slug),
    staleTime: 60_000,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(REVIEW_PAGE_SIZE) })
      if (pageParam) params.set('cursor', pageParam)
      if (rating) params.set('rating', String(rating))
      const res = await fetchWithAuth(`${reviewsPath(slug as string)}?${params.toString()}`)
      return readJson<PlaceReviewsPage>(res, 'Loading reviews')
    },
    getNextPageParam: (last) =>
      last.pagination.hasMore ? last.pagination.nextCursor ?? undefined : undefined,
  })
}

export function useMyPlaceReview(slug: string | undefined, reviewId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['place-my-review', slug, reviewId],
    enabled: Boolean(slug && reviewId && enabled),
    staleTime: 0,
    queryFn: async () => {
      const res = await fetchWithAuth(
        `${reviewsPath(slug as string)}/${encodeURIComponent(reviewId as string)}`,
      )
      const data = await readJson<{ review: AuthorPlaceReview }>(res, 'Loading your review')
      return data.review
    },
  })
}

export function useUploadPlaceReviewPhotos(slug: string) {
  return useMutation({
    mutationFn: async (files: File[]) => {
      const form = new FormData()
      for (const file of files) form.append('photos', file)
      const res = await fetchWithAuth(reviewPhotosPath(slug), {
        method: 'POST',
        body: form,
      })
      const data = await readJson<{ photos: string[] }>(res, 'Uploading photos')
      return data.photos
    },
  })
}

function invalidateReviews(queryClient: ReturnType<typeof useQueryClient>, slug: string) {
  queryClient.invalidateQueries({ queryKey: ['place-reviews', slug] })
  queryClient.invalidateQueries({ queryKey: ['place-my-review', slug] })
  queryClient.invalidateQueries({ queryKey: ['place', slug] })
}

export function useCreatePlaceReview(slug: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: PlaceReviewInput) => {
      const res = await fetchWithAuth(reviewsPath(slug), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await readJson<{ review: { id: string; status: string } }>(res, 'Submitting review')
      return data.review
    },
    onSuccess: () => invalidateReviews(queryClient, slug),
  })
}

export function useReplacePlaceReview(slug: string, reviewId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: PlaceReviewInput) => {
      const res = await fetchWithAuth(`${reviewsPath(slug)}/${encodeURIComponent(reviewId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await readJson<{ review: { id: string; status: string } }>(res, 'Saving correction')
      return data.review
    },
    onSuccess: () => invalidateReviews(queryClient, slug),
  })
}

export function useReportPlaceReview(slug: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ reviewId, reason, detail }: { reviewId: string; reason: string; detail?: string }) => {
      const res = await fetchWithAuth(`${reviewsPath(slug)}/${encodeURIComponent(reviewId)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, detail }),
      })
      return readJson<{ report: { id: string } }>(res, 'Reporting review')
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['place-reviews', slug] }),
  })
}

/** Shared labels for the review form and the cards. */
export const COMPANION_LABELS: Record<string, string> = {
  SOLO: 'Solo',
  COUPLES: 'Couples',
  FAMILY: 'Family',
  FRIENDS: 'Friends',
  BUSINESS: 'Business',
}

export const PLACE_REVIEW_REPORT_REASONS = [
  'Not a first-hand visit',
  'Offensive language',
  'Advertising or spam',
  'Wrong place',
  'Something else',
] as const
