import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { STAYS_BY_ID, type Stay } from '../data/stays'
import { getAuthUserId, getStoredAuthUser, subscribeToAuthState } from '../lib/auth'
import { ApiError } from '../lib/api'
import {
  addSavedStay,
  listSavedStays,
  removeSavedStay,
} from '../lib/staysApi'
import { readGated, writeGated } from '../lib/consentGatedStorage'
import { getKnownStayById, mapApiStay } from './useStays'

/**
 * Saved stays wishlist.
 *
 * Deliberately separate from `WishlistContext` (tours/restaurants/places):
 * stays have their own table and endpoints in the Stays service, so saving a
 * property can never alter the tour wishlist count or share link. The list is
 * local-first, syncs live Travio properties to the account, and keeps
 * reference/Booking.com cards on this device only.
 */
const STORAGE_KEY = 'expedition_go_saved_stays'
const PENDING_KEY = 'expedition_go_saved_stays_pending'

export interface SavedStayItem {
  id: string
  /** Snapshot so the wishlist card survives an offline visit or unpublish. */
  stay?: Stay
  addedDate: string
}

interface PendingStayOp {
  userId: string
  id: string
  action: 'add' | 'remove'
  ts: number
}

function isStay(value: unknown): value is Stay {
  const stay = value as Stay | null
  return Boolean(
    stay
    && typeof stay === 'object'
    && typeof stay.id === 'string'
    && typeof stay.slug === 'string'
    && typeof stay.name === 'string',
  )
}

function resolveKnownStay(id: string): Stay | undefined {
  return STAYS_BY_ID.get(id) ?? getKnownStayById(id)
}

function normaliseEntry(value: unknown): SavedStayItem | null {
  if (typeof value === 'string') {
    return {
      id: value,
      stay: resolveKnownStay(value),
      // Legacy saves had no timestamp. Keep their array order; this date only
      // needs to sort below newly synced server rows.
      addedDate: new Date(0).toISOString(),
    }
  }
  if (!value || typeof value !== 'object') return null

  const entry = value as Partial<SavedStayItem>
  const id = typeof entry.id === 'string' ? entry.id : ''
  if (!id) return null

  return {
    id,
    stay: isStay(entry.stay) ? entry.stay : resolveKnownStay(id),
    addedDate: typeof entry.addedDate === 'string' && entry.addedDate
      ? entry.addedDate
      : new Date(0).toISOString(),
  }
}

