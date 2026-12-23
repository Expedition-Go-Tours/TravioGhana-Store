import { fetchWithAuth, ApiError } from './api'
import { getAuthToken, refreshAuthToken } from './auth'

/**
 * Public Stays routes live on the Stays API, not the Platform API. Production
 * reaches it through the same `/api` origin; local development can point
 * `VITE_STAYS_API_URL` at `http://localhost:5100/api` when the two services run
 * separately.
 */
const staysBase = String(import.meta.env.VITE_STAYS_API_URL || '').trim().replace(/\/+$/, '')

async function staysFetch(path: string, options: RequestInit = {}): Promise<Response> {
  if (!staysBase) return fetchWithAuth(path, options)
  const base = /^https?:\/\/[^/]+$/.test(staysBase) ? `${staysBase}/api` : staysBase
  const hasBody = options.body != null
  const doFetch = (token: string | null) => fetch(`${base}${path}`, {
    ...options,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers as Record<string, string> | undefined),
    },
  })
  const token = await getAuthToken()
  let res = await doFetch(token)
  if (res.status === 401 && token) {
    const next = await refreshAuthToken().catch(() => null)
    if (next) res = await doFetch(next)
  }
  return res
}

export type ApiStay = {
  id: string
  slug: string
  name: string
  type?: string | null
  city?: string
  area?: string
  region?: string
  country?: string
  description?: string
  address?: string
  photos?: string[]
  coverPhoto?: string | null
  features?: string[]
  categories?: string[]
  priceGhs?: number
  priceUsd?: number
  sourceCurrency?: string
  roomCount?: number
  maxGuests?: number
  cancellationPolicy?: Record<string, unknown>
  rooms?: ApiRoom[]
  revision?: number
  createdAt?: string | null
  updatedAt?: string | null
}

export type ApiRatePlan = {
  id: string
  name: string
  priceGhs: number
  priceUsd: number
  minStay?: number | null
  maxStay?: number | null
  cancellationPolicy?: Record<string, unknown>
}

export type ApiRoom = {
  id: string
  name: string
  kind?: string
  count?: number
  adults?: number
  children?: number
  beds?: string | null
  size?: string | number | null
  bathroom?: string | null
  meal?: string | null
  amenities?: string[]
  priceGhs?: number
  priceUsd?: number
  cancellationPolicy?: Record<string, unknown>
  ratePlans?: ApiRatePlan[]
}

export type ApiAvailabilityRatePlan = {
  ratePlanId: string | null
  ratePlanName: string | null
  available: boolean
  amount?: number
  sourceAmount?: number
  sourceCurrency?: string
  fxRate?: number
  cancellationPolicy?: Record<string, unknown>
  reason?: string
}

export type ApiAvailabilityRoom = {
  id: string
  name: string
  kind?: string
  adults?: number
  children?: number
  available: boolean
  ratePlans: ApiAvailabilityRatePlan[]
}

export type ApiAvailability = {
  propertyId: string
  slug: string
  checkIn: string
  checkOut: string
  nights: number
  travellers: { adults: number; childAges: Array<number | null>; totalGuests: number }
  rooms: ApiAvailabilityRoom[]
  currency: string
}

export type ApiCalendarDayStatus = 'available' | 'limited' | 'sold_out' | 'closed'

export type ApiCalendarRatePlan = {
  ratePlanId: string | null
  ratePlanName: string | null
  available: boolean
  availableCount: number
  capacity?: number
  closed?: boolean
  minStay?: number | null
  maxStay?: number | null
  closedToArrival?: boolean
  closedToDeparture?: boolean
}

export type ApiCalendarRoom = {
  id: string
  name: string
  kind?: string
  adults?: number
  children?: number
  capacity?: number
  booked?: number
  available: boolean
  availableCount: number
  closed?: boolean
  ratePlans: ApiCalendarRatePlan[]
}

export type ApiCalendarDay = {
  date: string
  status: ApiCalendarDayStatus
  availableRooms: number
  totalRooms: number
  availableRoomTypes?: number
  closed?: boolean
  minStay?: number | null
  maxStay?: number | null
  closedToArrival?: boolean
  closedToDeparture?: boolean
  rooms?: ApiCalendarRoom[]
}

export type ApiAvailabilityCalendar = {
  propertyId: string
  slug: string
  from: string
  to: string
  currency: string
  timezone?: string
  travellers?: { adults: number; childAges: Array<number | null>; totalGuests: number }
  days: ApiCalendarDay[]
}

