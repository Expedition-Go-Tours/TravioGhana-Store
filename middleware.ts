export const config = { runtime: 'nodejs' }

/*
 * IMPORTANT — keep this file self-contained (no imports).
 *
 * This project has `"type": "module"` in package.json, and Vercel executes
 * Routing Middleware as native ESM. An extensionless relative import
 * (`./server/serpApiMaps`) therefore crashed every invocation with
 * MIDDLEWARE_INVOCATION_FAILED in production, taking the whole site down.
 * The SerpApi Google Maps search client below is inlined for that reason —
 * do not extract it into a separate module that this file imports.
 */

const BOT_AGENTS = [
  // Search crawlers
  'googlebot', 'bingbot', 'slurp', 'duckduckbot', 'baiduspider',
  'yandexbot', 'sogou', 'duckassist',
  // Google's other fetchers. None of them contain the substring "googlebot",
  // so each failed isBot() and was served the SPA shell instead of the
  // prerender. Google-InspectionTool is what Search Console's "Test live URL"
  // uses: the live test was fetching a 5 KB shell with no canonical, no meta
  // robots and a different <title> from the page Google had indexed, while
  // Googlebot itself was served 571 KB of real content. AdsBot-Google decides
  // how ad landing pages are scored, Storebot-Google feeds merchant listings
  // and Mediapartners-Google is AdSense's crawler.
  'google-inspectiontool', 'adsbot-google', 'mediapartners-google',
  'storebot-google', 'apis-google', 'googleother',
  // Social / chat scrapers
  'facebot', 'facebookexternalhit', 'twitterbot', 'linkedinbot',
  'slackbot', 'whatsapp', 'telegrambot', 'discordbot', 'pinterest',
  'redditbot', 'quora', 'viber', 'skype', 'embedly', 'flipboard',
  // Reader / assistant fetchers
  'applebot', 'chatgpt-user', 'oai-searchbot', 'perplexitybot',
  'claudebot', 'anthropic-ai', 'gptbot', 'bytespider', 'ccbot',
  'amazonbot', 'meta-externalagent', 'google-extended', 'cohere-ai',
  // SEO / archive tooling
  'ia_archiver', 'semrushbot', 'ahrefsbot', 'mj12bot', 'dotbot',
  'rogerbot', 'exabot', 'zoominfobot', 'screaming frog',
]

const SKIP_PATHS = [
  '/dashboard', '/booking', '/auth', '/login', '/api/',
  '/payment-methods', '/supplier/register', '/supplier/list-experience',
  // A shared wishlist is a per-user document (noindex) whose preview has to
  // come from the SPA shell: the backend prerenderer has no rendering for it
  // and answered WhatsApp/Facebook unfurls with a 404 card.
  '/wishlist/shared',
]

/**
 * Routes served to crawlers from the build-time prerender (scripts/prerender-
 * static.mjs) instead of the backend. Those files are the real app, rendered,
 * so their copy cannot drift from what a visitor sees — the backend's
 * hand-maintained fallback for these routes had drifted badly enough to
 * contradict the live pages (it still called the foundation "Expedition-Go
 * Foundation"), and thin body copy is what kept the site out of the index.
 *
 * Anything not in this list falls through to the backend prerenderer, which
 * still owns /tour/<slug> (live prices and availability), /tours and the
 * ?place= destination listings (live catalogue), and the 404.
 *
 * Kept in step with ROUTES in scripts/prerender-static.mjs and STATIC_PAGES in
 * scripts/generate-sitemap.cjs; a unit test asserts the three agree.
 */
const PRERENDER_ROUTES = new Set([
  '/', '/about-us', '/blog', '/reviews', '/foundation', '/careers',
  '/partnerships', '/press', '/partner-resources', '/faq', '/help-centre', '/contact-us',
  '/payments-and-security', '/transport', '/places', '/restaurants/own',
  '/content-creators', '/hotels', '/transport-providers', '/travel-agents',
  '/refund-policy', '/privacy-policy', '/cookies-policy',
  '/terms-and-conditions', '/supplier-terms',
])

const STATIC_EXTS = [
  '.xml', '.txt', '.json', '.png', '.jpg', '.jpeg', '.svg', '.gif',
  '.webp', '.ico', '.css', '.js', '.woff', '.woff2', '.ttf', '.eot',
]

export function isBot(ua: string | null | undefined) {
  if (!ua) return false
  const lower = ua.toLowerCase()
  return BOT_AGENTS.some((b) => lower.includes(b))
}

function shouldSkip(pathname: string) {
  return SKIP_PATHS.some((p) => pathname.startsWith(p))
}

function isStatic(pathname: string) {
  return STATIC_EXTS.some((ext) => pathname.endsWith(ext))
}

/**
 * Methods that resolve a request to a file. HEAD asks the same question as GET
 * and differs only in the body, so it must reach the same rewrites.
 *
 * Both branches below used to be `GET`-only, which meant a HEAD fell through
 * every rule and landed on a static lookup that only `/` can satisfy: every
 * other path answered 404. Googlebot only ever uses GET so this never affected
 * indexing, but link checkers, uptime monitors and the Slack/Discord/iMessage
 * unfurlers all probe with HEAD, and each saw a site where every internal link
 * was broken. It has been this way since the infrastructure was adopted, so it
 * is a long-standing bug rather than a regression from the prerender work.
 */
function isReadMethod(method: string) {
  return method === 'GET' || method === 'HEAD'
}

/* --------------------------------------------------------------------------
 * Crawler prerender proxy + entity existence checks
 *
 * The backend prerenderer is the single source of truth for entity pages
 * (/places/:slug, /restaurants/:slug, /tour/:id/:slug, /blog/:slug). It answers
 * 200 for a live entity, 404 for an unknown one and 503 when the upstream API
 * fails. Proxying it here — instead of blindly rewriting — lets us:
 *
 *   1. preserve the real HTTP status for BOTH crawlers and visitors, so an
 *      invalid slug is a true 404 rather than a 200 SPA shell (soft 404);
 *   2. attach explicit CDN cache headers per route family (tours are
 *      price-sensitive, so they stay at 1h; places/restaurants/blog can sit
 *      longer at the edge);
 *   3. fail open for visitors (a slow/down existence probe never blocks the
 *      SPA) while returning 503 + Retry-After to crawlers on upstream failure.
 * ------------------------------------------------------------------------ */

const PRERENDER_ORIGIN = 'https://apiv1.travioafrica.com'
const PRERENDER_PATH = '/api/prerender'
const PRERENDER_FETCH_TIMEOUT_MS = 8000
const ENTITY_CHECK_TIMEOUT_MS = 4000

const ENTITY_ROUTE_PATTERNS = [
  /^\/places\/[^/]+$/,
  /^\/restaurants\/(?!own$|manage$)[^/]+$/,
  /^\/tour\/[^/]+(?:\/[^/]+)?$/,
  /^\/blog\/[^/]+$/,
]

/** True for public single-entity paths (not hubs, dashboards or review forms). */
export function isEntityRoute(pathname: string): boolean {
  return ENTITY_ROUTE_PATTERNS.some((re) => re.test(pathname))
}

/** Edge cache TTL per route family. */
export function prerenderCacheControl(pathname: string): string {
  if (pathname === '/tours' || pathname.startsWith('/tour/')) {
    return 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'
  }
  return 'public, max-age=0, s-maxage=21600, stale-while-revalidate=43200'
}

