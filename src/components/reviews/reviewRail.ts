import { toCalendarDate } from '../../lib/calendarDate'

/**
 * One review card's worth of data, normalised across the three shapes the
 * detail pages load: Travio reviews, imported external paraphrases and sample
 * reviews. The rail renders these with one component, so all of them sit in
 * the same horizontal swipe — no per-source partition.
 */
export interface RailReview {
  id: string
  rating: number
  authorName: string
  /** 1–2 letter avatar initial derived from the author name. */
  initial: string
  dateLabel: string | null
  text: string
  verified: boolean
  isSample: boolean
  /** "from TravioGhana" for fictional samples; "Tripadvisor"/"Google Maps" otherwise. */
  sourceLabel: string | null
}

/** The common subset the place and restaurant review rows both expose. */
export interface RailReviewSource {
  id: string
  rating: number | null
  title: string | null
  body: string | null
  author: { name: string | null; photoURL: string | null }
  verified: boolean
  visitedAt: string | null
  createdAt: string
  externalPublishedOn?: string | null
  externalSource?: string | null
  isSample?: boolean
}

const EXTERNAL_SOURCE_LABELS: Record<string, string> = {
  TRIPADVISOR: 'Tripadvisor',
  GOOGLE_MAPS: 'Google Maps',
}

/**
 * Long-form date in the tour "What travellers loved" card's format
 * ("October 10, 2026"). Visit and publication dates are day-level calendar
 * dates stored at UTC midnight, so they are re-anchored with toCalendarDate
 * rather than shifted back a day for viewers west of UTC.
 */
function longDate(
  value: string | null | undefined,
  calendarDay = false,
): string | null {
  if (!value) return null
  const date = calendarDay ? toCalendarDate(value) : new Date(value)
  if (!date || Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function initialOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.slice(0, 2).map((part) => part[0] || '')
  return (letters.join('') || '?').toUpperCase()
}

/**
 * Deterministic fallback score for a review that carries no rating (an
 * unscored guest excerpt, for example): a stable 4 or 5 from the review id so
 * the card still shows its stars. Only affects the card — it never touches the
 * page's aggregate rating.
 */
function seededRating(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return hash % 2 === 0 ? 5 : 4
}

export function toRailReview(source: RailReviewSource): RailReview {
  const fictional = Boolean(source.isSample)
  const externalLabel = source.externalSource
    ? EXTERNAL_SOURCE_LABELS[source.externalSource] ?? 'Web review'
    : null
  const authorName =
    source.author.name?.trim() || (externalLabel ? `${externalLabel} reviewer` : 'Travio traveller')
  const externalDate = source.externalPublishedOn ?? null
  const reviewedOn = externalDate ?? source.visitedAt ?? null

  return {
    id: source.id,
    rating: source.rating ?? seededRating(source.id),
    authorName,
    initial: initialOf(authorName),
    dateLabel: longDate(reviewedOn ?? source.createdAt, Boolean(reviewedOn)),
    text: source.body ?? '',
    verified: source.verified,
    isSample: fictional,
    sourceLabel: fictional ? 'from TravioGhana' : externalLabel,
  }
}
