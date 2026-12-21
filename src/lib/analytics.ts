/**
 * Analytics Client — Frontend event tracking
 *
 * Captures user behavior signals and sends them to the backend
 * for homepage recommendation algorithms.
 *
 * Events tracked:
 *  - page_viewed: UTM params, referrer, page path
 *  - search_bar_used: search queries from the SearchBar component
 *  - tour_card_clicked: which tour card was clicked and from which section
 *  - restaurant_card_clicked: which restaurant was opened and from which rail
 *  - restaurant_search_used: restaurant results searches
 *  - mood_keyword_clicked: which mood keyword was clicked
 *  - section_impressed: which homepage section became visible
 *  - location_shared: user's geolocation coordinates
 *  - external_referrer_captured: Google/Bing search terms from referrer
 *
 * @version 1.0.0
 */

import { getApiBaseUrl, getAuthToken } from './auth'
import { hasConsent, subscribeConsent } from './cookieConsent'
import { readGated, removeGated, writeGated } from './consentGatedStorage'

// ─── Event queue (batched sends) ──────────────────────────────────────
interface PendingEvent {
  name: string
  properties?: Record<string, unknown>
  resourceId?: string
  resource?: string
}

const queue: PendingEvent[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null
const FLUSH_INTERVAL = 5000 // 5 seconds
const MAX_QUEUE_SIZE = 10

function flush() {
  // Nothing may leave the browser without analytics consent. If consent was
  // withdrawn after events were queued, those events are dropped rather than
  // sent late — consent must be current at the moment of the request.
  if (!hasConsent('analytics')) {
    queue.length = 0
    return
  }
  if (queue.length === 0) return
  const events = queue.splice(0, MAX_QUEUE_SIZE)

  const base = getApiBaseUrl()
  getAuthToken().then(token => {
    if (!hasConsent('analytics')) return
    fetch(`${base}/analytics/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ events }),
      keepalive: true,
    }).catch(() => {
      // Silently fail — analytics should never break the app
    })
  })

  if (flushTimer) {
    clearInterval(flushTimer)
    flushTimer = null
  }
}

function enqueue(event: PendingEvent) {
  if (!hasConsent('analytics')) return
  queue.push(event)
  if (queue.length >= MAX_QUEUE_SIZE) {
    flush()
  } else if (!flushTimer) {
    flushTimer = setInterval(flush, FLUSH_INTERVAL)
  }
}

// React to the visitor changing their mind: send anything already queued as
// soon as analytics is allowed, and discard it the moment it is withdrawn.
if (typeof window !== 'undefined') {
  subscribeConsent(() => {
    if (hasConsent('analytics')) {
      if (queue.length > 0) flush()
    } else {
      queue.length = 0
    }
  })
}

// Flush on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', flush)
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}

// ─── UTM + Referrer Extraction ────────────────────────────────────────

function extractUTMParams(): Record<string, string | null> {
  if (typeof window === 'undefined') return {}
  const params = new URLSearchParams(window.location.search)
  return {
    utm_source: params.get('utm_source'),
    utm_medium: params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
    utm_term: params.get('utm_term'),
    utm_content: params.get('utm_content'),
  }
}

function extractGoogleSearchTerm(referrer: string): string | null {
  try {
    const url = new URL(referrer)
    if (url.hostname.includes('google')) {
      return url.searchParams.get('q')
    }
    if (url.hostname.includes('bing')) {
      return url.searchParams.get('q')
    }
    if (url.hostname.includes('yahoo')) {
      return url.searchParams.get('p')
    }
  } catch {
    // Invalid URL
  }
  return null
}

// ─── Location Persistence ─────────────────────────────────────────────

const LOCATION_KEY = 'eg_user_location'
const LOCATION_TTL = 24 * 60 * 60 * 1000 // 24 hours

export interface UserLocation {
  lat: number
  lng: number
  timestamp: number
}

export function getStoredLocation(): UserLocation | null {
  try {
    const stored = readGated(LOCATION_KEY)
    if (!stored) return null
    const loc = JSON.parse(stored) as UserLocation
    if (Date.now() - loc.timestamp > LOCATION_TTL) {
      writeGated(LOCATION_KEY, '')
      return null
    }
    return loc
  } catch {
    return null
  }
}

export function storeLocation(lat: number, lng: number): void {
  try {
    writeGated(LOCATION_KEY, JSON.stringify({
      lat,
      lng,
      timestamp: Date.now(),
    }))
  } catch {
    // storage unavailable — location simply isn't remembered
  }
}

/**
 * Forget the stored location. Called when the traveller turns location
 * sharing off, so nearby sorting immediately stops using it.
 */
export function clearStoredLocation(): void {
  removeGated(LOCATION_KEY)
}

// ─── Tracking Functions ───────────────────────────────────────────────

/**
 * Track a page view with UTM params and referrer.
 * Call this on every route change (or in a useEffect in App.tsx).
 */
export function trackPageView(path: string): void {
  const utm = extractUTMParams()
  const referrer = document.referrer || null

  enqueue({
    name: 'page_viewed',
    properties: {
      path,
      ...utm,
      referrer,
      screenWidth: window.innerWidth,
      screenHeight: window.innerHeight,
    },
  })

  // If user came from Google/Bing, capture the search term
  if (referrer) {
    const searchTerm = extractGoogleSearchTerm(referrer)
    if (searchTerm) {
      enqueue({
        name: 'external_referrer_captured',
        properties: {
          referrer,
          searchTerm,
          source: referrer.includes('google') ? 'google' : referrer.includes('bing') ? 'bing' : 'other',
        },
      })
    }
  }
}

/**
 * Track a search query from the SearchBar component.
 */
export function trackSearch(query: string, resultCount?: number): void {
  enqueue({
    name: 'search_bar_used',
    properties: {
      query,
      resultCount: resultCount ?? null,
    },
  })
}

/**
 * Track a tour card click from any section.
 */
export function trackTourClick(tourId: string, section: string, position: number): void {
  enqueue({
    name: 'tour_card_clicked',
    properties: {
      section,
      position,
    },
    resourceId: tourId,
    resource: 'Tour',
  })
}

/**
 * Track a restaurant card click from a homepage rail or results grid.
 * Section and position defaults keep older call sites emitting a useful event.
 */
export function trackRestaurantClick(
  venueId: string,
  section: string,
  position: number,
  cuisine: string | null | undefined,
  city: string | null | undefined,
): void {
  enqueue({
    name: 'restaurant_card_clicked',
    properties: {
      section: section || 'restaurant',
      position: position ?? 0,
      cuisine: cuisine ?? null,
      city: city ?? null,
    },
    resourceId: venueId,
    resource: 'RestaurantVenue',
  })
}

/**
 * Track a search submitted on the restaurant results page.
 */
export function trackRestaurantSearch(
  query: string,
  city?: string,
  cuisine?: string,
): void {
  enqueue({
    name: 'restaurant_search_used',
    properties: {
      query,
      city: city ?? null,
      cuisine: cuisine ?? null,
    },
  })
}

/**
 * Track a mood keyword click.
 */
export function trackMoodClick(keyword: string, position: number): void {
  enqueue({
    name: 'mood_keyword_clicked',
    properties: {
      keyword,
      position,
    },
  })
}

/**
 * Track a place card click from a rail, grid or results page.
 */
export function trackPlaceClick(
  placeId: string,
  section: string,
  position: number,
  category?: string | null,
  region?: string | null,
): void {
  enqueue({
    name: 'place_card_clicked',
    properties: {
      section,
      position,
      category: category ?? null,
      region: region ?? null,
    },
    resourceId: placeId,
    resource: 'Attraction',
  })
}

/**
 * Track a place saved to / removed from the wishlist.
 */
export function trackPlaceSaved(placeId: string, action: 'add' | 'remove'): void {
  enqueue({
    name: action === 'add' ? 'place_saved' : 'place_removed',
    properties: {},
    resourceId: placeId,
    resource: 'Attraction',
  })
}

/**
 * Track a place filter/section selection on the index or results page.
 */
export function trackPlaceFilter(filter: Record<string, string | null>): void {
  enqueue({
    name: 'place_filter_used',
    properties: { ...filter },
  })
}

/**
 * Track a section impression (when it becomes visible).
 */
export function trackSectionImpression(
  section: string,
  itemCount: number,
  properties?: Record<string, unknown>,
): void {
  enqueue({
    name: 'section_impressed',
    properties: {
      section,
      itemCount,
      ...properties,
    },
  })
}

/**
 * Track when the user shares their location.
 */
export function trackLocationShared(lat: number, lng: number): void {
  enqueue({
    name: 'location_shared',
    properties: {
      lat,
      lng,
    },
  })
}