/**
 * The shared prerenderer resolves the brand from `host` and only knows the
 * production domains (travioghana.com, expeditiongotours.com). Vercel preview
 * hosts (*.vercel.app) and local aliases would otherwise fall back to the
 * Expedition-Go Tours brand — wrong catalogue and wrong canonicals for this
 * TravioGhana storefront. Pin any non-production host to TravioGhana.
 */
export function prerenderPublicHost(rawHost: string): string {
  const host = String(rawHost || '').trim().toLowerCase().split(':')[0]
  if (/(^|\.)travioghana\.com$/.test(host) || /(^|\.)expeditiongotours\.com$/.test(host)) {
    return rawHost
  }
  return 'www.travioghana.com'
}

function buildPrerenderUrl(target: string, publicHost: string): URL {
  const url = new URL(PRERENDER_PATH, PRERENDER_ORIGIN)
  url.searchParams.set('url', target)
  if (publicHost) url.searchParams.set('host', publicHost)
  return url
}

async function fetchPrerenderWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

interface EntityStatusCacheEntry {
  status: number
  expiresAt: number
}

const entityStatusCache = new Map<string, EntityStatusCacheEntry>()
const ENTITY_STATUS_TTL_MS = 5 * 60 * 1000
const ENTITY_MISS_TTL_MS = 60 * 1000
const ENTITY_STATUS_CACHE_MAX = 1000

/** Clears the per-instance existence cache (tests only). */
export function resetEntityStatusCacheForTests() {
  entityStatusCache.clear()
}

function readCachedEntityStatus(key: string): number | undefined {
  const hit = entityStatusCache.get(key)
  if (!hit) return undefined
  if (hit.expiresAt <= Date.now()) {
    entityStatusCache.delete(key)
    return undefined
  }
  return hit.status
}

function writeCachedEntityStatus(key: string, status: number) {
  if (entityStatusCache.size >= ENTITY_STATUS_CACHE_MAX) {
    const oldest = entityStatusCache.keys().next().value
    if (oldest !== undefined) entityStatusCache.delete(oldest)
  }
  entityStatusCache.set(key, {
    status,
    expiresAt: Date.now() + (status === 200 ? ENTITY_STATUS_TTL_MS : ENTITY_MISS_TTL_MS),
  })
}

function entityNotFoundHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, follow">
  <title>Page not found | Travio Ghana</title>
</head>
<body>
  <main>
    <h1>Page not found</h1>
    <p>The page you are looking for could not be found. It may have moved or is no longer published.</p>
    <p><a href="/">Home</a> · <a href="/tours">Browse Ghana tours</a> · <a href="/places">Places to visit</a> · <a href="/restaurants">Restaurants</a></p>
  </main>
