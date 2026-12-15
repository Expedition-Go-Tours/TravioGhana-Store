/**
 * Client wrapper for `/api/google-reviews`.
 *
 * The property token comes from the Google Hotels matcher manifest; the route
 * asks SerpApi's `google_hotels_reviews` engine for the most helpful reviews
 * and keeps the positive, text-bearing ones.
 */

export interface GoogleReviewQuote {
  id: string
  quote: string
  score: number
  date: string | null
  author: string | null
}

export interface GoogleReviewsData {
  reviews: GoogleReviewQuote[]
}

export type GoogleReviewsStatus =
  | 'ok'
  | 'empty'
  | 'not_configured'
  | 'quota'
  | 'invalid'
  | 'unavailable'

export interface GoogleReviewsOutcome {
  status: GoogleReviewsStatus
  data: GoogleReviewsData | null
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isGoogleReviewQuote(value: unknown): value is GoogleReviewQuote {
  if (!value || typeof value !== 'object') return false
  const review = value as Record<string, unknown>
  return (
    typeof review.id === 'string'
    && typeof review.quote === 'string'
    && typeof review.score === 'number'
    && Number.isFinite(review.score)
    && isNullableString(review.date)
    && isNullableString(review.author)
  )
}

function isGoogleReviewsData(value: unknown): value is GoogleReviewsData {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>
  return Array.isArray(data.reviews) && data.reviews.every(isGoogleReviewQuote)
}

function statusFromReason(reason: unknown): GoogleReviewsStatus {
  switch (reason) {
    case 'not_configured':
    case 'quota':
    case 'invalid':
      return reason
    default:
      return 'unavailable'
  }
}

function statusFromResponse(response: Response): GoogleReviewsStatus {
  if (response.status === 429) return 'quota'
  if (response.status === 503) return 'not_configured'
  if (response.status === 400) return 'invalid'
  return 'unavailable'
}

export async function fetchGoogleReviews(
  propertyToken: string,
  signal?: AbortSignal,
): Promise<GoogleReviewsOutcome> {
  const token = propertyToken.trim()
  if (!token) return { status: 'invalid', data: null }

  const query = new URLSearchParams({ propertyToken: token })
  let response: Response
  try {
    response = await fetch(`/api/google-reviews?${query.toString()}`, {
      headers: { accept: 'application/json' },
      signal,
    })
  } catch {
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
  if (!isGoogleReviewsData(body.data)) {
    return { status: 'unavailable', data: null }
  }

  return {
    status: body.data.reviews.length > 0 ? 'ok' : 'empty',
    data: body.data,
  }
}
