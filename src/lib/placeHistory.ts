import { useSyncExternalStore } from 'react'
import { readGated, writeGated } from './consentGatedStorage'
import type { PlaceTag } from '../hooks/usePlaces'

export interface RecentPlace {
  /** Venue id, when the history entry was recorded after this field existed. */
  id?: string
  slug: string
  name: string
  image: string | null
  town: string | null
  region: string | null
  category: string | null
  /** Detail-page extras, optional so older stored entries keep working. */
  placeType?: string | null
  placeKind?: string | null
  listingGroup?: string | null
  primaryCategory?: string | null
  avgRating?: number | null
  reviewAvgRating?: number | null
  reviewCount?: number
  tripadvisorRating?: number | null
  tripadvisorReviewCount?: number | null
  startingPrice?: number | null
  tourCount?: number
  about?: string | null
  tags?: PlaceTag[]
  viewedAt: number
}

const KEY = 'eg_recent_places'
const MAX = 8

let snapshot: RecentPlace[] | null = null
const listeners = new Set<() => void>()

/** Most-recent first, de-duplicated by slug, cap at 8. */
export function readRecentPlaces(): RecentPlace[] {
  const raw = readGated(KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is RecentPlace => !!item && typeof item.slug === 'string' && typeof item.name === 'string')
      .sort((a, b) => (b.viewedAt || 0) - (a.viewedAt || 0))
      .slice(0, MAX)
  } catch {
    return []
  }
}

function getSnapshot(): RecentPlace[] {
  if (!snapshot) snapshot = readRecentPlaces()
  return snapshot
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Clear this browser's recently viewed places. */
export function clearRecentPlaces(): RecentPlace[] {
  writeGated(KEY, JSON.stringify([]))
  snapshot = []
  for (const listener of listeners) listener()
  return snapshot
}

/** "just now", "12m ago", "2h ago", "yesterday" … for the Continue Exploring card. */
export function formatRecentViewedTime(viewedAt: number, now: number = Date.now()): string {
  const elapsed = Math.max(0, now - viewedAt)
  const minutes = Math.floor(elapsed / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days}d ago`
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(viewedAt))
}

/** Record a place view and return the updated list (current place included). */
export function recordRecentPlace(place: Omit<RecentPlace, 'viewedAt'>): RecentPlace[] {
  const next = [
    { ...place, viewedAt: Date.now() },
    ...getSnapshot().filter((item) => item.slug !== place.slug),
  ].slice(0, MAX)
  writeGated(KEY, JSON.stringify(next))
  snapshot = next
  for (const listener of listeners) listener()
  return next
}

/** Reactive recent-place history for detail pages. */
export function useRecentPlaces(): RecentPlace[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