</body>
</html>`
}

function entityNotFoundResponse(headOnly: boolean): Response {
  return new Response(headOnly ? null : entityNotFoundHtml(), {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      'X-Robots-Tag': 'noindex',
    },
  })
}

/**
 * Proxies the backend prerender for crawlers, preserving its HTTP status and
 * adding edge cache headers. Returns null when the fetch itself failed so the
 * caller can fall back to the platform rewrite.
 */
async function proxyPrerenderForBot(
  request: Request,
  target: string,
  pathname: string,
  publicHost: string,
): Promise<Response | null> {
  let upstream: Response
  try {
    upstream = await fetchPrerenderWithTimeout(
      buildPrerenderUrl(target, publicHost).toString(),
      {
        method: 'GET',
        headers: {
          'user-agent': request.headers.get('user-agent') || '',
          'x-forwarded-host': publicHost,
        },
        redirect: 'manual',
      },
      PRERENDER_FETCH_TIMEOUT_MS,
    )
  } catch {
    return null
  }

  const headOnly = request.method === 'HEAD'
  const contentType = upstream.headers.get('content-type') || 'text/html; charset=utf-8'
  const baseHeaders = {
    'Content-Type': contentType,
    'X-Prerender-Bot': 'true',
  }

  if ([301, 302, 307, 308].includes(upstream.status)) {
    const location = upstream.headers.get('location')
    if (!location) return null
    return new Response(null, {
      status: upstream.status,
      headers: { Location: new URL(location, request.url).toString() },
    })
  }

  if (upstream.status === 404) {
    return new Response(headOnly ? null : upstream.body, {
      status: 404,
      headers: {
        ...baseHeaders,
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
        'X-Robots-Tag': 'noindex',
      },
    })
  }

  if (upstream.status >= 500) {
    return new Response(headOnly ? null : upstream.body, {
      status: upstream.status,
      headers: {
        ...baseHeaders,
        'Cache-Control': 'no-store',
        'Retry-After': upstream.headers.get('retry-after') || '120',
      },
    })
  }

  if (upstream.status !== 200 && upstream.status !== 304) {
    return new Response(headOnly ? null : upstream.body, {
      status: upstream.status,
      headers: { ...baseHeaders, 'Cache-Control': 'no-store' },
    })
  }

  return new Response(headOnly ? null : upstream.body, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Cache-Control': prerenderCacheControl(pathname),
    },
  })
}

/**
 * Cheap existence check for human visitors on entity routes. A cached 404
 * turns the SPA's 200 "not found" screen into a real HTTP 404; a 200/5xx/network
 * failure falls through to the SPA so a slow probe never blocks a real visitor.
 */
async function entityExists(
  request: Request,
  pathname: string,
  publicHost: string,
): Promise<boolean> {
  const key = `${publicHost}${pathname}`
  const cached = readCachedEntityStatus(key)
  if (cached !== undefined) return cached === 200

  let upstream: Response
  try {
    upstream = await fetchPrerenderWithTimeout(
      buildPrerenderUrl(pathname, publicHost).toString(),
      {
        method: 'HEAD',
        headers: {
          'user-agent': request.headers.get('user-agent') || '',
          'x-forwarded-host': publicHost,
        },
        redirect: 'manual',
      },
      ENTITY_CHECK_TIMEOUT_MS,
    )
  } catch {
    return true
  }

  if (upstream.status === 200) {
    writeCachedEntityStatus(key, 200)
    return true
  }
  if (upstream.status === 404) {
    writeCachedEntityStatus(key, 404)
    return false
  }
  return true
}

/* --------------------------------------------------------------------------
 * SerpApi Google Maps search (inlined — see the note at the top of the file).
 *
 * SerpApi blocks browser calls (it sends no CORS headers) and the API key must
 * stay server-side, so this runs inside the Vercel middleware and the Vite
 * dev-server route (`vite.config.ts` imports the functions below). The browser
 * only ever talks to the storefront's own `/api/maps-search` route.
 *
 * SerpApi response notes (https://serpapi.com/google-maps-api):
 *  - a list query returns `local_results[]` with `gps_coordinates`, `address`,
 *    `country` and `place_id` per place;
 *  - a query that resolves to one specific place (e.g. a business name) comes
 *    back as a single `place_results` object instead — both shapes are read;
 *  - an empty Google Maps result set is still HTTP 200, with
 *    `search_information.local_results_state: "Fully empty"`;
 *  - errors surface as `search_metadata.status: "Error"` + a top-level
 *    `error` string, or as 401 (bad key) / 429 (quota or throughput).
 * ------------------------------------------------------------------------ */

export interface GhanaMapPlace {
  title: string
  address: string
  lat: number
  lng: number
  placeId: string | null
}

export type MapsSearchFailure = 'not_configured' | 'quota' | 'upstream'

export type MapsSearchResult =
  | { ok: true; results: GhanaMapPlace[] }
  | { ok: false; reason: MapsSearchFailure }

export const SERPAPI_SEARCH_ENDPOINT = 'https://serpapi.com/search.json'

/** Fallback search origin (Accra) when a tour has no coordinates of its own. */
export const DEFAULT_GHANA_ORIGIN = { lat: 5.6037, lng: -0.187 } as const
const MAPS_ZOOM = 12
const MAPS_TIMEOUT_MS = 8000
const MAX_RESULTS = 5

interface SerpApiLocalResult {
  title?: string
  address?: string
  country?: string
  gps_coordinates?: { latitude?: number; longitude?: number }
  place_id?: string
}

interface SerpApiResponse {
  error?: string
  local_results?: SerpApiLocalResult[]
  /** A query that resolves to one specific place returns this instead. */
  place_results?: SerpApiLocalResult
  search_information?: { local_results_state?: string }
  search_metadata?: { status?: string }
}

/** Ghana-only filter: keep Ghana-labelled results and unlabelled ones. */
export function isGhanaResult(result: SerpApiLocalResult): boolean {
  const country = (result.country || '').trim().toLowerCase()
  return country.length === 0 || country === 'ghana'
}

/**
 * Normalizes SerpApi results into the picker's place shape — reading the
 * `local_results` list, or the single `place_results` object Google returns
 * when the query names one specific place.
 */
export function normalizeResults(body: SerpApiResponse | null | undefined): GhanaMapPlace[] {
  const local = Array.isArray(body?.local_results) ? body.local_results : []
  const list = local.length > 0 ? local : body?.place_results ? [body.place_results] : local
  const places: GhanaMapPlace[] = []
  for (const result of list) {
    const lat = result?.gps_coordinates?.latitude
    const lng = result?.gps_coordinates?.longitude
    if (typeof lat !== 'number' || typeof lng !== 'number') continue
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    if (!isGhanaResult(result)) continue
    const title = (result.title || result.address || '').trim()
    if (!title) continue
    places.push({
      title,
      address: (result.address || '').trim(),
      lat,
      lng,
      placeId: typeof result.place_id === 'string' && result.place_id ? result.place_id : null,
    })
    if (places.length >= MAX_RESULTS) break
  }
  return places
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), MAPS_TIMEOUT_MS)
  try {
    return await fetch(url, { signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Searches Google Maps (via SerpApi) for `query`, biased to `origin` and
 * hard-filtered to Ghana. Returns a discriminated result so callers can map
 * "not configured" / "quota exhausted" to friendly UI states without ever
 * leaking the API key or raw upstream errors.
 */
export async function searchGhanaPlaces(
  query: string,
  origin: { lat: number; lng: number } | null | undefined,
  apiKey: string,
): Promise<MapsSearchResult> {
  if (!apiKey) return { ok: false, reason: 'not_configured' }
  const q = query.trim().slice(0, 120)
  if (q.length < 3) return { ok: true, results: [] }

  const lat = origin && Number.isFinite(origin.lat) ? origin.lat : DEFAULT_GHANA_ORIGIN.lat
  const lng = origin && Number.isFinite(origin.lng) ? origin.lng : DEFAULT_GHANA_ORIGIN.lng
  const params = new URLSearchParams({
    engine: 'google_maps',
    q,
    ll: `@${lat},${lng},${MAPS_ZOOM}z`,
    google_domain: 'google.com.gh',
    hl: 'en',
    gl: 'gh',
    api_key: apiKey,
  })

  let response: Response
  try {
    response = await fetchWithTimeout(`${SERPAPI_SEARCH_ENDPOINT}?${params.toString()}`)
  } catch {
    return { ok: false, reason: 'upstream' }
  }

  if (!response.ok) {
    if (response.status === 429) return { ok: false, reason: 'quota' }
    if (response.status === 401 || response.status === 403) return { ok: false, reason: 'not_configured' }
    return { ok: false, reason: 'upstream' }
  }

  const body = (await response.json().catch(() => null)) as SerpApiResponse | null
  if (!body || body.search_metadata?.status === 'Error') return { ok: false, reason: 'upstream' }
  return { ok: true, results: normalizeResults(body) }
}

/* --------------------------------------------------------------------------
 * `/api/maps-search` route
 * ------------------------------------------------------------------------ */

const MAPS_SEARCH_PATH = '/api/maps-search'
const MAX_QUERY_LENGTH = 120

/**
 * Reads the server-side SerpApi key without referencing a Node `process`
 * global by name — this file is also type-checked against DOM typings (the
 * app project pulls it in via its tests), where `process` is not declared.
 *
 * The key is stored under its VITE_-prefixed deployment name (tooling
 * convention), but this is the SERVER runtime: it never reaches the browser.
 * A Vite build guard (`server/noClientSerpKey.ts`) fails the build if any
 * client code references it or the bare `import.meta.env` object.
 * `SERPAPI_API_KEY` is still accepted as a legacy alias.
 */
function getSerpApiKey(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  return env?.VITE_SERP_API_KEY?.trim()
    || env?.SERPAPI_API_KEY?.trim()
    || env?.SERP_API_KEY?.trim()
    || env?.SERPAPI_KEY?.trim()
    || ''
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // SerpApi caches identical searches for one hour (those repeats are
      // free); letting the CDN reuse the response for the same window means
      // repeated searches never even reach the upstream API.
      'Cache-Control': 'public, max-age=300, s-maxage=3600',
    },
  })
}

/**
 * `GET /api/maps-search?q=…&lat=…&lng=…` — proxies a Ghana-biased Google
 * Maps place search through SerpApi for the booking pickup picker.
 *
 * SerpApi sends no CORS headers and its key must stay server-side, so this
 * same-origin route is the only place the browser can reach Google Maps
 * search from. Input is validated, the key never leaves the server, and
 * failures map to `{ ok: false, reason }` so the client can fall back to the
 * paste-link / manual-pin options.
 */
export async function handleMapsSearch(request: Request): Promise<Response> {
  if (request.method !== 'GET') return jsonResponse({ ok: false, reason: 'method' }, 405)

  const url = new URL(request.url)
  const q = (url.searchParams.get('q') || '').trim()
  if (q.length < 3 || q.length > MAX_QUERY_LENGTH) {
    return jsonResponse({ ok: false, reason: 'invalid' }, 400)
  }

  const latRaw = url.searchParams.get('lat')
  const lngRaw = url.searchParams.get('lng')
  let origin: { lat: number; lng: number } | null = null
  if ((latRaw != null) !== (lngRaw != null)) {
    return jsonResponse({ ok: false, reason: 'invalid' }, 400)
  }
  if (latRaw != null && lngRaw != null) {
    const lat = Number(latRaw)
    const lng = Number(lngRaw)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return jsonResponse({ ok: false, reason: 'invalid' }, 400)
    }
    origin = { lat, lng }
  }

  const result = await searchGhanaPlaces(q, origin, getSerpApiKey())
  return jsonResponse(result)
}

/* --------------------------------------------------------------------------
 * SerpApi Booking.com search (inlined — see the self-contained note above).
 *
 * This is the storefront's temporary live-inventory source. The Booking.com
 * engine is a *search* API: for a city/date/guest query it returns one
 * recommended room and price per property. It does not expose the full room
 * inventory, gallery or review text, so the page keeps its curated content
 * and uses this route for live rates, availability, policies, rating and
 * location. When collected inventory lands this response becomes the fallback.
 * ------------------------------------------------------------------------ */

const BOOKING_SEARCH_PATH = '/api/booking-search'
const BOOKING_TIMEOUT_MS = 10_000
const BOOKING_CITY_RESULT_LIMIT = 100
const BOOKING_NAME_RESULT_LIMIT = 25
const BOOKING_LIST_RESULT_LIMIT = 30
const MAX_BOOKING_QUERY_LENGTH = 120
const MAX_BOOKING_CITY_LENGTH = 80
const MAX_BOOKING_STAY_NIGHTS = 90

export interface BookingRoom {
  name: string
  type: string | null
  beds: number | null
  bedOptions: string[]
  bedrooms: number | null
  bathrooms: number | null
  kitchens: number | null
  livingRooms: number | null
  size: string | null
}

export interface BookingProperty {
  propertyId: number | null
  name: string
  type: string | null
  hotelClass: number | null
  preferredPartner: boolean
  link: string | null
  location: string | null
  address: string | null
  distance: string | null
  publicTransport: string | null
  lat: number | null
  lng: number | null
  rating: number | null
  ratingText: string | null
  reviews: number | null
  locationRating: number | null
  externalRating: number | null
  externalReviews: number | null
  price: number | null
  pricePerNight: number | null
  oldPrice: number | null
  taxesAndFees: number | null
  currency: string | null
  rooms: BookingRoom[]
  mealPlan: string | null
  freeCancellation: boolean
  freeCancellationUntil: string | null
  noPrepayment: boolean
  availability: string | null
  soldOut: boolean
  deals: string[]
  thumbnail: string | null
}

export type BookingSearchFailure =
  | 'invalid'
  | 'not_configured'
  | 'quota'
  | 'upstream'
  | 'not_found'

export type BookingSearchResult =
  | { ok: true; property: BookingProperty }
  | { ok: false; reason: BookingSearchFailure }

export type BookingListSearchResult =
  | { ok: true; properties: BookingProperty[] }
  | { ok: false; reason: BookingSearchFailure }

export interface BookingSearchParams {
  query: string
  city: string
  propertyId: number | null
  checkIn: string
  checkOut: string
  adults: number
  children: number
  childAges: number[]
  rooms: number
}

interface SerpApiBookingRoomRaw {
  name?: string
  type?: string
  beds?: number
  bed_options?: Array<Record<string, number>>
  bedrooms?: number
  bathrooms?: number
  kitchens?: number
  living_rooms?: number
  size?: string
}

interface SerpApiBookingPropertyRaw {
  property_id?: number
  name?: string
  type?: string
  hotel_class?: number
  preferred_partner?: boolean
  link?: string
  location?: string
  address?: string
  distance?: string
  public_transport?: string
  gps_coordinates?: { latitude?: number; longitude?: number }
  rating?: number
  rating_text?: string
  reviews?: number
  location_rating?: number
  external_rating?: number
  external_reviews?: number
  price?: string
  extracted_price?: number
  currency?: string
  old_price?: string
  extracted_old_price?: number
  price_per_night?: string
  extracted_price_per_night?: number
  taxes_and_fees?: string
  extracted_taxes_and_fees?: number
  deals?: string[]
  rooms?: SerpApiBookingRoomRaw[]
  meal_plan?: string
  free_cancellation?: boolean
  free_cancellation_until?: string
  no_prepayment?: boolean
  availability?: string
  sold_out?: boolean
  thumbnail?: string
}

interface SerpApiBookingResponse {
  error?: string
  properties?: SerpApiBookingPropertyRaw[]
  search_metadata?: { status?: string }
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null
  }
  return date
}

function normaliseBookingName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function bookingPhraseIncludes(haystack: string, needle: string): boolean {
  const phrase = normaliseBookingName(needle)
  if (!phrase) return false
  return ` ${normaliseBookingName(haystack)} `.includes(` ${phrase} `)
}

function bookingNameScore(query: string, candidate: string): number {
  const a = normaliseBookingName(query)
  const b = normaliseBookingName(candidate)
  if (!a || !b) return 0
  if (a === b) return 100
  // Accept only when the candidate extends the complete query with generic
  // wording. The reverse direction is unsafe: "East Legon Serviced
  // Apartments" must not match a location-only listing called "East legon".
  if (bookingPhraseIncludes(candidate, query)) return 80
  return 0
}

function bookingLocationScore(city: string, property: SerpApiBookingPropertyRaw): number {
  const needle = normaliseBookingName(city)
  if (!needle) return 0
  return bookingPhraseIncludes(
    [property.location, property.address].filter(Boolean).join(' '),
    needle,
  ) ? 20 : 0
}

const BED_LABELS: Record<string, string> = {
  king_bed: 'king bed',
  queen_bed: 'queen bed',
  double_bed: 'double bed',
  large_double_bed: 'large double bed',
  twin_bed: 'twin bed',
  single_bed: 'single bed',
  sofa_bed: 'sofa bed',
  bunk_bed: 'bunk bed',
  futon: 'futon',
}

function normaliseBedOptions(options: Array<Record<string, number>> | undefined): string[] {
  if (!Array.isArray(options)) return []
  const beds: string[] = []
  for (const option of options) {
    if (!option || typeof option !== 'object') continue
    for (const [key, count] of Object.entries(option)) {
      if (!Number.isFinite(count) || count <= 0) continue
      const label = BED_LABELS[key] ?? key.replace(/_/g, ' ')
      beds.push(`${count} ${label}${count === 1 ? '' : 's'}`)
    }
  }
  return beds
}

function normaliseBookingRoom(raw: SerpApiBookingRoomRaw): BookingRoom | null {
  const name = stringValue(raw.name)
  if (!name) return null
  return {
    name,
    type: stringValue(raw.type),
    beds: finiteNumber(raw.beds),
    bedOptions: normaliseBedOptions(raw.bed_options),
    bedrooms: finiteNumber(raw.bedrooms),
    bathrooms: finiteNumber(raw.bathrooms),
    kitchens: finiteNumber(raw.kitchens),
    livingRooms: finiteNumber(raw.living_rooms),
    size: stringValue(raw.size),
  }
}

function normaliseBookingProperty(raw: SerpApiBookingPropertyRaw): BookingProperty | null {
  const name = stringValue(raw.name)
  if (!name) return null
  const lat = finiteNumber(raw.gps_coordinates?.latitude)
  const lng = finiteNumber(raw.gps_coordinates?.longitude)
  return {
    propertyId: finiteNumber(raw.property_id),
    name,
    type: stringValue(raw.type),
    hotelClass: finiteNumber(raw.hotel_class),
    preferredPartner: raw.preferred_partner === true,
    link: stringValue(raw.link),
    location: stringValue(raw.location),
    address: stringValue(raw.address),
    distance: stringValue(raw.distance),
    publicTransport: stringValue(raw.public_transport),
    lat,
    lng,
    rating: finiteNumber(raw.rating),
    ratingText: stringValue(raw.rating_text),
    reviews: finiteNumber(raw.reviews),
    locationRating: finiteNumber(raw.location_rating),
    externalRating: finiteNumber(raw.external_rating),
    externalReviews: finiteNumber(raw.external_reviews),
    price: finiteNumber(raw.extracted_price),
    pricePerNight: finiteNumber(raw.extracted_price_per_night),
    oldPrice: finiteNumber(raw.extracted_old_price),
    taxesAndFees: finiteNumber(raw.extracted_taxes_and_fees),
    currency: stringValue(raw.currency),
    rooms: (Array.isArray(raw.rooms) ? raw.rooms : [])
      .map(normaliseBookingRoom)
      .filter((room): room is BookingRoom => room !== null),
    mealPlan: stringValue(raw.meal_plan),
    freeCancellation: raw.free_cancellation === true,
    freeCancellationUntil: stringValue(raw.free_cancellation_until),
    noPrepayment: raw.no_prepayment === true,
    availability: stringValue(raw.availability),
    soldOut: raw.sold_out === true,
    deals: Array.isArray(raw.deals)
      ? raw.deals.filter((deal): deal is string => typeof deal === 'string' && deal.trim().length > 0)
      : [],
    thumbnail: stringValue(raw.thumbnail),
  }
}

function pickBookingMatch(
  properties: SerpApiBookingPropertyRaw[] | undefined,
  params: BookingSearchParams,
): BookingProperty | null {
  if (!Array.isArray(properties) || properties.length === 0) return null

  const scored = properties
    .map((property) => {
      const idMatch = params.propertyId !== null && property.property_id === params.propertyId
      const nameScore = bookingNameScore(params.query, property.name || '')
      const locationScore = bookingLocationScore(params.city, property)
      const safeNameMatch = nameScore > 0 && locationScore > 0
      const score = idMatch ? 200 : safeNameMatch ? nameScore + locationScore : 0
      return { property, score, hasPrice: finiteNumber(property.extracted_price_per_night) !== null }
    })
    .filter((entry) => entry.score >= 100)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (a.hasPrice !== b.hasPrice) return a.hasPrice ? -1 : 1
      return (a.property.property_id ?? 0) - (b.property.property_id ?? 0)
    })

  if (scored.length === 0) return null
  return normaliseBookingProperty(scored[0].property)
}

function bookingQueryString(
  query: string,
  params: BookingSearchParams,
  apiKey: string,
  limit: number,
): string {
  const search = new URLSearchParams({
    engine: 'booking',
    q: query,
    check_in_date: params.checkIn,
    check_out_date: params.checkOut,
    adults: String(params.adults),
    children: String(params.children),
    rooms: String(params.rooms),
    currency: 'USD',
    hl: 'en-us',
    device: 'desktop',
    limit: String(limit),
    api_key: apiKey,
  })
  if (params.children > 0) {
    search.set('children_ages', params.childAges.join(','))
  }
  return `${SERPAPI_SEARCH_ENDPOINT}?${search.toString()}`
}

async function fetchBookingSearch(
  url: string,
): Promise<{ ok: true; body: SerpApiBookingResponse } | { ok: false; reason: BookingSearchFailure }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), BOOKING_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(url, { signal: controller.signal })
  } catch {
    return { ok: false, reason: 'upstream' }
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    if (response.status === 429) return { ok: false, reason: 'quota' }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, reason: 'not_configured' }
    }
    return { ok: false, reason: 'upstream' }
  }

  const body = (await response.json().catch(() => null)) as SerpApiBookingResponse | null
  if (!body || body.search_metadata?.status === 'Error') {
    return { ok: false, reason: 'upstream' }
  }
  return { ok: true, body }
}

/**
 * Vercel Preview may not have the SerpApi key. The platform API does, so ask
 * it for the raw city inventory and keep all normalisation here. The key never
 * reaches the browser.
 */
async function fetchBackendBookingProperties(
  params: BookingSearchParams,
): Promise<{ ok: true; properties: SerpApiBookingPropertyRaw[] } | { ok: false; reason: BookingSearchFailure }> {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  // This storefront's platform API. Do not derive this from VITE_API_URL:
  // older deployments point that at the Africa API, where this brand-scoped
  // fallback route does not exist.
  const configured = env?.BOOKING_SEARCH_API_URL?.trim() || 'https://api.travioghana.com'
  const origin = configured.replace(/\/api\/?$/, '').replace(/\/+$/, '')
  const query = new URLSearchParams({
    q: params.query,
    city: params.city,
    checkIn: params.checkIn,
    checkOut: params.checkOut,
    adults: String(params.adults),
    children: String(params.children),
    rooms: String(params.rooms),
  })
  if (params.children > 0 && params.childAges.length > 0) {
    query.set('childAges', params.childAges.join(','))
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), BOOKING_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(`${origin}/api/travioghana/booking-search?${query.toString()}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    })
  } catch {
    return { ok: false, reason: 'upstream' }
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    if (response.status === 429) return { ok: false, reason: 'quota' }
    if (response.status === 503) return { ok: false, reason: 'not_configured' }
    return { ok: false, reason: 'upstream' }
  }

  const body = (await response.json().catch(() => null)) as
    | { status?: string; data?: { properties?: unknown } }
    | null
  if (!body || body.status !== 'success' || !Array.isArray(body.data?.properties)) {
    return { ok: false, reason: 'upstream' }
  }
  return { ok: true, properties: body.data.properties as SerpApiBookingPropertyRaw[] }
}

