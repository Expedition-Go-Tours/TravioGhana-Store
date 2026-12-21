/**
 * Pure entity content builders mirrored from
 * Expedition-Go-Backend-v2/src/core/services/entityContent.js.
 *
 * Keep outputs identical — src/test/entityContent.test.ts and the backend's
 * __tests__/unit/entityContent.test.js share the same fixtures so prerender
 * HTML and the hydrated SPA never disagree on FAQs or structured data.
 */

export const DAYS: ReadonlyArray<readonly [string, string]> = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
]

const PRICE_BAND_LABELS: Record<number, string> = {
  1: '$ (budget)',
  2: '$$ (mid-range)',
  3: '$$$ (upscale)',
  4: '$$$$ (fine dining)',
}

export function humanizeToken(value: unknown): string {
  return String(value == null ? '' : value)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function titleCase(value: unknown): string {
  const text = humanizeToken(value)
  if (!text) return ''
  return text.replace(/\b[a-z]/g, (ch) => ch.toUpperCase())
}

export function formatList(items: Array<string | null | undefined>): string {
  const list = items.filter(Boolean) as string[]
  if (list.length === 0) return ''
  if (list.length === 1) return list[0]
  if (list.length === 2) return `${list[0]} and ${list[1]}`
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
}

export function priceRangeLabel(priceBand: unknown): string | null {
  const n = Number(priceBand)
  if (!Number.isInteger(n) || n < 1 || n > 4) return null
  return '$'.repeat(n)
}

export function priceBandDescription(priceBand: unknown): string | null {
  const n = Number(priceBand)
  if (!Number.isInteger(n) || !PRICE_BAND_LABELS[n]) return null
  return PRICE_BAND_LABELS[n]
}

type HourRange = [string, string]

export interface NormalizedHoursRow {
  day: string
  key: string
  ranges: HourRange[]
  value: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function parseDayRanges(raw: unknown): HourRange[] {
  if (raw == null || raw === false) return []
  if (isRecord(raw) && ('opens' in raw || 'closes' in raw)) {
    const opens = String(raw.opens || '').trim()
    const closes = String(raw.closes || '').trim()
    return opens && closes ? [[opens, closes]] : []
  }
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text || /^closed$/i.test(text)) return []
    const parts = text.split(/[,;]/).map((p) => p.trim()).filter(Boolean)
    const out: HourRange[] = []
    for (const part of parts) {
      const m = part.match(/^(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})$/)
      if (m) out.push([m[1], m[2]])
    }
    return out
  }
  if (!Array.isArray(raw)) return []
  if (raw.length >= 2 && !Array.isArray(raw[0]) && typeof raw[0] === 'string' && typeof raw[1] === 'string') {
    if (/\d{1,2}:\d{2}/.test(raw[0]) && /\d{1,2}:\d{2}/.test(raw[1])) return [[raw[0], raw[1]]]
  }
  const ranges: HourRange[] = []
  for (const entry of raw) {
    if (Array.isArray(entry) && entry.length >= 2) {
      const opens = String(entry[0] || '').trim()
      const closes = String(entry[1] || '').trim()
      if (opens && closes) ranges.push([opens, closes])
    } else if (typeof entry === 'string') {
      ranges.push(...parseDayRanges(entry))
    } else if (entry && typeof entry === 'object') {
      ranges.push(...parseDayRanges(entry))
    }
  }
  return ranges
}

export function normalizeHours(hours: unknown): NormalizedHoursRow[] {
  if (!isRecord(hours)) return []
  const rows: NormalizedHoursRow[] = []
  for (const [key, day] of DAYS) {
    const ranges = parseDayRanges(hours[key])
    if (ranges.length === 0) continue
    rows.push({
      day,
      key,
      ranges,
      value: ranges.map(([opens, closes]) => `${opens}–${closes}`).join(', '),
    })
  }
  return rows
}

export function formatHoursText(hours: unknown): string {
  return normalizeHours(hours)
    .map((row) => `${row.day} ${row.value}`)
    .join('; ')
}

export interface OpeningHoursNode {
  '@type': 'OpeningHoursSpecification'
  dayOfWeek: string[]
  opens: string
  closes: string
}

