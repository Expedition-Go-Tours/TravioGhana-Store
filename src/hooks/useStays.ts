import { useEffect, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { STAYS, STAYS_BY_SLUG, type Stay, type StayCategoryId } from '../data/stays'
import {
  filterStays,
  isStayCategoryId,
  mergeStayCatalogues,
  type StayFilters,
} from '../lib/staysScope'
import { getApiBaseUrl, getAuthToken, subscribeToAuthState } from '../lib/auth'
import { ApiError } from '../lib/api'
import { listStays, getStay, type ApiStay } from '../lib/staysApi'

/**
 * Live Stays catalogue for the customer storefront.
 *
 * The reference dataset remains as an instant first paint / offline fallback.
 * Once the Stays API answers, the live ACTIVE properties lead the merged
 * catalogue and the reference cards remain available beneath them. Socket
 * events from /stays-socket trigger a refetch so supplier availability and rate
 * edits appear without a manual reload.
 */
let cached: Stay[] | null = null
let cacheLoaded = false
const bySlug = new Map<string, Stay>()
const knownById = new Map<string, Stay>()
const listeners = new Set<() => void>()
let staysSocket: Socket | null = null
let socketTimer: ReturnType<typeof setTimeout> | null = null
let authHooked = false

function normalizedCategories(api: ApiStay): StayCategoryId[] {
  const categories = (api.categories || []).filter(isStayCategoryId)
  if (categories.length) return categories
  const type = String(api.type || '').toLowerCase()
  if (type.includes('hotel')) return ['hotels']
  if (type.includes('apartment')) return ['apartments']
  if (type.includes('villa')) return ['villas']
  if (type.includes('beach')) return ['beach-resorts']
  if (type.includes('guest')) return ['guest-houses']
  return ['boutique-stays']
}

export function mapApiStay(api: ApiStay): Stay {
  const stay: Stay = {
    id: api.id,
    slug: api.slug || api.id,
    name: api.name,
    city: api.city || '',
    area: api.area || '',
    region: api.region || '',
    type: api.type || 'Stay',
    categories: normalizedCategories(api),
    features: Array.isArray(api.features)
      ? api.features.map((feature) => String(feature)).filter(Boolean)
      : [],
    priceGhs: Number(api.priceGhs || 0),
    priceUsd: Number(api.priceUsd || 0) || undefined,
    rating: Number((api as unknown as { rating?: number }).rating || 0),
    reviewCount: Number((api as unknown as { reviewCount?: number }).reviewCount || 0),
    description: api.description || '',
    photos: Array.isArray(api.photos) ? api.photos : [],
    coverPhoto: api.coverPhoto || undefined,
    source: 'live-api',
    address: api.address || undefined,
    roomCount: Number(api.roomCount) || undefined,
    maxGuests: Number(api.maxGuests) || undefined,
    rooms: Array.isArray(api.rooms)
      ? api.rooms.map((room) => ({
          ...room,
          ratePlans: Array.isArray(room.ratePlans) ? room.ratePlans : [],
        }))
      : undefined,
    createdAt: api.createdAt || undefined,
    updatedAt: api.updatedAt || undefined,
  }
  knownById.set(stay.id, stay)
  return stay
}

/** Last mapped snapshot of a live property, for ID-only wishlist saves. */
export function getKnownStayById(id: string): Stay | undefined {
  return knownById.get(id)
}

function notify() {
  listeners.forEach((listener) => listener())
}

function ensureStaysSocket() {
  if (staysSocket || typeof window === 'undefined') return
  try {
    const configured = String(import.meta.env.VITE_STAYS_SOCKET_URL || '').trim()
    const base = getApiBaseUrl()
    const url = configured || new URL(base, window.location.origin).origin
    staysSocket = io(url, {
      path: '/stays-socket',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelayMax: 10_000,
      // Called on every connect/reconnect, so a refreshed token is used
      // without tearing the socket down.
      auth: (done) => {
        getAuthToken()
          .then((token) => done(token ? { token } : {}))
          .catch(() => done({}))
      },
    })
    const bump = () => {
      if (socketTimer) clearTimeout(socketTimer)
      // Listeners own their refetch; this only coalesces bursts of edits.
      socketTimer = setTimeout(notify, 150)
    }
    for (const event of [
      'stays.changed',
      'stays.booking.created',
      'stays.booking.paid',
      'stays.booking.updated',
      'stays.booking.cancelled',
    ]) {
      staysSocket.on(event, bump)
    }

    if (!authHooked) {
      authHooked = true
      let first = true
      subscribeToAuthState(() => {
        if (first) {
          first = false
          return
        }
        // Login/logout changes which private rooms this connection may join.
        staysSocket?.disconnect()
        staysSocket?.connect()
      }).catch(() => {})
    }
  } catch {
    staysSocket = null
  }
}

async function fetchLiveCatalogue(): Promise<Stay[]> {
  const rows = await listStays({})
  const liveStays = rows.map(mapApiStay)
  // Keep the curated reference cards on the page while the live marketplace
  // is small. `bySlug` still tracks live rows only: a reference slug that the
  // API does not return must keep its local fallback when the detail route
  // answers 404.
  cached = mergeStayCatalogues(liveStays, STAYS)
  cacheLoaded = true
  bySlug.clear()
  for (const stay of liveStays) bySlug.set(stay.slug, stay)
  return cached
}

export function useStaysVersion(): number {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const listener = () => setVersion((value) => value + 1)
    listeners.add(listener)
    ensureStaysSocket()
    return () => {
      listeners.delete(listener)
    }
  }, [])
  return version
}