function prefersSecondMatch(
  first: BookingProperty | null,
  second: BookingProperty | null,
): boolean {
  if (!second) return false
  if (!first) return true
  if (second.pricePerNight !== null && first.pricePerNight === null) return true
  if (second.rooms.length > 0 && first.rooms.length === 0) return true
  return false
}

/**
 * Looks up a property's live Booking.com rate. City-first because the exact-name
 * query can return a curated/sold-out card without a price while the city
 * result carries the live quote (observed with The Signature in Accra).
 */
export async function searchBookingProperty(
  params: BookingSearchParams,
  apiKey: string,
): Promise<BookingSearchResult> {
  if (!apiKey) {
    const fallback = await fetchBackendBookingProperties(params)
    if (!fallback.ok) return { ok: false, reason: fallback.reason }
    const match = pickBookingMatch(fallback.properties, params)
    return match ? { ok: true, property: match } : { ok: false, reason: 'not_found' }
  }

  let cityMatch: BookingProperty | null = null
  if (params.city) {
    const cityResult = await fetchBookingSearch(
      bookingQueryString(params.city, params, apiKey, BOOKING_CITY_RESULT_LIMIT),
    )
    if (cityResult.ok) {
      cityMatch = pickBookingMatch(cityResult.body.properties, params)
    } else if (cityResult.reason === 'not_configured' || cityResult.reason === 'quota') {
      return { ok: false, reason: cityResult.reason }
    }
  }

  if (cityMatch && cityMatch.pricePerNight !== null) {
    return { ok: true, property: cityMatch }
  }

  const nameResult = await fetchBookingSearch(
    bookingQueryString(params.query, params, apiKey, BOOKING_NAME_RESULT_LIMIT),
  )
  const nameMatch = nameResult.ok ? pickBookingMatch(nameResult.body.properties, params) : null

  if (prefersSecondMatch(cityMatch, nameMatch)) {
    return { ok: true, property: nameMatch as BookingProperty }
  }
  if (cityMatch) return { ok: true, property: cityMatch }
  if (nameMatch) return { ok: true, property: nameMatch }
  if (!nameResult.ok && nameResult.reason !== 'upstream') {
    return { ok: false, reason: nameResult.reason }
  }
  return { ok: false, reason: 'not_found' }
}

