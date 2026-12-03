import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { STAYS_BY_ID, type Stay } from '../data/stays'
import { readGated, removeGated, writeGated } from '../lib/consentGatedStorage'

/**
 * Locally viewed stays, newest first.
 *
 * The stays vertical has no account history endpoint yet, so the "Continue
 * where you left off" rail is device-local like the saved-stays list. Only the
 * stay id is stored: the catalogue is static and resolving through
 * `STAYS_BY_ID` keeps prices, photos and availability fresh.
 */
const STORAGE_KEY = 'expedition_go_viewed_stays'
const MAX_ITEMS = 12

function readIds(): string[] {
  try {
    const raw = readGated(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((id): id is string => typeof id === 'string' && STAYS_BY_ID.has(id))
      .slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

let ids = readIds()
let snapshot = ids
const listeners = new Set<() => void>()

function notify() {
  snapshot = ids
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function persist(next: string[]) {
  ids = next
  writeGated(STORAGE_KEY, JSON.stringify(next))
  notify()
}

/** Record a stay detail view, moving it to the front of the history. */
export function addViewedStay(id: string): void {
  if (!id || !STAYS_BY_ID.has(id)) return
  persist([id, ...ids.filter((viewedId) => viewedId !== id)].slice(0, MAX_ITEMS))
}

export function clearViewedStays(): void {
  ids = []
  removeGated(STORAGE_KEY)
  notify()
}

export function useViewedStays() {
  const viewedIds = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  )

  const stays = useMemo(
    () =>
      viewedIds
        .map((id) => STAYS_BY_ID.get(id))
        .filter((stay): stay is Stay => Boolean(stay)),
    [viewedIds],
  )

  const clear = useCallback(() => clearViewedStays(), [])

  return { stays, viewedIds, clear }
}
