/**
 * Client wrapper for the storefront's `/api/booking-reviews` route.
 *
 * SerpApi's Booking.com engine only exposes aggregate scores and review counts,
 * so review text comes from SearchApi.io's `booking_reviews` engine through our
 * own middleware. The key stays server-side; this module only normalises the
 * response and maps failures to a fallback-friendly status.
 */

export interface BookingReviewCategory {
  label: string
  score: number
}

export interface BookingReviewQuote {
  id: string
  title: string | null
  quote: string
  score: number
  date: string | null
  author: string | null
  country: string | null
  travellerType: string | null
  stayDate: string | null
}

export interface BookingReviewsData {
  propertyName: string | null
  rating: number | null
  reviewsCount: number | null
  categories: BookingReviewCategory[]
  reviews: BookingReviewQuote[]
}

export type BookingReviewsStatus =
  | 'ok'
  | 'empty'
  | 'not_configured'
  | 'quota'
  | 'invalid'
  | 'unavailable'

export interface BookingReviewsOutcome {
  status: BookingReviewsStatus
  data: BookingReviewsData | null
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value))
}

function isReviewCategory(value: unknown): value is BookingReviewCategory {
  if (!value || typeof value !== 'object') return false
  const category = value as Record<string, unknown>
  return typeof category.label === 'string' && isNullableNumber(category.score) && category.score !== null
}

function isReviewQuote(value: unknown): value is BookingReviewQuote {
  if (!value || typeof value !== 'object') return false
  const review = value as Record<string, unknown>
  return (
    typeof review.id === 'string'
    && isNullableString(review.title)
    && typeof review.quote === 'string'
    && typeof review.score === 'number'
    && Number.isFinite(review.score)
    && isNullableString(review.date)
    && isNullableString(review.author)
    && isNullableString(review.country)
    && isNullableString(review.travellerType)
    && isNullableString(review.stayDate)
  )
}

function isBookingReviewsData(value: unknown): value is BookingReviewsData {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>
  return (
    isNullableString(data.propertyName)
    && isNullableNumber(data.rating)
    && isNullableNumber(data.reviewsCount)
    && Array.isArray(data.categories)
    && data.categories.every(isReviewCategory)
    && Array.isArray(data.reviews)
    && data.reviews.every(isReviewQuote)
  )
}

function statusFromReason(reason: unknown): BookingReviewsStatus {
  switch (reason) {
    case 'not_configured':
    case 'quota':
    case 'invalid':
      return reason
    default:
      return 'unavailable'
  }
}

function statusFromResponse(response: Response): BookingReviewsStatus {
  if (response.status === 429) return 'quota'
  if (response.status === 503) return 'not_configured'
  if (response.status === 400) return 'invalid'
  return 'unavailable'
}

export async function fetchBookingReviews(
  propertyUrl: string,
  signal?: AbortSignal,
): Promise<BookingReviewsOutcome> {
  const url = propertyUrl.trim()
  if (!url) return { status: 'invalid', data: null }

  let response: Response
  try {
    response = await fetch(`/api/booking-reviews?url=${encodeURIComponent(url)}`, {
      headers: { accept: 'application/json' },
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { status: 'unavailable', data: null }
    }
    return { status: 'unavailable', data: null }
  }

  if (!response.ok) {
    return { status: statusFromResponse(response), data: null }
  }

  const body = (await response.json().catch(() => null)) as
    | { ok?: boolean; reason?: string; data?: unknown }
    | null
  if (!body || body.ok !== true) {
    return { status: statusFromReason(body?.reason), data: null }
  }
  if (!isBookingReviewsData(body.data)) {
    return { status: 'unavailable', data: null }
  }

  return {
    status: body.data.reviews.length > 0 ? 'ok' : 'empty',
    data: body.data,
  }
}
