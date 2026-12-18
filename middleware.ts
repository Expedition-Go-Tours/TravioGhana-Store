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
  // Combo checkout and confirmation are per-session app pages (noindex);
  // serve them the SPA shell rather than asking the backend prerenderer.
  '/december-deals/checkout', '/december-deals/confirmation',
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
  '/payments-and-security', '/transport', '/december-deals',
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
export const SERPAPI_ACCOUNT_ENDPOINT = 'https://serpapi.com/account'
export const SERPAPI_STATUS_PATH = '/api/maps-search/status'

const SERPAPI_STATUS_TTL_MS = 5 * 60_000
const SERPAPI_ACCOUNT_TIMEOUT_MS = 3000
const SERPAPI_DEFAULT_LOW_THRESHOLD = 10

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

async function fetchWithTimeout(url: string, timeoutMs = MAPS_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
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
 * SerpApi key pool, usage monitor and automatic failover
 *
 * The primary key is VITE_SERP_API_KEY (or legacy aliases). Additional keys
 * can be supplied as VITE_SERP_API_KEY_2, VITE_SERP_API_KEY_3, ... (or
 * SERP_API_KEY_2 / SERPAPI_API_KEY_2). We check each key's /account usage,
 * warn before it runs out, and transparently retry the Google Maps request
 * with the next healthy key.
 * ------------------------------------------------------------------------ */

export interface SerpApiKeySpec {
  label: string
  key: string
}

type SerpApiKeyStateName = 'healthy' | 'low' | 'exhausted' | 'invalid' | 'unknown'

interface SerpApiKeyRuntime extends SerpApiKeySpec {
  priority: number
  remaining: number | null
  limit: number | null
  used: number | null
  renewalDate: string | null
  accountStatus: string | null
  checkedAt: number
  invalid: boolean
  exhausted: boolean
  lowNotified: boolean
  exhaustedNotified: boolean
  invalidNotified: boolean
}

interface SerpApiAccountResponse {
  account_status?: string
  total_searches_left?: number
  plan_searches_left?: number
  searches_per_month?: number
  this_month_usage?: number
  plan_renewal_date?: string
  error?: string
}

interface SerpApiAccountCheck {
  remaining: number | null
  limit: number | null
  used: number | null
  renewalDate: string | null
  accountStatus: string | null
  invalid: boolean
  exhausted: boolean
}

let serpApiEnvOverride: Record<string, string | undefined> | null = null
let serpApiPoolCache: { signature: string; entries: SerpApiKeyRuntime[] } | null = null
let lastSerpApiStatusCheckAt = 0
let serpApiStatusInFlight: Promise<void> | null = null
let serpApiMonitorTimer: ReturnType<typeof setInterval> | null = null

function getRuntimeEnv(): Record<string, string | undefined> {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {}
  return serpApiEnvOverride ? { ...proc, ...serpApiEnvOverride } : proc
}

/** Dev/test hook: inject `.env` values loaded by Vite into the server helper. */
export function configureSerpApiEnv(env: Record<string, string | undefined> | null): void {
  serpApiEnvOverride = env ? { ...env } : null
  serpApiPoolCache = null
  lastSerpApiStatusCheckAt = 0
}

function readSerpApiKeySpecs(): SerpApiKeySpec[] {
  const env = getRuntimeEnv()
  const specs: SerpApiKeySpec[] = []
  const seen = new Set<string>()
  const add = (label: string, value: string | undefined) => {
    const key = typeof value === 'string' ? value.trim() : ''
    if (!key || seen.has(key)) return
    seen.add(key)
    specs.push({ label, key })
  }
  add('primary', env.VITE_SERP_API_KEY || env.SERPAPI_API_KEY || env.SERP_API_KEY)
  for (let n = 2; n <= 10; n += 1) {
    add(
      `backup-${n - 1}`,
      env[`VITE_SERP_API_KEY_${n}`] ||
        env[`SERP_API_KEY_${n}`] ||
        env[`SERPAPI_API_KEY_${n}`],
    )
  }
  return specs
}

function getSerpApiPool(): SerpApiKeyRuntime[] {
  const specs = readSerpApiKeySpecs()
  const signature = specs.map((spec) => `${spec.label}:${spec.key}`).join('\n')
  if (serpApiPoolCache && serpApiPoolCache.signature === signature) return serpApiPoolCache.entries

  const previous = new Map<string, SerpApiKeyRuntime>()
  for (const entry of serpApiPoolCache?.entries || []) {
    previous.set(`${entry.label}:${entry.key}`, entry)
  }
  serpApiPoolCache = {
    signature,
    entries: specs.map((spec, priority) => {
      const existing = previous.get(`${spec.label}:${spec.key}`)
      return existing || {
        ...spec,
        priority,
        remaining: null,
        limit: null,
        used: null,
        renewalDate: null,
        accountStatus: null,
        checkedAt: 0,
        invalid: false,
        exhausted: false,
        lowNotified: false,
        exhaustedNotified: false,
        invalidNotified: false,
      }
    }),
  }
  lastSerpApiStatusCheckAt = 0
  return serpApiPoolCache.entries
}

function lowQuotaThreshold(): number {
  const raw = Number(getRuntimeEnv().SERP_API_LOW_QUOTA_THRESHOLD)
  if (Number.isFinite(raw) && raw >= 0) return Math.floor(raw)
  return SERPAPI_DEFAULT_LOW_THRESHOLD
}

function serpApiKeyState(entry: SerpApiKeyRuntime): SerpApiKeyStateName {
  if (entry.invalid) return 'invalid'
  if (entry.exhausted || (entry.remaining != null && entry.remaining <= 0)) return 'exhausted'
  if (entry.remaining == null) return 'unknown'
  if (entry.remaining <= lowQuotaThreshold()) return 'low'
  return 'healthy'
}

function notifySerpApiAlert(message: string, payload: Record<string, unknown>): void {
  console.warn(message)
  const webhookUrl = getRuntimeEnv().SERP_API_ALERT_WEBHOOK_URL?.trim()
  if (!webhookUrl) return
  try {
    void fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: message, ...payload }),
    }).catch(() => { /* alert delivery is best-effort */ })
  } catch {
    /* ignore malformed webhook URL */
  }
}