export function useStays(filters: StayFilters = {}): Stay[] {
  const version = useStaysVersion()
  const [live, setLive] = useState<Stay[] | null>(cached)
  const [loaded, setLoaded] = useState(cacheLoaded)

  useEffect(() => {
    let active = true
    fetchLiveCatalogue()
      .then((rows) => {
        if (!active) return
        setLive(rows)
        setLoaded(true)
      })
      .catch(() => {
        // Keep the reference catalogue if the API is unreachable; the booking
        // action still reports its own error.
      })
    return () => { active = false }
  }, [version])

  const catalogue = loaded && live ? live : STAYS
  return filterStays(filters, catalogue)
}

export function useStay(slug: string | undefined): { stay: Stay | undefined; loading: boolean } {
  const version = useStaysVersion()
  const fallback = slug ? STAYS_BY_SLUG.get(slug) : undefined
  const initial = slug ? bySlug.get(slug) || fallback : undefined
  const [stay, setStay] = useState<Stay | undefined>(initial)
  // A live-only property has no mock fallback, so the page must distinguish
  // "still loading" from "not found" instead of flashing a 404.
  const [loadedSlug, setLoadedSlug] = useState<string | null>(initial && slug ? slug : null)
  const loading = Boolean(slug) && loadedSlug !== slug

  useEffect(() => {
    if (!slug) return
    let active = true
    getStay(slug)
      .then((api) => {
        if (!active) return
        const mapped = mapApiStay(api)
        bySlug.set(mapped.slug, mapped)
        setStay(mapped)
        setLoadedSlug(slug)
      })
      .catch((err) => {
        if (!active) return
        // A live 404 means the supplier unpublished a property that this
        // session has seen from the API. Reference-only catalogue entries
        // (including the matched Booking.com demo cards) still fall back, so
        // local development and the curated reference catalogue keep working
        // when the Stays service does not list a slug.
        if (err instanceof ApiError && err.status === 404) {
          setStay(fallback && !bySlug.has(slug) ? fallback : undefined)
        } else {
          setStay((current) => current ?? fallback)
        }
        setLoadedSlug(slug)
      })
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, version])

  return { stay: loadedSlug === slug ? stay : undefined, loading }
}

export { STAYS }
