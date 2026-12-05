#!/usr/bin/env node
/**
 * Match the reference Stays catalogue (and optionally the live Stays API
 * catalogue) to real Booking.com properties through SerpApi.
 *
 * This is a one-time / on-demand audit, not a build step. It groups candidates
 * by city, paginates Booking.com results, and accepts only strict name matches:
 *
 *   exact normalised name              -> matched
 *   full-name containment + generic    -> matched
 *   same city, meaningful name diff    -> review (never auto-accepted)
 *   no safe result                     -> unmatched
 *
 * Output:
 *   src/data/stayBookingMatches.json
 *   docs/stays-booking-match-report.md
 *
 * Usage:
 *   node scripts/match-stays-booking.mjs
 *   node scripts/match-stays-booking.mjs --dry-run
 *   node scripts/match-stays-booking.mjs --city=Accra
 *   node scripts/match-stays-booking.mjs --include-api
 *   node scripts/match-stays-booking.mjs --refresh
 *
 * SerpApi pages are cached under .cache/stay-booking-match/ (gitignored), so
 * re-running the matcher while refining rules does not spend more credits.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const SERPAPI_ENDPOINT = 'https://serpapi.com/search.json'
const CANDIDATES_PATH = 'scripts/stay-match-candidates.json'
const DEFAULT_OUT = 'src/data/stayBookingMatches.json'
const DEFAULT_REPORT = 'docs/stays-booking-match-report.md'
const CACHE_DIR = '.cache/stay-booking-match'
const MAX_PAGES = 10

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const value = (name) => {
  const hit = args.find((arg) => arg.startsWith(`${name}=`))
  return hit ? hit.slice(name.length + 1) : ''
}

const DRY_RUN = flag('--dry-run')
const INCLUDE_API = flag('--include-api')
const REFRESH = flag('--refresh')
const ONLY_CITY = value('--city').trim()
const OUT_PATH = value('--out') || DEFAULT_OUT
const REPORT_PATH = value('--report') || DEFAULT_REPORT
const MAX_PAGES_ARG = Math.max(1, Math.min(20, Number(value('--max-pages') || MAX_PAGES) || MAX_PAGES))
const CHECK_IN = value('--check-in') || addDays(new Date(), 7)
const CHECK_OUT = value('--check-out') || addDays(new Date(), 8)
const API_KEY = String(process.env.VITE_SERP_API_KEY || process.env.SERPAPI_API_KEY || '').trim()

const GENERIC_TOKENS = new Set([
  'hotel', 'hotels', 'resort', 'resorts', 'spa', 'apartment', 'apartments',
  'suite', 'suites', 'residence', 'residences', 'lodge', 'lodges', 'guest',
  'guesthouse', 'house', 'villa', 'villas', 'ghana', 'accra', 'kumasi',
  'elmina', 'cape', 'coast', 'tamale', 'ho', 'sunyani', 'koforidua',
  'bolgatanga', 'ada', 'mole', 'beyin', 'aburi', 'the', 'and', 'by', 'at',
  'luxury', 'boutique', 'serviced', 'international', 'city', 'centre', 'center',
  'airport', 'residential', 'east', 'legon', 'osu', 'labone', 'cantonments',
  'north', 'ridge', 'la', 'danyame', 'accra', 'greater', 'region',
])

const CATEGORY_HINTS = {
  hotels: ['hotel', 'resort'],
  apartments: ['apartment', 'condo', 'residence', 'serviced apartment', 'suite'],
  'beach-resorts': ['resort', 'hotel', 'beach'],
  'guest-houses': ['guest house', 'guesthouse', 'bed and breakfast', 'hotel'],
  'boutique-stays': ['boutique', 'hotel', 'lodge', 'residence'],
  villas: ['villa', 'apartment', 'residence', 'house'],
}

function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next.toISOString().slice(0, 10)
}

function normalise(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokens(value) {
  return normalise(value).split(' ').filter((token) => token.length > 1)
}

function tokenSet(value) {
  return new Set(tokens(value))
}

function cityQuery(city) {
  const name = city.trim()
  if (!name) return 'Ghana'
  // "Mole National Park, Ghana" returns no results; plain "Mole" resolves to
  // the park and returns Zaina Lodge. Other towns need the country context.
  if (/^mole$/i.test(name)) return 'Mole'
  // Maaha's Booking.com location is Ellembelle, but Booking.com has no
  // destination page for that spelling; it is indexed around Beyin.
  if (/^ellembelle$/i.test(name)) return 'Beyin'
  return `${name}, Ghana`
}

function safeFile(value) {
  return normalise(value).replace(/\s+/g, '-') || 'unknown'
}

function phraseIncludes(haystack, needle) {
  const phrase = normalise(needle)
  if (!phrase) return false
  return ` ${normalise(haystack)} `.includes(` ${phrase} `)
}

function cityMatches(candidate) {
  const haystack = `${candidate.location || ''} ${candidate.address || ''} ${candidate.name || ''}`
  const city = candidate.localCity || ''
  const area = candidate.localArea || ''
  if (!normalise(city)) return true
  if (phraseIncludes(haystack, city)) return true
  if (normalise(area) && phraseIncludes(haystack, area)) return true
  // Small town names are often only in the location string; permit individual
  // meaningful tokens from the area when the full area phrase is not there.
  const areaTokens = tokens(area).filter(
    (token) => token.length > 2 && !GENERIC_TOKENS.has(token),
  )
  return areaTokens.some((token) => phraseIncludes(haystack, token))
}

function extraTokens(localName, candidateName) {
  const local = tokenSet(localName)
  const candidate = tokenSet(candidateName)
  return [...candidate].filter((token) => !local.has(token))
}

function matchScore(local, candidate) {
  const localName = normalise(local.name)
  const candidateName = normalise(candidate.name)
  if (!localName || !candidateName) return { score: 0, confidence: 'none', reason: 'missing name' }
  if (localName === candidateName) {
    return { score: 100, confidence: 'exact', reason: '' }
  }

  const localHasCandidate = localName.includes(candidateName)
  const candidateHasLocal = candidateName.includes(localName)

  // The candidate extends the full local name with generic wording, e.g.
  // "Kwarleyz Residence" -> "Kwarleyz Residence Hotel & Apartments".
  if (candidateHasLocal && !localHasCandidate) {
    const extras = extraTokens(local.name, candidate.name)
    const nonGeneric = extras.filter((token) => !GENERIC_TOKENS.has(token))
    if (nonGeneric.length === 0) {
      return { score: 90, confidence: 'contains', reason: '' }
    }
    return {
      score: 60,
      confidence: 'review',
      reason: `name differs by meaningful words: ${nonGeneric.join(', ')}`,
    }
  }

  // The local name extends a shorter candidate. Only accept this when the
  // candidate itself carries distinctive words; otherwise "East Legon
  // Serviced Apartments" would match a location-only listing called
  // "East legon".
  if (localHasCandidate) {
    const candidateTokens = tokenSet(candidate.name)
    const distinctive = [...candidateTokens].filter((token) => !GENERIC_TOKENS.has(token))
    const localExtras = extraTokens(candidate.name, local.name)
    const nonGenericLocalExtras = localExtras.filter((token) => !GENERIC_TOKENS.has(token))
    if (distinctive.length >= 2 && nonGenericLocalExtras.length === 0) {
      return { score: 85, confidence: 'contains', reason: '' }
    }
    return {
      score: 50,
      confidence: 'review',
      reason: distinctive.length < 2
        ? 'shorter Booking.com name is too generic to verify'
        : `name differs by meaningful words: ${nonGenericLocalExtras.join(', ')}`,
    }
  }

  const localTokens = tokenSet(local.name)
  const candidateTokens = tokenSet(candidate.name)
  if (localTokens.size === 0) return { score: 0, confidence: 'none', reason: 'no tokens' }
  let overlap = 0
  for (const token of localTokens) {
    if (candidateTokens.has(token)) overlap += 1
  }
  const ratio = overlap / localTokens.size
  if (ratio >= 0.9) {
    return { score: 55, confidence: 'review', reason: `very similar name (${Math.round(ratio * 100)}%)` }
  }
  return { score: Math.round(ratio * 40), confidence: 'none', reason: '' }
}

function propertyCategory(candidate) {
  const type = normalise(candidate.type || '')
  const name = normalise(candidate.name || '')
  const typeOrName = type || name
  if (/guest house|guesthouse|bed and breakfast|homestay/.test(typeOrName)) return 'guest-houses'
  if (/villa|vacation home|holiday home|country house|chalet/.test(typeOrName)) return 'villas'
  if (/apartment|condo|serviced|residence/.test(typeOrName)) return 'apartments'
  if (/resort|beach/.test(typeOrName)) return 'beach-resorts'
  if (/boutique|lodge/.test(typeOrName)) return 'boutique-stays'
  return 'hotels'
}

function categoryRank(local, candidate) {
  const categories = Array.isArray(local.categories) ? local.categories : []
  const candidateCategory = propertyCategory(candidate)
  if (categories.includes(candidateCategory)) return 100
  const type = normalise(`${candidate.type || ''} ${candidate.name || ''}`)
  for (const category of categories) {
    const hints = CATEGORY_HINTS[category] || []
    if (hints.some((hint) => type.includes(hint))) return 70
  }
  // A city often has no Booking.com property in the exact category. Keep
  // nearby categories eligible so the report can still propose a real option.
  if (categories.includes('hotels')) {
    if (candidateCategory === 'guest-houses') return 48
    if (candidateCategory === 'boutique-stays') return 45
    if (candidateCategory === 'apartments') return 32
  }
  if (categories.includes('apartments') && candidateCategory === 'hotels') return 50
  if (categories.includes('villas') && candidateCategory === 'apartments') return 55
  if (categories.includes('boutique-stays') && candidateCategory === 'apartments') return 40
  return 0
}

function areaScore(local, candidate) {
  const area = local.area || ''
  if (!normalise(area)) return 0
  return phraseIncludes(`${candidate.location || ''} ${candidate.address || ''}`, area) ? 30 : 0
}

function bestCandidate(local, properties) {
  let best = null
  let cityMismatch = null
  for (const candidate of properties) {
    const score = matchScore(local, candidate)
    if (!score.confidence || score.confidence === 'none') continue
    if (!cityMatches({ ...candidate, localCity: local.city, localArea: local.area })) {
      if (
        !cityMismatch
        && (score.confidence === 'exact' || score.confidence === 'contains')
      ) {
        cityMismatch = {
          candidate,
          score: { ...score, confidence: 'review', reason: 'name matched but city/area did not' },
        }
      }
      continue
    }
    const ranked = {
      candidate,
      score: {
        ...score,
        score: score.score + categoryRank(local, candidate) / 100,
      },
    }
    if (!best || ranked.score.score > best.score.score) best = ranked
  }
  return best || cityMismatch
}

function propertySlug(link) {
  if (!link) return null
  try {
    const url = new URL(link)
    const match = /\/hotel\/[^/]+\/([^/.]+)\.html/.exec(url.pathname)
    return match ? match[1] : null
  } catch {
    return null
  }
}

function propertyUrl(link) {
  if (!link) return null
  try {
    const url = new URL(link)
    url.search = ''
    url.hash = ''
    return url.toString()
  } catch {
    return link
  }
}

function compactProperty(candidate) {
  return {
    propertyId: Number(candidate.property_id) || null,
    bookingName: candidate.name || null,
    bookingSlug: propertySlug(candidate.link),
    bookingUrl: propertyUrl(candidate.link),
    thumbnail: candidate.thumbnail || null,
    address: candidate.address || null,
    location: candidate.location || null,
    type: candidate.type || null,
    rating: typeof candidate.rating === 'number' ? candidate.rating : null,
    reviewCount: typeof candidate.reviews === 'number' ? candidate.reviews : null,
    samplePriceUsd: typeof candidate.extracted_price_per_night === 'number'
      ? candidate.extracted_price_per_night
      : (typeof candidate.extracted_price === 'number' ? candidate.extracted_price : null),
    samplePriceCurrency: candidate.currency || null,
  }
}

async function readCandidateFile() {
  const raw = await readFile(path.resolve(process.cwd(), CANDIDATES_PATH), 'utf8')
  const rows = JSON.parse(raw)
  if (!Array.isArray(rows)) throw new Error(`${CANDIDATES_PATH} must contain an array`)
  return rows
    .filter((row) => row && row.id && row.name)
    .map((row) => ({ ...row, source: 'reference' }))
}

async function readLiveCandidates() {
  if (!INCLUDE_API) return []
  const configured = String(process.env.VITE_STAYS_API_URL || process.env.VITE_API_URL || '').trim()
  const base = configured
    ? (/^https?:\/\/[^/]+$/.test(configured) ? `${configured}/api` : configured)
    : 'https://api.travioghana.com/api'
  const url = `${base.replace(/\/+$/, '')}/travioghana/stays`
  try {
    const response = await fetch(url, { headers: { accept: 'application/json' } })
    if (!response.ok) {
      console.warn(`[match] live Stays API skipped (${response.status} ${url})`)
      return []
    }
    const body = await response.json().catch(() => null)
    const stays = body?.data?.stays || body?.stays || []
    if (!Array.isArray(stays)) return []
    return stays
      .filter((stay) => stay && (stay.id || stay.slug) && stay.name)
      .map((stay) => ({
        id: stay.id || stay.slug,
        slug: stay.slug || stay.id,
        name: stay.name,
        city: stay.city || '',
        area: stay.area || '',
        region: stay.region || '',
        type: stay.type || 'Stay',
        categories: Array.isArray(stay.categories) ? stay.categories : [],
        source: 'live-api',
      }))
  } catch (error) {
    console.warn(`[match] live Stays API skipped (${error instanceof Error ? error.message : 'request failed'})`)
    return []
  }
}

async function fetchJson(url, cachePath) {
  if (!REFRESH && existsSync(cachePath)) {
    const cached = await readFile(cachePath, 'utf8').catch(() => null)
    if (cached) return JSON.parse(cached)
  }
  const response = await fetch(url, { headers: { accept: 'application/json' } })
  if (!response.ok) {
    throw new Error(`SerpApi HTTP ${response.status}`)
  }
  const body = await response.json().catch(() => null)
  if (!body) throw new Error('SerpApi returned invalid JSON')
  if (body.error) throw new Error(`SerpApi: ${body.error}`)
  if (body.search_metadata?.status === 'Error') throw new Error('SerpApi returned an error status')
  await mkdir(path.dirname(cachePath), { recursive: true })
  await writeFile(cachePath, `${JSON.stringify(body, null, 2)}\n`, 'utf8')
  return body
}

async function fetchCityProperties(city) {
  const properties = []
  let url = `${SERPAPI_ENDPOINT}?${new URLSearchParams({
    engine: 'booking',
    q: cityQuery(city),
    check_in_date: CHECK_IN,
    check_out_date: CHECK_OUT,
    adults: '2',
    rooms: '1',
    currency: 'USD',
    hl: 'en-us',
    limit: '100',
    offset: '0',
    api_key: API_KEY,
  }).toString()}`

  for (let page = 1; page <= MAX_PAGES_ARG; page += 1) {
    const cachePath = path.join(
      CACHE_DIR,
      `${safeFile(city)}-${CHECK_IN}-${CHECK_OUT}-p${page}.json`,
    )
    const body = await fetchJson(url, cachePath)
    const rows = Array.isArray(body.properties) ? body.properties : []
    properties.push(...rows)
    const total = Number(body.search_information?.total_results || 0)
    const next = body.serpapi_pagination?.next
    if (!next || properties.length >= total || rows.length === 0) break
    const nextUrl = new URL(next)
    nextUrl.searchParams.set('api_key', API_KEY)
    const offset = Number(nextUrl.searchParams.get('offset') || 0)
    if (offset > 1000) break
    url = nextUrl.toString()
    await new Promise((resolve) => setTimeout(resolve, 180))
  }
  return properties
}

async function fetchNameProperties(local) {
  const cachePath = path.join(
    CACHE_DIR,
    `${safeFile(local.id)}-name-${CHECK_IN}-${CHECK_OUT}.json`,
  )
  const url = `${SERPAPI_ENDPOINT}?${new URLSearchParams({
    engine: 'booking',
    q: local.name,
    check_in_date: CHECK_IN,
    check_out_date: CHECK_OUT,
    adults: '2',
    rooms: '1',
    currency: 'USD',
    hl: 'en-us',
    limit: '25',
    offset: '0',
    api_key: API_KEY,
  }).toString()}`
  const body = await fetchJson(url, cachePath)
  return Array.isArray(body.properties) ? body.properties : []
}

function manifestEntry(local, status, confidence, candidate, reason = '') {
  const base = {
    localId: local.id,
    localName: local.name,
    city: local.city || '',
    area: local.area || '',
    source: local.source || 'reference',
    status,
    confidence,
  }
  if (reason) base.reviewReason = reason
  if (!candidate) return base
  return { ...base, ...compactProperty(candidate) }
}

function replacementOptions(local, properties, usedIds) {
  const unique = new Map()
  for (const candidate of properties) {
    const id = Number(candidate.property_id)
    if (!id || usedIds.has(id) || unique.has(id)) continue
    unique.set(id, candidate)
  }
  const cityFiltered = [...unique.values()].filter((candidate) =>
    cityMatches({ ...candidate, localCity: local.city, localArea: local.area }))
  const scored = cityFiltered
    .filter((candidate) => candidate.property_id && !usedIds.has(Number(candidate.property_id)))
    .map((candidate) => {
      const category = categoryRank(local, candidate)
      const rating = typeof candidate.rating === 'number' ? candidate.rating : 0
      const price = typeof candidate.extracted_price_per_night === 'number' ? candidate.extracted_price_per_night : null
      const ratingScore = rating > 0 ? Math.round(rating * 4) : 0
      const score = category
        + areaScore(local, candidate)
        + ratingScore
        + (rating >= 8 ? 10 : 0)
        + (candidate.preferred_partner ? 8 : 0)
        + (price != null ? 5 : 0)
        + (candidate.thumbnail ? 2 : 0)
      return { candidate, score, category }
    })
    .filter((entry) => entry.category > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)

  return scored.map(({ candidate, category }) => ({
    ...compactProperty(candidate),
    suggestedCategory: category,
  }))
}

function table(headers, rows) {
  if (rows.length === 0) return '_None._\n'
  const head = `| ${headers.join(' | ')} |\n| ${headers.map(() => '---').join(' | ')} |\n`
  const body = rows.map((row) => `| ${row.map((cell) => String(cell ?? '').replace(/\|/g, '\\|')).join(' | ')} |`).join('\n')
  return `${head}${body}\n`
}

function buildReport(entries, replacements, cityErrors) {
  const matched = entries.filter((entry) => entry.status === 'matched')
  const review = entries.filter((entry) => entry.status === 'review')
  const unmatched = entries.filter((entry) => entry.status === 'unmatched')
  const lines = [
    '# Stays ↔ Booking.com match report',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Sample stay: ${CHECK_IN} → ${CHECK_OUT} · 2 adults · 1 room · USD`,
    '',
    '## Summary',
    '',
    `- Matched: **${matched.length}**`,
    `- Review: **${review.length}**`,
    `- Unmatched: **${unmatched.length}**`,
    '',
    'Only exact / safe full-name containment matches are accepted automatically. Review rows need a human decision.',
    '',
  ]

  if (cityErrors.length > 0) {
    lines.push('## City search errors', '')
    lines.push(table(['City', 'Error'], cityErrors.map((row) => [row.city, row.error])))
  }

  lines.push('## Matched', '')
  lines.push(table(
    ['Local card', 'Source', 'Booking.com property', 'ID', 'City', 'Confidence', 'URL'],
    matched.map((entry) => [
      entry.localName,
      entry.source,
      entry.bookingName,
      entry.propertyId,
      entry.city,
      entry.confidence,
      entry.bookingUrl,
    ]),
  ))

  lines.push('## Review', '')
  lines.push(table(
    ['Local card', 'Source', 'Closest Booking.com property', 'ID', 'Reason', 'Proposed replacements'],
    review.map((entry) => {
      const options = replacements[entry.localId] || []
      return [
        entry.localName,
        entry.source,
        entry.bookingName || '',
        entry.propertyId || '',
        entry.reviewReason || '',
        options.length
          ? options.map((option) => `${option.bookingName} (ID ${option.propertyId})`).join('<br>')
          : 'Manual review',
      ]
    }),
  ))

  lines.push('## Unmatched', '')
  lines.push(table(
    ['Local card', 'Source', 'City', 'Suggested category', 'Proposed replacements'],
    unmatched.map((entry) => {
      const options = replacements[entry.localId] || []
      return [
        entry.localName,
        entry.source,
        entry.city,
        (entry.categories || []).join(', '),
        options.length
          ? options.map((option) => `${option.bookingName} (ID ${option.propertyId})`).join('<br>')
          : (entry.source === 'live-api' ? 'Leave visible without Booking.com link' : 'Needs manual selection'),
      ]
    }),
  ))

  lines.push('## Notes', '')
  lines.push('- Live Stays API unmatched cards are left visible without a Booking.com link; they are supplier-owned.')
  lines.push('- Review rows are never written to the app as matched.')
  lines.push('- Re-run with `--refresh` to bypass the local SerpApi page cache.')
  lines.push('')
  return lines.join('\n')
}

async function main() {
  if (!API_KEY) {
    console.error('Missing SerpApi key. Set VITE_SERP_API_KEY or SERPAPI_API_KEY.')
    process.exitCode = 1
    return
  }

  const reference = await readCandidateFile()
  const live = await readLiveCandidates()
  const all = [...reference, ...live]
  if (all.length === 0) {
    console.error('No stay candidates found.')
    process.exitCode = 1
    return
  }

  const byCity = new Map()
  for (const local of all) {
    const city = (local.city || '').trim() || 'Unknown'
    if (ONLY_CITY && normalise(city) !== normalise(ONLY_CITY)) continue
    if (!byCity.has(city)) byCity.set(city, [])
    byCity.get(city).push(local)
  }

  if (byCity.size === 0) {
    console.error(`No candidates matched --city=${ONLY_CITY}`)
    process.exitCode = 1
    return
  }

  const entries = []
  const cityProperties = new Map()
  const cityErrors = []

  for (const [city, locals] of [...byCity.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    process.stdout.write(`[match] ${city}: ${locals.length} card(s) … `)
    try {
      const properties = await fetchCityProperties(city)
      cityProperties.set(city, properties)
      process.stdout.write(`${properties.length} Booking.com propert${properties.length === 1 ? 'y' : 'ies'}\n`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'request failed'
      cityErrors.push({ city, error: message })
      process.stdout.write(`ERROR ${message}\n`)
    }
  }

  const usedIds = new Set()
  const replacements = {}

  for (const local of all) {
    if (ONLY_CITY && normalise(local.city) !== normalise(ONLY_CITY)) continue
    const cityKey = (local.city || '').trim() || 'Unknown'
    let properties = cityProperties.get(cityKey) || []
    let best = properties.length > 0 && !local.existingBookingPropertyId
      ? bestCandidate(local, properties)
      : null
    let nameError = ''

    if (local.existingBookingPropertyId) {
      let existing = properties.find((property) => Number(property.property_id) === local.existingBookingPropertyId)
      if (!existing) {
        try {
          const nameProperties = await fetchNameProperties(local)
          properties = [...properties, ...nameProperties]
          existing = nameProperties.find(
            (property) => Number(property.property_id) === local.existingBookingPropertyId,
          )
        } catch {
          /* keep the id-only fallback below */
        }
      }
      if (existing) {
        entries.push(manifestEntry(local, 'matched', 'existing-id', existing))
        usedIds.add(Number(existing.property_id))
        continue
      }
      const fallbackUrl = `https://www.booking.com/hotel/gh/${local.slug}.html`
      entries.push({
        ...manifestEntry(local, 'matched', 'existing-id', null, 'Existing property id was not found in the price lookup'),
        propertyId: local.existingBookingPropertyId,
        bookingName: local.name,
        bookingUrl: fallbackUrl,
      })
      usedIds.add(Number(local.existingBookingPropertyId))
      continue
    }

    // The city page does not cover every property (small towns, newly listed
    // hotels, or names Booking.com files under a different district). A strict
    // name query is the second pass; the same city check still applies.
    if (!best || best.score.confidence === 'review') {
      try {
        const nameProperties = await fetchNameProperties(local)
        properties = [...properties, ...nameProperties]
        const nameBest = nameProperties.length > 0 ? bestCandidate(local, nameProperties) : null
        if (nameBest && (!best || nameBest.score.score > best.score.score)) best = nameBest
      } catch (error) {
        nameError = error instanceof Error ? error.message : 'name lookup failed'
      }
    }

    if (!best) {
      entries.push(manifestEntry(
        local,
        'unmatched',
        'none',
        null,
        nameError || `No safe name match for ${local.city || 'unknown city'}`,
      ))
      if (local.source !== 'live-api') {
        replacements[local.id] = replacementOptions(local, properties, usedIds)
      }
      continue
    }

    const { candidate, score } = best
    const propertyId = Number(candidate.property_id) || null
    if (score.confidence === 'exact' || score.confidence === 'contains') {
      if (propertyId && usedIds.has(propertyId)) {
        entries.push(manifestEntry(local, 'review', 'review', candidate, 'Duplicate Booking.com property already used by another card'))
      } else {
        entries.push(manifestEntry(local, 'matched', score.confidence, candidate))
        if (propertyId) usedIds.add(propertyId)
      }
    } else {
      entries.push(manifestEntry(local, 'review', 'review', candidate, score.reason || nameError))
      if (local.source !== 'live-api') {
        replacements[local.id] = replacementOptions(local, properties, usedIds)
      }
    }
  }

  // Remove candidates that ended up matched elsewhere during this run. This
  // matters for cards processed before their exact match later in the list.
  for (const [localId, options] of Object.entries(replacements)) {
    replacements[localId] = options.filter((option) => !usedIds.has(Number(option.propertyId)))
  }

  entries.sort((a, b) => a.city.localeCompare(b.city) || a.localName.localeCompare(b.localName))

  const manifest = {
    generatedAt: new Date().toISOString(),
    source: 'SerpApi Booking.com engine',
    checkIn: CHECK_IN,
    checkOut: CHECK_OUT,
    matches: entries,
  }
  const report = buildReport(entries, replacements, cityErrors)
  const matchedCount = entries.filter((entry) => entry.status === 'matched').length
  const reviewCount = entries.filter((entry) => entry.status === 'review').length
  const unmatchedCount = entries.filter((entry) => entry.status === 'unmatched').length

  console.log('')
  console.log(`[match] matched=${matchedCount} review=${reviewCount} unmatched=${unmatchedCount}`)
  for (const entry of entries) {
    if (entry.status === 'matched') continue
    console.log(`[${entry.status}] ${entry.localName} (${entry.city})${entry.reviewReason ? ` — ${entry.reviewReason}` : ''}`)
    if (entry.status === 'unmatched') {
      const options = replacements[entry.localId] || []
      for (const option of options) {
        console.log(`    → ${option.bookingName} (ID ${option.propertyId})`)
      }
    }
  }

  if (DRY_RUN) {
    console.log('[match] dry run — no files written')
    return
  }

  await mkdir(path.dirname(path.resolve(process.cwd(), OUT_PATH)), { recursive: true })
  await mkdir(path.dirname(path.resolve(process.cwd(), REPORT_PATH)), { recursive: true })
  await writeFile(path.resolve(process.cwd(), OUT_PATH), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  await writeFile(path.resolve(process.cwd(), REPORT_PATH), report, 'utf8')
  console.log(`[match] wrote ${OUT_PATH}`)
  console.log(`[match] wrote ${REPORT_PATH}`)
}

main().catch((error) => {
  console.error(`[match] failed: ${error instanceof Error ? error.message : 'unknown error'}`)
  process.exitCode = 1
})