function notifySerpApiKeyState(entry: SerpApiKeyRuntime): void {
  const state = serpApiKeyState(entry)
  if (state === 'invalid') {
    if (entry.invalidNotified) return
    entry.invalidNotified = true
    notifySerpApiAlert(
      `[serpapi-key-pool] ${entry.label} key is invalid or unauthorized; it will be skipped.`,
      { event: 'serpapi_key_invalid', key: entry.label },
    )
    return
  }
  if (state === 'exhausted') {
    entry.lowNotified = true
    if (entry.exhaustedNotified) return
    entry.exhaustedNotified = true
    notifySerpApiAlert(
      `[serpapi-key-pool] ${entry.label} key has run out of searches` +
        (entry.renewalDate ? ` (renews ${entry.renewalDate})` : '') +
        '. Switching to the next available key.',
      {
        event: 'serpapi_key_exhausted',
        key: entry.label,
        remaining: entry.remaining,
        renewalDate: entry.renewalDate,
      },
    )
    return
  }
  if (state === 'low') {
    if (entry.lowNotified) return
    entry.lowNotified = true
    notifySerpApiAlert(
      `[serpapi-key-pool] ${entry.label} key is running low: ${entry.remaining ?? '?'}` +
        `${entry.limit != null ? `/${entry.limit}` : ''} searches left` +
        (entry.renewalDate ? ` (renews ${entry.renewalDate})` : '') +
        '. Preferring the next available key before it runs out.',
      {
        event: 'serpapi_key_low_quota',
        key: entry.label,
        remaining: entry.remaining,
        limit: entry.limit,
        renewalDate: entry.renewalDate,
      },
    )
    return
  }
  // Recovered / renewed: allow future threshold alerts again.
  if (entry.remaining != null && entry.remaining > lowQuotaThreshold()) {
    entry.lowNotified = false
    entry.exhaustedNotified = false
    entry.invalidNotified = false
  }
}