export function openingHoursSpecification(hours: unknown): OpeningHoursNode[] {
  const rows = normalizeHours(hours)
  const grouped = new Map<string, { opens: string; closes: string; days: string[] }>()
  for (const row of rows) {
    for (const [opens, closes] of row.ranges) {
      const key = `${opens}|${closes}`
      if (!grouped.has(key)) grouped.set(key, { opens, closes, days: [] })
      grouped.get(key)!.days.push(row.day)
    }
  }
  return [...grouped.values()].map((entry) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: entry.days.map((day) => `https://schema.org/${day}`),
    opens: entry.opens,
    closes: entry.closes,
  }))
}

export interface FaqItem {
  question: string
  answer: string
}

export interface CrawlerReview {
  author: string
  rating: number | null
  title: string | null
  body: string
  date: string | null
}

export interface RawReview {
  id?: string
  rating?: number | null
  title?: string | null
  body?: string | null
  author?: { name?: string | null } | null
  createdAt?: string | null
  visitedAt?: string | null
  isSample?: boolean
  externalSource?: string | null
}

export function pickCrawlerReviews(
  payload: { reviews?: RawReview[] | null } | null | undefined,
  limit = 3,
): CrawlerReview[] {
  const rows = payload && Array.isArray(payload.reviews) ? payload.reviews : []
  return rows
    .filter(
      (review) =>
        review &&
        !review.isSample &&
        !review.externalSource &&
        String(review.body || '').trim().length > 0,
    )
    .map((review) => ({
      author: String(review.author?.name || 'Travio traveller').trim() || 'Travio traveller',
      rating:
        review.rating != null && Number.isFinite(Number(review.rating))
          ? Number(review.rating)
          : null,
      title: review.title ? String(review.title).trim() : null,
      body: String(review.body).trim().slice(0, 500),
      date: review.createdAt || review.visitedAt || null,
    }))
    .slice(0, Math.max(0, limit))
}

export interface RestaurantFaqInput {
  name?: string | null
  cuisines?: string[] | null
  dietary?: string[] | null
  hours?: unknown
  addressLine?: string | null
  city?: string | null
  region?: string | null
  country?: string | null
  priceBand?: number | null
  amenities?: string[] | null
}

export function buildRestaurantFaqs(venue: RestaurantFaqInput = {}): FaqItem[] {
  const name = String(venue.name || 'This restaurant').trim()
  const faqs: FaqItem[] = []

  const cuisines = (Array.isArray(venue.cuisines) ? venue.cuisines : []).map(humanizeToken).filter(Boolean)
  if (cuisines.length > 0) {
    let answer = `${name} serves ${formatList(cuisines)} cuisine.`
    const dietary = (Array.isArray(venue.dietary) ? venue.dietary : []).map(humanizeToken).filter(Boolean)
    if (dietary.length > 0) answer += ` Listed dietary options include ${formatList(dietary)}.`
    faqs.push({ question: `What kind of food does ${name} serve?`, answer })
  }

  const hoursRows = normalizeHours(venue.hours)
  if (hoursRows.length > 0) {
    faqs.push({
      question: `What are ${name}'s opening hours?`,
      answer: `Opening hours: ${formatHoursText(venue.hours)}.`,
    })
  }

  const locationParts = [venue.addressLine, venue.city, venue.region]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
  if (locationParts.length > 0) {
    locationParts.push(venue.country || 'Ghana')
    faqs.push({
      question: `Where is ${name} located?`,
      answer: `${name} is located at ${locationParts.join(', ')}.`,
    })
  }

  const price = priceBandDescription(venue.priceBand)
  if (price) {
    faqs.push({
      question: `What is the price range at ${name}?`,
      answer: `Prices at ${name} are in the ${price} range.`,
    })
  }

  const amenities = (Array.isArray(venue.amenities) ? venue.amenities : []).map((item) =>
    String(item || '').toLowerCase(),
  )
  if (amenities.some((a) => a === 'reservations' || a === 'accepts-reservations' || a === 'takes-reservations')) {
    faqs.push({
      question: `Does ${name} accept reservations?`,
      answer: `Yes — reservations are listed among ${name}'s amenities.`,
    })
  }
  if (amenities.some((a) => a === 'wheelchair-accessible')) {
    faqs.push({
      question: `Is ${name} wheelchair accessible?`,
      answer: `Yes — ${name} lists wheelchair access among its amenities.`,
    })
  }

  return faqs.slice(0, 6)
}

export interface PlaceFaqInput {
  name?: string | null
  town?: string | null
  city?: string | null
  region?: string | null
  country?: string | null
  visit?: {
    background?: string | null
    hours?: string | null
    hoursAdvisory?: string | null
    address?: string | null
    visitorNotes?: string | null
    accessNote?: string | null
    bookingNotes?: string | null
  } | null
  visitInfo?: {
    background?: string | null
    hours?: string | null
    hoursAdvisory?: string | null
    address?: string | null
    visitorNotes?: string | null
    accessNote?: string | null
    bookingNotes?: string | null
  } | null
}