export type ApiQuote = {
  propertyId: string
  slug: string
  roomId: string
  roomName?: string | null
  ratePlanId?: string | null
  ratePlanName?: string | null
  checkIn: string
  checkOut: string
  nights: number
  total: number
  currency: 'USD'
  sourceCurrency: string
  sourceAmount: number
  amount: number
  fxRate: number
  breakdown?: Record<string, number>
  cancellationPolicy?: Record<string, unknown>
}

export type ApiStayBooking = {
  id: string
  bookingNumber: string
  reference?: string
  propertyId: string
  propertyName?: string
  propertyAddress?: string | null
  propertyCoverPhoto?: string | null
  guest?: string
  guestName?: string
  guestFirstName?: string | null
  guestLastName?: string | null
  guestEmail?: string
  guestPhone?: string
  supplierId?: string | null
  propertySlug?: string | null
  room?: string
  roomId?: string | null
  roomName?: string | null
  ratePlanId?: string | null
  ratePlanName?: string | null
  from?: string
  to?: string
  checkIn: string
  checkOut: string
  nights: number
  guests: number
  adults?: number
  children?: number
  childAges?: Array<number | null>
  rooms?: number
  amount: number
  currency: string
  status: string
  paymentStatus: string
  origin?: string
  paymentTiming?: 'now' | 'later'
  paymentDueAt?: string | null
  holdExpiresAt?: string | null
  cancellationPolicy?: Record<string, unknown> | null
  note?: string
  reason?: string
  cancelledBy?: string | null
  refundAmount?: number | null
  refundStatus?: string | null
  specialRequests?: string
  payment?: {
    id: string
    provider: string
    purpose?: string
    status: string
    amount: number
    currency: string
    sourceAmountGhs?: number | null
    fxRate?: number | null
    paymentDueAt?: string | null
    paidAt?: string | null
  } | null
  paymentLink?: string | null
  refunds?: ApiStayRefund[]
  review?: {
    id: string
    rating: number
    text: string
    status: string
    createdAt?: string
    updatedAt?: string
  } | null
  createdAt?: string
  updatedAt?: string
}

export type ApiStayReview = {
  id: string
  propertyId: string
  propertyName: string
  propertySlug?: string | null
  propertyPhoto?: string | null
  bookingId?: string | null
  bookingNumber?: string | null
  roomName?: string | null
  checkIn?: string | null
  checkOut?: string | null
  nights?: number | null
  guestName?: string
  rating: number
  text: string
  status: string
  reply?: string | null
  repliedAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export type ApiStayRefund = {
  id: string
  amount: number
  currency: string
  status: string
  reason?: string | null
  completedAt?: string | null
  createdAt?: string
}

async function read<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(body?.message || body?.error || 'Request failed', res.status)
  }
  return body?.data as T
}

export async function listStays(filters: Record<string, string | number | undefined> = {}): Promise<ApiStay[]> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const query = params.toString()
  const res = await staysFetch(`/travioghana/stays${query ? `?${query}` : ''}`)
  const data = await read<{ stays: ApiStay[] }>(res)
  return data.stays || []
}

export async function getStay(slug: string): Promise<ApiStay> {
  const res = await staysFetch(`/travioghana/stays/${encodeURIComponent(slug)}`)
  const data = await read<{ stay: ApiStay }>(res)
  return data.stay
}

export async function getAvailability(
  slug: string,
  query: { checkIn: string; checkOut: string; adults: number; children?: number; childAges?: Array<number | null>; rooms?: number },
): Promise<ApiAvailability> {
  const params = new URLSearchParams({
    checkIn: query.checkIn,
    checkOut: query.checkOut,
    adults: String(query.adults),
    children: String(query.children || 0),
    rooms: String(query.rooms || 1),
  })
  // The backend's traveller parser expects a real array; repeated query keys
  // are what Express turns into one.
  for (const age of query.childAges || []) {
    if (age !== null && age !== undefined && Number.isFinite(Number(age))) {
      params.append('childAges', String(age))
    }
  }
  const res = await staysFetch(`/travioghana/stays/${encodeURIComponent(slug)}/availability?${params.toString()}`)
  return read(res)
}

export async function getAvailabilityCalendar(
  slug: string,
  query: {
    from: string
    to: string
    adults: number
    children?: number
    childAges?: Array<number | null>
    rooms?: number
  },
): Promise<ApiAvailabilityCalendar> {
  const params = new URLSearchParams({
    from: query.from,
    to: query.to,
    adults: String(query.adults),
    children: String(query.children || 0),
    rooms: String(query.rooms || 1),
  })
  for (const age of query.childAges || []) {
    if (age !== null && age !== undefined && Number.isFinite(Number(age))) {
      params.append('childAges', String(age))
    }
  }
  const res = await staysFetch(
    `/travioghana/stays/${encodeURIComponent(slug)}/availability-calendar?${params.toString()}`,
  )
  return read(res)
}