async function fetchSerpApiAccount(entry: SerpApiKeyRuntime): Promise<SerpApiAccountCheck | null> {
  let response: Response
  try {
    response = await fetchWithTimeout(
      `${SERPAPI_ACCOUNT_ENDPOINT}?api_key=${encodeURIComponent(entry.key)}`,
      SERPAPI_ACCOUNT_TIMEOUT_MS,
    )
  } catch {
    return null
  }
  if (response.status === 401 || response.status === 403) {
    return {
      remaining: 0,
      limit: entry.limit,
      used: entry.used,
      renewalDate: entry.renewalDate,
      accountStatus: 'Invalid API key',
      invalid: true,
      exhausted: false,
    }
  }
  if (!response.ok) return null
  const body = (await response.json().catch(() => null)) as SerpApiAccountResponse | null
  if (!body) return null
  const remaining =
    typeof body.total_searches_left === 'number'
      ? body.total_searches_left
      : typeof body.plan_searches_left === 'number'
        ? body.plan_searches_left
        : null
  const statusText = typeof body.account_status === 'string' ? body.account_status : null
  return {
    remaining,
    limit: typeof body.searches_per_month === 'number' ? body.searches_per_month : entry.limit,
    used: typeof body.this_month_usage === 'number' ? body.this_month_usage : entry.used,
    renewalDate: typeof body.plan_renewal_date === 'string' ? body.plan_renewal_date : entry.renewalDate,
    accountStatus: statusText,
    invalid: false,
    exhausted:
      (remaining != null && remaining <= 0) ||
      /run out of searches/i.test(statusText || ''),
  }
}

/**
 * Refresh usage for every configured key from SerpApi's free `/account`
 * endpoint. Cached for SERPAPI_STATUS_TTL_MS; force=true bypasses the cache.
 * Emits low-quota warnings before a key runs out.
 */
export async function refreshSerpApiUsage(options: { force?: boolean } = {}): Promise<void> {
  const entries = getSerpApiPool()
  if (entries.length === 0) return
  const now = Date.now()
  if (!options.force && now - lastSerpApiStatusCheckAt < SERPAPI_STATUS_TTL_MS) return
  if (serpApiStatusInFlight) return serpApiStatusInFlight

  const run = (async () => {
    await Promise.all(
      entries.map(async (entry) => {
        const result = await fetchSerpApiAccount(entry)
        if (!result) return
        entry.checkedAt = Date.now()
        if (result.remaining != null) {
          entry.remaining = Math.max(0, result.remaining)
          entry.exhausted = result.exhausted || entry.remaining <= 0
        }
        if (result.limit != null) entry.limit = result.limit
        if (result.used != null) entry.used = result.used
        if (result.renewalDate != null) entry.renewalDate = result.renewalDate
        if (result.accountStatus != null) entry.accountStatus = result.accountStatus
        if (result.invalid) {
          entry.invalid = true
          entry.exhausted = false
        } else if (result.remaining != null && result.remaining > 0 && !result.exhausted) {
          entry.invalid = false
          entry.exhausted = false
        }
        notifySerpApiKeyState(entry)
      }),
    )
    lastSerpApiStatusCheckAt = Date.now()
  })()

  serpApiStatusInFlight = run
    .catch(() => { /* status polling must never break search */ })
    .finally(() => {
      serpApiStatusInFlight = null
    })
  return serpApiStatusInFlight
}