export function buildPlaceFaqs(place: PlaceFaqInput = {}, options: { toursCount?: number } = {}): FaqItem[] {
  const name = String(place.name || 'This place').trim()
  const visit = place.visit || place.visitInfo || {}
  const faqs: FaqItem[] = []

  const region = place.region
    ? /region$/i.test(String(place.region)) ? String(place.region) : `${place.region} Region`
    : null
  const locationParts = [place.town || place.city, region]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
  if (locationParts.length > 0) {
    locationParts.push(place.country || 'Ghana')
    const address = visit.address ? ` Address: ${String(visit.address).trim()}.` : ''
    faqs.push({
      question: `Where is ${name} located?`,
      answer: `${name} is in ${locationParts.join(', ')}.${address}`,
    })
  }

  if (visit.hours) {
    const advisory = visit.hoursAdvisory ? ` (${String(visit.hoursAdvisory).trim()})` : ''
    faqs.push({
      question: `What are the opening hours of ${name}?`,
      answer: `${String(visit.hours).trim()}${advisory}`,
    })
  }

  const notes = [visit.visitorNotes, visit.accessNote, visit.bookingNotes]
    .map((value) => String(value || '').trim())
    .filter(Boolean)
  if (notes.length > 0) {
    faqs.push({
      question: `What should I know before visiting ${name}?`,
      answer: notes.join(' ').slice(0, 600),
    })
  }

  const toursCount = Number(options.toursCount) || 0
  if (toursCount > 0) {
    faqs.push({
      question: `Are there tours that include ${name}?`,
      answer: `Yes — ${toursCount} bookable ${toursCount === 1 ? 'tour is' : 'tours are'} listed on Travio Ghana with ${name} as part of the itinerary.`,
    })
  }

  return faqs.slice(0, 5)
}

export interface CityHubFaqInput {
  city?: string | null
  counts?: { restaurants?: number; places?: number; tours?: number; total?: number } | null
  restaurants?: Array<{ name?: string | null }> | null
  places?: Array<{ name?: string | null }> | null
  tours?: Array<{ name?: string | null }> | null
  blurb?: string | null
  travelTip?: string | null
}

export function buildCityHubFaqs(
  hub: CityHubFaqInput = {},
  options: { vertical?: string | null } = {},
): FaqItem[] {
  const city = String(hub.city || '').trim() || 'this city'
  const counts = hub.counts || {}
  const faqs: FaqItem[] = []
  const topNames = (items: Array<{ name?: string | null }> | null | undefined) =>
    (items || []).slice(0, 3).map((item) => item && item.name).filter(Boolean) as string[]

  if (hub.blurb) {
    faqs.push({ question: `What is ${city} known for?`, answer: String(hub.blurb).trim() })
  }

  const restaurantNames = topNames(hub.restaurants)
  if (Number(counts.restaurants) > 0) {
    faqs.push({
      question: `What restaurants are listed in ${city}?`,
      answer: `Travio Ghana lists ${counts.restaurants} ${counts.restaurants === 1 ? 'restaurant' : 'restaurants'} in ${city}${restaurantNames.length ? `, including ${formatList(restaurantNames)}` : ''}.`,
    })
  }

  const placeNames = topNames(hub.places)
  if (Number(counts.places) > 0) {
    faqs.push({
      question: `What places can I visit in ${city}?`,
      answer: `Places to visit in ${city} include ${placeNames.length ? formatList(placeNames) : `${counts.places} listed attractions`}.`,
    })
  }

  const tourNames = topNames(hub.tours)
  if (Number(counts.tours) > 0) {
    faqs.push({
      question: `Are there tours in ${city}?`,
      answer: `Yes — ${counts.tours} bookable ${counts.tours === 1 ? 'tour is' : 'tours are'} listed in ${city}${tourNames.length ? `, including ${formatList(tourNames)}` : ''}.`,
    })
  }

  if (hub.travelTip && (!options.vertical || options.vertical === 'overview')) {
    faqs.push({ question: `How do I get around ${city}?`, answer: String(hub.travelTip).trim() })
  }

  return faqs.slice(0, 5)
}

export function amenityLabel(value: unknown): string {
  return titleCase(value)
}