export async function quoteStay(payload: Record<string, unknown>): Promise<ApiQuote> {
  const res = await staysFetch('/travioghana/stays/quote', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  const data = await read<{ quote: ApiQuote }>(res)
  return data.quote
}

export async function createStayBooking(payload: Record<string, unknown>): Promise<{
  booking: ApiStayBooking
  paymentLink?: string | null
  paymentTiming?: 'now' | 'later'
  paymentProvider?: string
}> {
  const res = await staysFetch('/travioghana/stays/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return read(res)
}

export async function getStayBooking(id: string): Promise<ApiStayBooking> {
  const res = await staysFetch(`/travioghana/stays/bookings/${encodeURIComponent(id)}`)
  const data = await read<{ booking: ApiStayBooking }>(res)
  return data.booking
}

export async function listMyStayBookings(): Promise<ApiStayBooking[]> {
  const res = await staysFetch('/travioghana/stays/bookings')
  const data = await read<{ bookings: ApiStayBooking[] }>(res)
  return data.bookings || []
}

export async function listMyStayReviews(): Promise<ApiStayReview[]> {
  const res = await staysFetch('/travioghana/stays/reviews/mine')
  const data = await read<{ reviews: ApiStayReview[] }>(res)
  return data.reviews || []
}

export async function createStayReview(
  bookingId: string,
  payload: { rating: number; text?: string },
): Promise<ApiStayReview> {
  const res = await staysFetch(
    `/travioghana/stays/bookings/${encodeURIComponent(bookingId)}/review`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
  const data = await read<{ review: ApiStayReview }>(res)
  return data.review
}

export type ApiSavedStay = ApiStay & { addedAt?: string }

export async function listSavedStays(): Promise<ApiSavedStay[]> {
  const res = await staysFetch('/travioghana/stays/wishlist')
  const data = await read<{ stays: ApiSavedStay[] }>(res)
  return data.stays || []
}

export async function addSavedStay(propertyId: string): Promise<void> {
  const res = await staysFetch(`/travioghana/stays/wishlist/${encodeURIComponent(propertyId)}`, {
    method: 'POST',
  })
  await read(res)
}

export async function removeSavedStay(propertyId: string): Promise<void> {
  const res = await staysFetch(`/travioghana/stays/wishlist/${encodeURIComponent(propertyId)}`, {
    method: 'DELETE',
  })
  await read(res)
}

export async function createStayPaymentIntent(
  bookingId: string,
  idempotencyKey?: string,
): Promise<{
  clientSecret?: string
  publishableKey?: string | null
  alreadyPaid?: boolean
}> {
  const res = await staysFetch(`/travioghana/stays/bookings/${encodeURIComponent(bookingId)}/payment-intent`, {
    method: 'POST',
    ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
  })
  return read(res)
}

export async function createStayPaypalOrder(
  bookingId: string,
  idempotencyKey?: string,
): Promise<{
  approvalUrl?: string
  orderId?: string
  alreadyPaid?: boolean
}> {
  const res = await staysFetch(`/travioghana/stays/bookings/${encodeURIComponent(bookingId)}/paypal-order`, {
    method: 'POST',
    ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
  })
  return read(res)
}

export async function captureStayPaypal(
  bookingId: string,
  orderId?: string,
): Promise<{
  booking?: ApiStayBooking
  alreadyPaid?: boolean
  duplicate?: boolean
}> {
  const res = await staysFetch(`/travioghana/stays/bookings/${encodeURIComponent(bookingId)}/paypal-capture`, {
    method: 'POST',
    ...(orderId ? { body: JSON.stringify({ orderId }) } : {}),
  })
  return read(res)
}

export async function cancelStayBooking(
  bookingId: string,
  payload: { reason?: string; note?: string } = {},
): Promise<{ booking: ApiStayBooking; refund?: ApiStayRefund | null; refundAmount?: number; refundKind?: string }> {
  const res = await staysFetch(`/travioghana/stays/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return read(res)
}

export async function getStayPaymentLink(token: string): Promise<{
  booking: ApiStayBooking
  paymentLinkToken?: string
}> {
  const res = await staysFetch(`/travioghana/stays/payments/${encodeURIComponent(token)}`)
  return read(res)
}
