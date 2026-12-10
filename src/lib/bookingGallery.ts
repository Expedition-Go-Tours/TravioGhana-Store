/**
 * Client wrapper for `/api/booking-gallery`.
 *
 * SerpApi's Booking engine only carries one thumbnail. The route searches
 * Google Images for the Booking.com listing and returns the real cf.bstatic.com
 * gallery photos, so the detail page can mirror the property's Booking images.
 */

export interface BookingGalleryData {
  propertyName: string | null
  images: string[]
  thumbnail: string | null
}

export type BookingGalleryStatus =
  | 'ok'
  | 'empty'
  | 'not_configured'
  | 'quota'
  | 'invalid'
  | 'unavailable'

export interface BookingGalleryOutcome {
  status: BookingGalleryStatus
  data: BookingGalleryData | null
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isBookingGalleryData(value: unknown): value is BookingGalleryData {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>
  return (
    isNullableString(data.propertyName)
    && isNullableString(data.thumbnail)
    && Array.isArray(data.images)
    && data.images.every((image) => typeof image === 'string' && image.startsWith('https://'))
  )
}

function statusFromReason(reason: unknown): BookingGalleryStatus {
  switch (reason) {
    case 'not_configured':
    case 'quota':
    case 'invalid':
      return reason
    default:
      return 'unavailable'
  }
}

function statusFromResponse(response: Response): BookingGalleryStatus {
  if (response.status === 429) return 'quota'
  if (response.status === 503) return 'not_configured'
  if (response.status === 400) return 'invalid'
  return 'unavailable'
}

export async function fetchBookingGallery(
  propertyName: string,
  city: string,
  signal?: AbortSignal,
): Promise<BookingGalleryOutcome> {
  const name = propertyName.trim()
  const area = city.trim()
  if (!name || !area) return { status: 'invalid', data: null }

  const query = new URLSearchParams({ name, city: area })
  let response: Response
  try {
    response = await fetch(`/api/booking-gallery?${query.toString()}`, {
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
  if (!isBookingGalleryData(body.data)) {
    return { status: 'unavailable', data: null }
  }

  return {
    status: body.data.images.length > 0 ? 'ok' : 'empty',
    data: body.data,
  }
}
