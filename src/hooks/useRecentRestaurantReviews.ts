import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query'
import { apiFetch } from '../lib/api'

export interface RecentRestaurantReview {
  id: string
  venueId: string
  venueName: string
  venueSlug: string
  venueCity: string | null
  /** Venue artwork for the review card, with a neutral fallback in the UI. */
  venueCoverPhoto: string | null
  rating: number
  title: string | null
  body: string | null
  createdAt: string
  author: { name: string | null; photoURL: string | null }
  verified: boolean
}

export interface RecentRestaurantReviewStats {
  averageRating: number | null
  totalReviews: number
}

export interface RecentRestaurantReviewsPage {
  reviews: RecentRestaurantReview[]
  /** Whole-feed totals, independent of the current cursor page. */
  stats: RecentRestaurantReviewStats
  pagination: {
    limit: number
    hasMore: boolean
    nextCursor: string | null
  }
}

const PAGE_SIZE = 24

/**
 * Interleave recent reviews so the homepage rail never stacks one restaurant:
 * take at most two reviews per venue, then deal them round-robin across venues.
 * Returns up to `limit` cards.
 */
export function mixRecentReviews<T extends { venueId: string }>(reviews: T[], limit = 6): T[] {
  const groups = new Map<string, T[]>()
  for (const review of reviews) {
    const list = groups.get(review.venueId) ?? []
    if (list.length < 2) list.push(review)
    groups.set(review.venueId, list)
  }
  const lists = [...groups.values()]
  const out: T[] = []
  let round = 0
  while (out.length < limit) {
    let added = false
    for (const list of lists) {
      if (out.length >= limit) break
      const item = list[round]
      if (!item) continue
      if (
        out.length >= 2 &&
        out[out.length - 1].venueId === item.venueId &&
        out[out.length - 2].venueId === item.venueId
      ) {
        continue
      }
      out.push(item)
      added = true
    }
    if (!added) break
    round += 1
  }
  return out
}

/** Exported for tests and for any server renderer that needs the same URL. */
export function buildRecentRestaurantReviewsPath(cursor?: string | null): string {
  const params = new URLSearchParams()
  params.set('brand', 'ghana')
  params.set('limit', String(PAGE_SIZE))
  if (cursor) params.set('cursor', cursor)
  return `/v1/restaurant-venues/reviews?${params.toString()}`
}

/** Approved reviews from across the Ghana restaurant guide, newest first. */
export function useRecentRestaurantReviews() {
  return useInfiniteQuery<
    RecentRestaurantReviewsPage,
    Error,
    InfiniteData<RecentRestaurantReviewsPage, string | undefined>,
    readonly unknown[],
    string | undefined
  >({
    queryKey: ['recent-restaurant-reviews'],
    queryFn: ({ pageParam }) =>
      apiFetch<RecentRestaurantReviewsPage>(buildRecentRestaurantReviewsPath(pageParam)),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.nextCursor ?? undefined : undefined,
    staleTime: 60_000,
  })
}
