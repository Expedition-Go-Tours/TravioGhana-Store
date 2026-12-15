import { useCallback, useSyncExternalStore } from 'react'
import { readGated, writeGated } from '../lib/consentGatedStorage'

/**
 * Local saved-stays list.
 *
 * The stays vertical has no account wishlist endpoint yet, so saves are local
 * to this device (consent-gated like the tour/restaurant wishlist). The module
 * store keeps every StayCard and the detail page in sync without threading a
 * provider through the page.
 */
const STORAGE_KEY = 'expedition_go_saved_stays'

function readIds(): string[] {
  try {
    const raw = readGated(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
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

export function toggleSavedStay(id: string): boolean {
  const next = ids.includes(id) ? ids.filter((savedId) => savedId !== id) : [id, ...ids]
  persist(next)
  return next.includes(id)
}

export function useSavedStays() {
  const saved = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  )

  const isSaved = useCallback((id: string) => saved.includes(id), [saved])
  const toggle = useCallback((id: string) => toggleSavedStay(id), [])

  return { saved, isSaved, toggle }
}