/** Ghana bounds, used when a Booking.com row has coordinates but no country. */
const GHANA_BOUNDS = {
  minLat: 4.4,
  maxLat: 11.6,
  minLng: -3.5,
  maxLng: 1.4,
} as const

function isGhanaBookingProperty(property: BookingProperty): boolean {
  const link = String(property.link || '').toLowerCase()
  if (link.includes('/hotel/gh/') || link.includes('booking.com/hotel/gh')) return true

  const location = `${property.location || ''} ${property.address || ''}`.toLowerCase()
  if (location.includes('ghana')) return true

  if (property.lat !== null && property.lng !== null) {
    return property.lat >= GHANA_BOUNDS.minLat
      && property.lat <= GHANA_BOUNDS.maxLat
      && property.lng >= GHANA_BOUNDS.minLng
      && property.lng <= GHANA_BOUNDS.maxLng
  }
  return false
}

function bookingPropertyKey(property: BookingProperty): string {
  return property.propertyId
    ? `id:${property.propertyId}`
    : `name:${normaliseBookingName(property.name)}`
}

/**
 * Search results for the stays page. Unlike `searchBookingProperty` (which
 * picks the single property a detail page is asking about), this returns the
 * city's live Booking.com inventory, scoped to Ghana and deduplicated.
 */