function readItems(): SavedStayItem[] {
  try {
    const raw = readGated(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .map(normaliseEntry)
      .filter((entry): entry is SavedStayItem => Boolean(entry))
  } catch {
    return []
  }
}

function readPendingOps(): PendingStayOp[] {
  try {
    const raw = readGated(PENDING_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is PendingStayOp => Boolean(
        entry
        && typeof entry === 'object'
        && typeof (entry as PendingStayOp).userId === 'string'
        && typeof (entry as PendingStayOp).id === 'string'
        && ((entry as PendingStayOp).action === 'add' || (entry as PendingStayOp).action === 'remove'),
      ))
      : []
  } catch {
    return []
  }
}

function savePendingOps(ops: PendingStayOp[]) {
  try {
    writeGated(PENDING_KEY, JSON.stringify(ops))
  } catch {
    /* ignore (private browsing / storage full) */
  }
}

let items = readItems()
let snapshot = items
const listeners = new Set<() => void>()
let syncStarted = false
let currentUserId: string | null = getAuthUserId(getStoredAuthUser())
let reconcileInFlight: { userId: string; promise: Promise<void> } | null = null

function notify() {
  snapshot = items
  for (const listener of listeners) listener()
}

function persist(next: SavedStayItem[]) {
  items = next
  try {
    writeGated(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* ignore (private browsing / storage full) */
  }
  notify()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function isLiveStay(stay: Stay | undefined): boolean {
  return stay?.source === 'live-api'
}

function enqueuePending(userId: string, id: string, action: 'add' | 'remove') {
  const others = readPendingOps().filter((op) => !(op.userId === userId && op.id === id))
  others.push({ userId, id, action, ts: Date.now() })
  savePendingOps(others)
}

async function pushStayOp(id: string, action: 'add' | 'remove'): Promise<void> {
  if (action === 'add') await addSavedStay(id)
  else await removeSavedStay(id)
}

async function flushPendingOps(userId: string): Promise<void> {
  const ops = readPendingOps().filter((op) => op.userId === userId)
  if (ops.length === 0) return

  const remaining: PendingStayOp[] = []
  for (const op of ops) {
    try {
      await pushStayOp(op.id, op.action)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        if (op.action === 'add') {
          persist(items.filter((item) => item.id !== op.id))
        }
        // A 404 on remove means it is already gone server-side.
      } else {
        remaining.push(op)
      }
    }
  }

  const others = readPendingOps().filter((op) => op.userId !== userId)
  savePendingOps([...others, ...remaining])
}

async function fetchRemoteItems(): Promise<SavedStayItem[]> {
  const rows = await listSavedStays()
  return rows.map((row) => {
    const mapped = mapApiStay(row)
    return {
      id: mapped.id,
      stay: mapped,
      addedDate: row.addedAt || new Date().toISOString(),
    }
  })
}

async function reconcileWithAccount(userId: string): Promise<void> {
  if (currentUserId !== userId) return
  try {
    const before = items
    const remote = await fetchRemoteItems()
    if (currentUserId !== userId) return

    const remoteIds = new Set(remote.map((item) => item.id))
    // Guest saves made before login. Legacy ID-only entries are attempted too:
    // a real property succeeds, while a reference card answers 404 and is
    // simply left local.
    const localOnly = before.filter((item) => !remoteIds.has(item.id) && (!item.stay || isLiveStay(item.stay)))

    for (const item of localOnly) {
      try {
        await addSavedStay(item.id)
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          if (!item.stay) persist(items.filter((current) => current.id !== item.id))
        } else {
          enqueuePending(userId, item.id, 'add')
        }
      }
    }

    await flushPendingOps(userId)
    const final = await fetchRemoteItems()
    if (currentUserId !== userId) return

    const finalIds = new Set(final.map((item) => item.id))
    const referenceOnly = items.filter((item) => item.stay && !isLiveStay(item.stay))
    const stillPending = items.filter(
      (item) => !finalIds.has(item.id) && (!item.stay || isLiveStay(item.stay)),
    )

    persist([...final, ...referenceOnly, ...stillPending])
  } catch {
    // Keep the local list; the next focus/online event retries the sync.
  }
}

function reconcileUser(userId: string): Promise<void> {
  if (reconcileInFlight?.userId === userId) return reconcileInFlight.promise
  const promise = reconcileWithAccount(userId).finally(() => {
    if (reconcileInFlight?.promise === promise) reconcileInFlight = null
  })
  reconcileInFlight = { userId, promise }
  return promise
}

function ensureStaySyncStarted() {
  if (syncStarted || typeof window === 'undefined') return
  syncStarted = true

  subscribeToAuthState((user) => {
    const nextUserId = getAuthUserId(user)
    const previousUserId = currentUserId
    currentUserId = nextUserId

    if (!nextUserId) {
      // The account keeps live stays. Drop the local live cache so a different
      // traveller on this device cannot inherit it; reference cards stay local.
      if (previousUserId) {
        persist(items.filter((item) => item.stay && !isLiveStay(item.stay)))
      }
      return
    }

    if (previousUserId && previousUserId !== nextUserId) {
      persist(items.filter((item) => item.stay && !isLiveStay(item.stay)))
    }
    void reconcileUser(nextUserId)
  }).catch(() => {
    /* auth storage unavailable — local-only mode */
  })

  const tryFlush = () => {
    if (currentUserId) void flushPendingOps(currentUserId)
  }
  window.addEventListener('focus', tryFlush)
  window.addEventListener('online', tryFlush)
  setInterval(tryFlush, 120_000)
}

export function toggleSavedStay(stayOrId: Stay | string): boolean {
  const stay = typeof stayOrId === 'string' ? undefined : stayOrId
  const id = typeof stayOrId === 'string' ? stayOrId : stayOrId.id
  const existing = items.find((item) => item.id === id)

  if (existing) {
    persist(items.filter((item) => item.id !== id))
    const userId = currentUserId
    if (userId && isLiveStay(existing.stay ?? stay ?? resolveKnownStay(id))) {
      pushStayOp(id, 'remove').catch((err) => {
        if (err instanceof ApiError && err.status === 404) return
        enqueuePending(userId, id, 'remove')
      })
    }
    return false
  }

  const snapshotStay = stay ?? resolveKnownStay(id)
  persist([
    { id, stay: snapshotStay, addedDate: new Date().toISOString() },
    ...items,
  ])
  const userId = currentUserId
  if (userId && isLiveStay(snapshotStay)) {
    pushStayOp(id, 'add').catch((err) => {
      if (err instanceof ApiError && err.status === 404) {
        persist(items.filter((item) => item.id !== id))
        return
      }
      enqueuePending(userId, id, 'add')
    })
  }
  return true
}

/**
 * Repair an existing ID-only save once its full property has loaded (for
 * example a live stay saved before the snapshot was persisted).
 */
export function hydrateSavedStay(stay: Stay): void {
  const index = items.findIndex((item) => item.id === stay.id)
  if (index === -1) return
  const existing = items[index]
  if (existing.stay) return
  const next = items.slice()
  next[index] = { ...existing, stay }
  persist(next)
  const userId = currentUserId
  if (userId && isLiveStay(stay)) {
    pushStayOp(stay.id, 'add').catch((err) => {
      if (err instanceof ApiError && err.status === 404) {
        persist(items.filter((item) => item.id !== stay.id))
        return
      }
      enqueuePending(userId, stay.id, 'add')
    })
  }
}

export function useSavedStays() {
  const savedItems = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  )

  useEffect(() => {
    ensureStaySyncStarted()
  }, [])

  const saved = useMemo(() => savedItems.map((item) => item.id), [savedItems])
  const stays = useMemo(
    () => savedItems.flatMap((item) => {
      const stay = item.stay ?? resolveKnownStay(item.id)
      return stay ? [stay] : []
    }),
    [savedItems],
  )
  const savedIds = useMemo(() => new Set(saved), [saved])
  const isSaved = useCallback((id: string) => savedIds.has(id), [savedIds])
  const toggle = useCallback((stayOrId: Stay | string) => toggleSavedStay(stayOrId), [])

  return { saved, items: savedItems, stays, isSaved, toggle }
}
