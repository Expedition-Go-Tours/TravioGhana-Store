import { useSyncExternalStore } from 'react'
import { readGated, writeGated } from './consentGatedStorage'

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
  avgRating?: number | null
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