export async function searchBookingProperties(
  params: BookingSearchParams,
  apiKey: string,
): Promise<BookingListSearchResult> {
  let rawProperties: SerpApiBookingPropertyRaw[]
  if (!apiKey) {
    const fallback = await fetchBackendBookingProperties(params)
    if (!fallback.ok) return { ok: false, reason: fallback.reason }
    rawProperties = fallback.properties
  } else {
    const base = (params.city || params.query).trim()
    if (!base) return { ok: false, reason: 'invalid' }
    const query = /ghana/i.test(base) ? base : `${base}, Ghana`

    const result = await fetchBookingSearch(
      bookingQueryString(query, params, apiKey, BOOKING_CITY_RESULT_LIMIT),
    )
    if (!result.ok) return { ok: false, reason: result.reason }
    rawProperties = result.body.properties || []
  }

  const seen = new Set<string>()
  const properties: BookingProperty[] = []
  for (const raw of rawProperties) {
    const normalised = normaliseBookingProperty(raw)
    if (!normalised || !isGhanaBookingProperty(normalised)) continue

    const key = bookingPropertyKey(normalised)
    if (seen.has(key)) continue
    seen.add(key)
    properties.push(normalised)
    if (properties.length >= BOOKING_LIST_RESULT_LIMIT) break
  }

  return { ok: true, properties }
}

function bookingJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Live rates are a shared, non-personalised quote. Cache them at the CDN
      // for an hour (matching SerpApi's own cache window) so repeat views of a
      // city/date combination never spend another SerpApi credit.
      'Cache-Control': status >= 400
        ? 'no-store'
        : 'public, max-age=300, s-maxage=3600',
    },
  })
}

export function parseBookingSearchParams(
  url: URL,
): { ok: true; params: BookingSearchParams } | { ok: false; reason: 'invalid' } {
  const query = (url.searchParams.get('q') || '').trim()
  const city = (url.searchParams.get('city') || '').trim()
  const checkIn = (url.searchParams.get('checkIn') || '').trim()
  const checkOut = (url.searchParams.get('checkOut') || '').trim()
  const propertyIdRaw = (url.searchParams.get('propertyId') || '').trim()
  const adultsRaw = (url.searchParams.get('adults') || '').trim()
  const childrenRaw = (url.searchParams.get('children') || '0').trim()
  const roomsRaw = (url.searchParams.get('rooms') || '').trim()
  const childAgesRaw = (url.searchParams.get('childAges') || '').trim()

  if (
    query.length < 3
    || query.length > MAX_BOOKING_QUERY_LENGTH
    || city.length > MAX_BOOKING_CITY_LENGTH
  ) {
    return { ok: false, reason: 'invalid' }
  }

  const checkInDate = parseIsoDate(checkIn)
  const checkOutDate = parseIsoDate(checkOut)
  if (!checkInDate || !checkOutDate) return { ok: false, reason: 'invalid' }
  const nights = Math.round((checkOutDate.getTime() - checkInDate.getTime()) / 86_400_000)
  if (nights < 1 || nights > MAX_BOOKING_STAY_NIGHTS) return { ok: false, reason: 'invalid' }

  const adults = Number(adultsRaw)
  const children = Number(childrenRaw)
  const rooms = Number(roomsRaw)
  const propertyId = propertyIdRaw ? Number(propertyIdRaw) : null
  if (
    !Number.isInteger(adults) || adults < 1 || adults > 30
    || !Number.isInteger(children) || children < 0 || children > 10
    || !Number.isInteger(rooms) || rooms < 1 || rooms > 30
    || rooms > adults
    || (propertyId !== null && (!Number.isInteger(propertyId) || propertyId <= 0))
  ) {
    return { ok: false, reason: 'invalid' }
  }

  const childAges = childAgesRaw
    ? childAgesRaw.split(',').map((value) => Number(value.trim()))
    : []
  if (children === 0) {
    childAges.length = 0
  } else if (
    childAges.length !== children
    || childAges.some((age) => !Number.isInteger(age) || age < 0 || age > 17)
  ) {
    return { ok: false, reason: 'invalid' }
  }

  return {
    ok: true,
    params: {
      query,
      city,
      propertyId,
      checkIn,
      checkOut,
      adults,
      children,
      childAges,
      rooms,
    },
  }
}

export async function handleBookingSearch(request: Request): Promise<Response> {
  if (request.method !== 'GET') return bookingJsonResponse({ ok: false, reason: 'method' }, 405)

  const url = new URL(request.url)
  const parsed = parseBookingSearchParams(url)
  if (!parsed.ok) return bookingJsonResponse({ ok: false, reason: parsed.reason }, 400)

  const result = url.searchParams.get('list') === '1'
    ? await searchBookingProperties(parsed.params, getSerpApiKey())
    : await searchBookingProperty(parsed.params, getSerpApiKey())
  return bookingJsonResponse(result)
}

/* --------------------------------------------------------------------------
 * Google-backed imagery and reviews for reference properties.
 *
 * SerpApi's Booking engine returns one thumbnail and no review text. Google
 * Images indexes the actual cf.bstatic.com photos from the Booking listing,
 * and Google Hotels exposes property reviews through a precomputed token.
 * Both routes keep the SerpApi key server-side and cache briefly.
 * ------------------------------------------------------------------------ */

const BOOKING_GALLERY_PATH = '/api/booking-gallery'
const GOOGLE_REVIEWS_PATH = '/api/google-reviews'
const GOOGLE_IMAGES_TIMEOUT_MS = 12_000
const GOOGLE_REVIEWS_TIMEOUT_MS = 12_000
const GALLERY_CACHE_TTL_MS = 10 * 60_000
const REVIEWS_CACHE_TTL_MS = 10 * 60_000
const GALLERY_MAX_IMAGES = 40
const REVIEWS_MAX_ITEMS = 6

export interface BookingGalleryData {
  propertyName: string | null
  images: string[]
  thumbnail: string | null
}

export type BookingGalleryOutcome =
  | { ok: true; data: BookingGalleryData }
  | { ok: false; reason: 'invalid' | 'not_configured' | 'quota' | 'unavailable' }

interface SerpApiGoogleImagesResponse {
  search_metadata?: { status?: string }
  images_results?: Array<{
    link?: string
    source?: string
    original?: string
    thumbnail?: string
  }>
}