function selectSerpApiKeyOrder(): SerpApiKeyRuntime[] {
  const entries = getSerpApiPool().filter((entry) => !entry.invalid)
  if (entries.length === 0) return []
  const threshold = lowQuotaThreshold()
  const aboveThreshold = entries
    .filter((entry) => (entry.remaining == null ? entry.checkedAt === 0 : entry.remaining > threshold))
    .sort((a, b) => a.priority - b.priority)
  if (aboveThreshold.length > 0) return aboveThreshold
  return entries
    .filter((entry) => entry.remaining == null || entry.remaining > 0)
    .sort((a, b) => (b.remaining ?? 0) - (a.remaining ?? 0))
}

async function waitAtMost(promise: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null
  try {
    await Promise.race([
      promise.catch(() => {}),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms)
      }),
    ])
  } finally {
    if (timer != null) clearTimeout(timer)
  }
}

/**
 * Run a Ghana Google Maps search with key-pool failover. Shells out to
 * searchGhanaPlaces with the best key and retries the next key on quota/auth/
 * upstream failure so one exhausted key can never take the fallback down.
 */
export async function searchGhanaPlacesWithPool(
  query: string,
  origin: { lat: number; lng: number } | null | undefined,
): Promise<MapsSearchResult> {
  const entries = getSerpApiPool()
  if (query.trim().length < 3) return { ok: true, results: [] }
  if (entries.length === 0) return { ok: false, reason: 'not_configured' }

  // With multiple keys, refresh cached usage first (bounded so a slow account
  // endpoint can never delay a user's search for long).
  if (entries.length > 1) {
    await waitAtMost(refreshSerpApiUsage(), 1800)
  }

  const order = selectSerpApiKeyOrder()
  if (order.length === 0) {
    const allInvalid = entries.every((entry) => entry.invalid)
    return { ok: false, reason: allInvalid ? 'not_configured' : 'quota' }
  }

  let sawQuota = false
  let sawInvalid = false
  let sawUpstream = false
  for (const entry of order) {
    const result = await searchGhanaPlaces(query, origin, entry.key)
    if (result.ok) {
      entry.checkedAt = Date.now()
      if (entry.remaining != null) {
        entry.remaining = Math.max(0, entry.remaining - 1)
        if (entry.used != null) entry.used += 1
        if (entry.remaining <= 0) entry.exhausted = true
        notifySerpApiKeyState(entry)
      }
      return result
    }
    if (result.reason === 'quota') {
      sawQuota = true
      entry.remaining = 0
      entry.exhausted = true
      notifySerpApiKeyState(entry)
    } else if (result.reason === 'not_configured') {
      sawInvalid = true
      entry.invalid = true
      notifySerpApiKeyState(entry)
    } else {
      sawUpstream = true
    }
  }
  return {
    ok: false,
    reason: sawQuota ? 'quota' : sawInvalid && !sawUpstream ? 'not_configured' : 'upstream',
  }
}

/** Sanitized pool status (never exposes key values). */
export async function getSerpApiPoolStatus(options: { refresh?: boolean } = {}) {
  if (options.refresh) await refreshSerpApiUsage({ force: true })
  const entries = getSerpApiPool()
  const active = selectSerpApiKeyOrder()[0] || null
  return {
    activeKey: active ? active.label : null,
    keys: entries.map((entry) => ({
      label: entry.label,
      state: serpApiKeyState(entry),
      remaining: entry.remaining,
      limit: entry.limit,
      used: entry.used,
      renewalDate: entry.renewalDate,
      active: active === entry,
    })),
  }
}

/**
 * Start a periodic usage monitor (dev server / long-lived Node process).
 * Returns a stop function. Timers are unref'd so they never keep Node alive.
 */