export interface GoogleReviewQuote {
  id: string
  quote: string
  score: number
  date: string | null
  author: string | null
}

export interface GoogleReviewsData {
  reviews: GoogleReviewQuote[]
}

export type GoogleReviewsOutcome =
  | { ok: true; data: GoogleReviewsData }
  | { ok: false; reason: 'invalid' | 'not_configured' | 'quota' | 'unavailable' }

interface SerpApiGoogleReviewsResponse {
  search_metadata?: { status?: string }
  reviews?: Array<{
    rating?: number
    snippet?: string
    date?: string
    user?: { name?: string }
  }>
}

const galleryCache = new Map<string, { expiresAt: number; data: BookingGalleryData }>()
const googleReviewsCache = new Map<string, { expiresAt: number; data: GoogleReviewsData }>()

/** Clears the in-memory gallery cache (tests, forced refresh). */
export function clearBookingGalleryCache(): void {
  galleryCache.clear()
}

/** Clears the in-memory Google review cache (tests, forced refresh). */
export function clearGoogleReviewsCache(): void {
  googleReviewsCache.clear()
}

function isBookingImageUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.startsWith('https://')) return false
  try {
    const host = new URL(value).hostname
    return host === 'bstatic.com'
      || host.endsWith('.bstatic.com')
      || host === 'booking.com'
      || host.endsWith('.booking.com')
  } catch {
    return false
  }
}

function bookingPhotoId(value: string): string {
  try {
    const path = new URL(value).pathname
    const match = /\/xdata\/images\/hotel\/[^/]+\/([^/.]+)\./.exec(path)
    return match?.[1] ?? value
  } catch {
    return value
  }
}

function imageQuality(value: string): number {
  if (value.includes('/max1024x768/')) return 4
  if (value.includes('/max500/')) return 3
  if (value.includes('/max300/')) return 2
  if (value.includes('/square600/')) return 1
  return 0
}

function normaliseBookingGallery(
  body: SerpApiGoogleImagesResponse,
  propertyName: string,
): BookingGalleryData {
  const byPhoto = new Map<string, string>()
  for (const result of Array.isArray(body.images_results) ? body.images_results : []) {
    const original = result.original
    if (!isBookingImageUrl(original)) continue
    const source = `${result.source ?? ''} ${result.link ?? ''}`.toLowerCase()
    if (!source.includes('booking.com')) continue
    const photoId = bookingPhotoId(original)
    const current = byPhoto.get(photoId)
    if (!current || imageQuality(original) > imageQuality(current)) {
      byPhoto.set(photoId, original)
    }
  }
  const images = [...byPhoto.values()].slice(0, GALLERY_MAX_IMAGES)
  return {
    propertyName,
    images,
    thumbnail: images[0] ?? null,
  }
}

export async function searchBookingGallery(
  propertyName: string,
  city: string,
  apiKey: string,
): Promise<BookingGalleryOutcome> {
  if (!apiKey.trim()) return { ok: false, reason: 'not_configured' }

  const cacheKey = `${propertyName}|${city}`.trim().toLowerCase()
  const cached = galleryCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, data: cached.data }
  }

  const safeName = propertyName.replace(/"/g, ' ').trim()
  const query = `site:booking.com "${safeName}" ${city}`.trim()
  const search = new URLSearchParams({
    engine: 'google_images',
    q: query,
    hl: 'en',
    gl: 'gh',
    api_key: apiKey,
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), GOOGLE_IMAGES_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(`${SERPAPI_SEARCH_ENDPOINT}?${search.toString()}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    })
  } catch {
    return { ok: false, reason: 'unavailable' }
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    if (response.status === 429) return { ok: false, reason: 'quota' }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, reason: 'not_configured' }
    }
    return { ok: false, reason: 'unavailable' }
  }

  const body = (await response.json().catch(() => null)) as SerpApiGoogleImagesResponse | null
  if (!body || body.search_metadata?.status === 'Error') {
    return { ok: false, reason: 'unavailable' }
  }

  const data = normaliseBookingGallery(body, propertyName)
  if (galleryCache.size >= 50) {
    const oldest = galleryCache.keys().next().value
    if (oldest) galleryCache.delete(oldest)
  }
  galleryCache.set(cacheKey, {
    expiresAt: Date.now() + GALLERY_CACHE_TTL_MS,
    data,
  })
  return { ok: true, data }
}

function bookingGalleryJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status >= 400 ? 'no-store' : 'public, max-age=600, s-maxage=3600',
    },
  })
}

export async function handleBookingGallery(
  request: Request,
  apiKey = getSerpApiKey(),
): Promise<Response> {
  if (request.method !== 'GET') {
    return bookingGalleryJsonResponse({ ok: false, reason: 'invalid' }, 405)
  }

  const url = new URL(request.url)
  const propertyName = (url.searchParams.get('name') || '').trim()
  const city = (url.searchParams.get('city') || '').trim()
  if (
    propertyName.length < 3
    || propertyName.length > 160
    || city.length < 2
    || city.length > 80
  ) {
    return bookingGalleryJsonResponse({ ok: false, reason: 'invalid' }, 400)
  }

  const result = await searchBookingGallery(propertyName, city, apiKey)
  if (result.ok) return bookingGalleryJsonResponse({ ok: true, data: result.data })

  return bookingGalleryJsonResponse(
    { ok: false, reason: result.reason },
    result.reason === 'quota' ? 429 : result.reason === 'not_configured' ? 503 : 502,
  )
}

function normaliseGoogleReviews(body: SerpApiGoogleReviewsResponse): GoogleReviewsData {
  const reviews = (Array.isArray(body.reviews) ? body.reviews : [])
    .map((raw, index): GoogleReviewQuote | null => {
      const quote = typeof raw.snippet === 'string' ? raw.snippet.trim() : ''
      const score = finiteNumber(raw.rating)
      if (!quote || score === null || score < 4.5) return null
      return {
        id: `google-review-${index}`,
        quote,
        score,
        date: stringValue(raw.date),
        author: stringValue(raw.user?.name),
      }
    })
    .filter((review): review is GoogleReviewQuote => review !== null)
    .slice(0, REVIEWS_MAX_ITEMS)

  return { reviews }
}

export async function searchGoogleReviews(
  propertyToken: string,
  apiKey: string,
): Promise<GoogleReviewsOutcome> {
  if (!apiKey.trim()) return { ok: false, reason: 'not_configured' }

  const cached = googleReviewsCache.get(propertyToken)
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, data: cached.data }
  }

  const search = new URLSearchParams({
    engine: 'google_hotels_reviews',
    property_token: propertyToken,
    hl: 'en',
    sort_by: '1',
    api_key: apiKey,
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), GOOGLE_REVIEWS_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(`${SERPAPI_SEARCH_ENDPOINT}?${search.toString()}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    })
  } catch {
    return { ok: false, reason: 'unavailable' }
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    if (response.status === 429) return { ok: false, reason: 'quota' }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, reason: 'not_configured' }
    }
    return { ok: false, reason: 'unavailable' }
  }

  const body = (await response.json().catch(() => null)) as SerpApiGoogleReviewsResponse | null
  if (!body || body.search_metadata?.status === 'Error') {
    return { ok: false, reason: 'unavailable' }
  }

  const data = normaliseGoogleReviews(body)
  if (googleReviewsCache.size >= 50) {
    const oldest = googleReviewsCache.keys().next().value
    if (oldest) googleReviewsCache.delete(oldest)
  }
  googleReviewsCache.set(propertyToken, {
    expiresAt: Date.now() + REVIEWS_CACHE_TTL_MS,
    data,
  })
  return { ok: true, data }
}

function googleReviewsJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status >= 400 ? 'no-store' : 'public, max-age=300, s-maxage=600',
    },
  })
}

export async function handleGoogleReviews(
  request: Request,
  apiKey = getSerpApiKey(),
): Promise<Response> {
  if (request.method !== 'GET') {
    return googleReviewsJsonResponse({ ok: false, reason: 'invalid' }, 405)
  }

  const propertyToken = (new URL(request.url).searchParams.get('propertyToken') || '').trim()
  if (propertyToken.length < 8 || propertyToken.length > 600) {
    return googleReviewsJsonResponse({ ok: false, reason: 'invalid' }, 400)
  }

  const result = await searchGoogleReviews(propertyToken, apiKey)
  if (result.ok) return googleReviewsJsonResponse({ ok: true, data: result.data })

  return googleReviewsJsonResponse(
    { ok: false, reason: result.reason },
    result.reason === 'quota' ? 429 : result.reason === 'not_configured' ? 503 : 502,
  )
}

export default async function middleware(request: Request) {
  const url = new URL(request.url)
  const pathname = url.pathname
  const ua = request.headers.get('user-agent') || ''

  // SerpApi-backed Booking.com search proxy — handled before every rewrite so
  // it can never be SPA-rewritten or served the bot prerender.
  if (pathname === BOOKING_SEARCH_PATH) return handleBookingSearch(request)

  // Booking.com gallery via SerpApi Google Images — same rule as above.
  if (pathname === BOOKING_GALLERY_PATH) return handleBookingGallery(request)

  // Google Hotels review text proxy — same rule as above.
  if (pathname === GOOGLE_REVIEWS_PATH) return handleGoogleReviews(request)

  // SerpApi-backed Google Maps search proxy — handled before every rewrite so
  // it can never be SPA-rewritten or served the bot prerender.
  if (pathname === MAPS_SEARCH_PATH) return handleMapsSearch(request)

  // Vercel's Image Optimization endpoint carries every parameter in the query
  // string, so `/_vercel/image` has no file extension. Without this guard it
  // clears `isStatic()` (no known extension), clears the bot prerouter (no dot
  // at all) and lands on the SPA rewrite at the bottom, which answers with
  // index.html instead of an optimized image — observed on prod as a 5,267-byte
  // text/html response for an image request. Hand it straight to the platform.
  if (pathname.startsWith('/_vercel/')) return

  // Let static files pass through
  if (isStatic(pathname)) return

  // Old links with a trailing slash must reach the same public page. The
  // backend treats /tours/ and /about-us/ as unknown routes and returns 404,
  // while our sitemap and app use the bare path. Consolidate both visitors
  // and crawlers before selecting either the prerender or SPA handler.
  const barePath = pathname.replace(/\/+$/, '') || '/'
  const isPublicPage = PRERENDER_ROUTES.has(barePath)
    || barePath === '/tours'
    || barePath === '/restaurants'
    || isEntityRoute(barePath)
  if (isReadMethod(request.method) && pathname !== barePath && isPublicPage) {
    url.pathname = barePath
    return new Response(null, {
      status: 308,
      headers: { Location: url.toString() },
    })
  }

  // The /stories/* placeholder pages are retired; every published story URL
  // now 308s to the closest real guide so old sitemap entries and backlinks
  // keep resolving. Keep this map in step with src/lib/storyRedirects.ts —
  // this file cannot import it (see the self-contained warning at the top).
  const storySlug = barePath.match(/^\/stories\/([^/]+)$/)?.[1]
  if (isReadMethod(request.method) && (barePath === '/stories' || storySlug !== undefined)) {
    const STORY_REDIRECTS: Record<string, string> = {
      'exploring-the-canopy-a-guide-to-kakum-national-park': '/blog/kakum-national-park-canopy-walkway',
      'the-history-and-heritage-of-cape-coast-castle': '/blog/cape-coast-and-elmina-castles-guide',
      'wildlife-encounters-mole-national-park-safari': '/blog/mole-national-park-safari-guide',
      'exploring-ashanti-culture-in-kumasi': '/blog/kumasi-ashanti-heritage-guide',
    }
    const key = (storySlug ?? '').replace(/\.html$/, '')
    url.pathname = STORY_REDIRECTS[key] ?? '/blog'
    return new Response(null, {
      status: 308,
      headers: { Location: url.toString() },
    })
  }

  // Bot detection: rewrite to prerender endpoint
  if (isReadMethod(request.method) && isBot(ua) && !shouldSkip(pathname)) {
    const target = `${pathname}${url.search}`

    // The real app, rendered at build time. Served only to bots; humans keep
    // the SPA shell. Path shape mirrors what the prerenderer writes
    // (dist/__seo/<route>/index.html, and dist/__seo/index.html for /).
    //
    // The query-variant hubs (/places?region=…) are real, self-canonical
    // pages rendered live by the backend prerenderer. The static file must
    // not swallow them: its canonical is the bare path and it knows nothing
    // about the region, which is what used to collapse every region hub.
    const isIndexableHub = pathname === '/places' && Boolean(url.searchParams.get('region'))
    if (PRERENDER_ROUTES.has(pathname) && !isIndexableHub) {
      const dir = pathname === '/' ? '/__seo' : `/__seo${pathname}`
      return new Response(null, {
        status: 200,
        headers: {
          'x-middleware-rewrite': `${dir}/index.html`,
          'X-Prerender-Bot': 'true',
        },
      })
    }

    // The prerenderer resolves the brand from `host`: without it every
    // travighana.com request falls back to the Expedition-Go Tours brand and
    // ships expeditiongotours.com canonicals. The proxy targets a shared API
    // host, so the public host must travel in the query string (preview hosts
    // are pinned to TravioGhana by prerenderPublicHost).
    const publicHost = prerenderPublicHost(request.headers.get('x-forwarded-host') || url.host)
    const proxied = await proxyPrerenderForBot(request, target, pathname, publicHost)
    if (proxied) return proxied
    // Upstream fetch failed at the edge: fall back to the platform rewrite so
    // the backend still gets a chance to answer.
    return new Response(null, {
      status: 200,
      headers: {
        'x-middleware-rewrite': buildPrerenderUrl(target, publicHost).toString(),
        'X-Prerender-Bot': 'true',
      },
    })
  }

  // True 404s for visitors on entity routes: the SPA renders a nice empty
  // state for an unknown slug, but with HTTP 200 it is a soft 404. Ask the
  // backend prerenderer (HEAD, cached per edge instance) and only rewrite to
  // index.html when the entity exists (or the probe cannot decide).
  if (isReadMethod(request.method) && isEntityRoute(barePath) && !shouldSkip(pathname)) {
    const publicHost = prerenderPublicHost(request.headers.get('x-forwarded-host') || url.host)
    const exists = await entityExists(request, barePath, publicHost)
    if (!exists) return entityNotFoundResponse(request.method === 'HEAD')
  }

  // SPA routing: rewrite non-file requests to index.html
  if (isReadMethod(request.method) && !pathname.includes('.')) {
    const indexUrl = new URL('/index.html', request.url)
    return new Response(null, {
      status: 200,
      headers: {
        'x-middleware-rewrite': indexUrl.toString(),
      },
    })
  }
}