export function startSerpApiUsageMonitor(options: { intervalMs?: number } = {}): () => void {
  if (serpApiMonitorTimer) return () => {}
  const interval = Math.max(30_000, options.intervalMs ?? 5 * 60_000)
  const tick = () => {
    void refreshSerpApiUsage({ force: true }).catch(() => {})
  }
  tick()
  const timer = setInterval(tick, interval) as unknown as ReturnType<typeof setInterval> & {
    unref?: () => void
  }
  timer.unref?.()
  serpApiMonitorTimer = timer
  return () => {
    clearInterval(timer)
    if (serpApiMonitorTimer === timer) serpApiMonitorTimer = null
  }
}

/** Clears module-level pool state (tests). */
export function resetSerpApiKeyPool(): void {
  if (serpApiMonitorTimer) {
    clearInterval(serpApiMonitorTimer)
    serpApiMonitorTimer = null
  }
  serpApiEnvOverride = null
  serpApiPoolCache = null
  lastSerpApiStatusCheckAt = 0
  serpApiStatusInFlight = null
}

/* --------------------------------------------------------------------------
 * `/api/maps-search` route
 * ------------------------------------------------------------------------ */

const MAPS_SEARCH_PATH = '/api/maps-search'
const MAX_QUERY_LENGTH = 120

function jsonResponse(
  body: unknown,
  status = 200,
  cacheControl = 'public, max-age=300, s-maxage=3600',
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // SerpApi caches identical searches for one hour (those repeats are
      // free); letting the CDN reuse the response for the same window means
      // repeated searches never even reach the upstream API.
      'Cache-Control': cacheControl,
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

  const result = await searchGhanaPlacesWithPool(q, origin)
  return jsonResponse(result)
}

/** `GET /api/maps-search/status[?refresh=1]` — sanitized SerpApi key-pool health. */
export async function handleMapsSearchStatus(request: Request): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ ok: false, reason: 'method' }, 405, 'no-store')
  }
  const url = new URL(request.url)
  const refresh = url.searchParams.get('refresh') === '1' || url.searchParams.get('refresh') === 'true'
  const status = await getSerpApiPoolStatus({ refresh })
  return jsonResponse(
    { ok: true, ...status, checkedAt: new Date().toISOString() },
    200,
    'no-store',
  )
}

export default async function middleware(request: Request) {
  const url = new URL(request.url)
  const pathname = url.pathname
  const ua = request.headers.get('user-agent') || ''

  // SerpApi-backed Google Maps search proxy — handled before every rewrite so
  // it can never be SPA-rewritten or served the bot prerender.
  if (pathname === SERPAPI_STATUS_PATH) return handleMapsSearchStatus(request)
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
  // Repeated slashes and casing variants of /december-deals are normalized too
  // so a shared combo link never falls through to a 404.
  const collapsedPath = pathname.replace(/\/+/g, '/')
  const barePath = collapsedPath.replace(/\/+$/, '') || '/'
  const canonicalPath = barePath.toLowerCase() === '/december-deals' ? '/december-deals' : barePath
  const isPublicPage = PRERENDER_ROUTES.has(canonicalPath)
    || canonicalPath === '/tours'
    || /^\/tour\/[^/]+(?:\/[^/]+)?$/.test(canonicalPath)
  if (isReadMethod(request.method) && pathname !== canonicalPath && isPublicPage) {
    url.pathname = canonicalPath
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
    if (PRERENDER_ROUTES.has(pathname)) {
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
    // ships expeditiongotours.com canonicals. The rewrite targets a shared API
    // host, so the public host must travel in the query string.
    const publicHost = request.headers.get('x-forwarded-host') || url.host
    const prerenderUrl = new URL('https://apiv1.travioafrica.com/api/prerender')
    prerenderUrl.searchParams.set('url', target)
    if (publicHost) prerenderUrl.searchParams.set('host', publicHost)
    return new Response(null, {
      status: 200,
      headers: {
        'x-middleware-rewrite': prerenderUrl.toString(),
        'X-Prerender-Bot': 'true',
      },
    })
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
