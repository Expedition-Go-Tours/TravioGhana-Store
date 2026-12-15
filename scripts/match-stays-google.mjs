#!/usr/bin/env node
/**
 * match-stays-google.mjs — Resolve the reference Stays catalogue to Google
 * Hotels property tokens for the Google reviews strip.
 *
 *   node --env-file=.env scripts/match-stays-google.mjs
 *
 * Reads the already-verified Booking.com match manifest for local names and
 * cities, searches Google Hotels once per city, and writes
 * `src/data/stayGoogleMatches.json`. A missing token simply hides the Google
 * review strip for that property; it never blocks the page.
 *
 * Google Hotels requires a stay date, so the script uses a date one week out.
 * City responses are cached under `.cache/stay-google-match/`; use --refresh
 * to bypass the cache.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const SERPAPI_ENDPOINT = 'https://serpapi.com/search.json'
const INPUT_PATH = 'src/data/stayBookingMatches.json'
const OUT_PATH = 'src/data/stayGoogleMatches.json'
const CACHE_DIR = '.cache/stay-google-match'
const REFRESH = process.argv.includes('--refresh')
const API_KEY = String(process.env.VITE_SERP_API_KEY || process.env.SERPAPI_API_KEY || '').trim()

const BLOCKED_LOCAL_IDS = new Set([
  // Google returns a different "Africa" property for this Accra building.
  'accra-luxury-apartments-gallery',
])

const GENERIC_TOKENS = new Set([
  'hotel', 'hotels', 'resort', 'resorts', 'spa', 'apartment', 'apartments',
  'suite', 'suites', 'residence', 'residences', 'lodge', 'lodges', 'guest',
  'guesthouse', 'house', 'homes', 'villa', 'villas', 'ghana', 'accra', 'kumasi',
  'elmina', 'cape', 'coast', 'tamale', 'ho', 'sunyani', 'koforidua',
  'bolgatanga', 'ada', 'mole', 'beyin', 'aburi', 'the', 'and', 'by', 'at',
  'luxury', 'boutique', 'serviced', 'international', 'city', 'centre', 'center',
  'airport', 'residential', 'east', 'legon', 'osu', 'labone', 'cantonments',
  'north', 'ridge', 'la', 'danyame', 'greater', 'region',
])

if (!API_KEY) {
  console.error('Missing VITE_SERP_API_KEY / SERPAPI_API_KEY.')
  process.exit(1)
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

function meaningfulTokens(value) {
  return normalise(value)
    .split(' ')
    .filter((token) => token.length >= 3 && !GENERIC_TOKENS.has(token))
}

function nameScore(localName, googleName) {
  const local = normalise(localName)
  const google = normalise(googleName)
  if (!local || !google) return 0
  if (local === google) return 1000
  if (google.includes(local)) return 700 + local.length

  const localTokens = meaningfulTokens(localName)
  if (localTokens.length === 0) return 0
  if (localTokens.length === 1) {
    const token = localTokens[0]
    if (token.length >= 5 && google.includes(token)) return 550
    return 0
  }
  const googleTokens = new Set(meaningfulTokens(googleName))
  const overlap = localTokens.filter((token) => googleTokens.has(token)).length
  if (overlap >= 2 && overlap / localTokens.length >= 0.7) {
    return 500 + overlap
  }
  return 0
}

function safeFileName(value) {
  return normalise(value).replace(/\s+/g, '-') || 'city'
}

async function fetchGoogleProperties(query, cacheKey) {
  await mkdir(CACHE_DIR, { recursive: true })
  const cachePath = path.join(CACHE_DIR, `${safeFileName(cacheKey)}.json`)
  if (!REFRESH) {
    try {
      return JSON.parse(await readFile(cachePath, 'utf8'))
    } catch {
      /* no cache */
    }
  }

  const checkIn = addDays(new Date(), 7)
  const checkOut = addDays(new Date(), 9)
  const search = new URLSearchParams({
    engine: 'google_hotels',
    q: query,
    check_in_date: checkIn,
    check_out_date: checkOut,
    adults: '2',
    hl: 'en',
    gl: 'gh',
    currency: 'USD',
    api_key: API_KEY,
  })
  const response = await fetch(`${SERPAPI_ENDPOINT}?${search.toString()}`)
  if (!response.ok) {
    throw new Error(`Google Hotels search failed for ${query}: ${response.status}`)
  }
  const body = await response.json()
  if (body?.search_metadata?.status === 'Error') {
    throw new Error(`Google Hotels search failed for ${query}: ${body.error || 'unknown error'}`)
  }
  const properties = Array.isArray(body.properties) ? body.properties : []
  await writeFile(cachePath, JSON.stringify(properties, null, 2))
  console.log(`  ${query}: ${properties.length} Google Hotels properties`)
  return properties
}

const manifest = JSON.parse(await readFile(INPUT_PATH, 'utf8'))
const stays = (manifest.matches || []).filter(
  (entry) => entry.status === 'matched'
    && entry.localName
    && entry.city
    && !BLOCKED_LOCAL_IDS.has(entry.localId),
)
const cities = [...new Set(stays.map((entry) => entry.city.trim()).filter(Boolean))]

console.log(`Matching ${stays.length} reference stays across ${cities.length} cities…`)
const propertiesByCity = new Map()
const propertyPoolByCity = new Map()
function remember(city, properties) {
  const pool = propertyPoolByCity.get(city) || new Map()
  for (const property of properties) {
    if (property?.property_token) pool.set(property.property_token, property)
  }
  propertyPoolByCity.set(city, pool)
}
for (const city of cities) {
  const properties = await fetchGoogleProperties(city, city)
  propertiesByCity.set(city, properties)
  remember(city, properties)
  await new Promise((resolve) => setTimeout(resolve, 200))
}

function bestMatch(stay, properties) {
  let best = null
  for (const property of properties) {
    const score = nameScore(stay.localName, property.name)
    if (!best || score > best.score) best = { property, score }
  }
  return best && best.score >= 500 && best.property.property_token ? best : null
}

function toMatch(stay, best) {
  return {
    localId: stay.localId,
    localName: stay.localName,
    city: stay.city,
    googleName: best.property.name,
    propertyToken: best.property.property_token,
    rating: best.property.overall_rating ?? null,
    reviews: best.property.reviews ?? null,
    matchScore: best.score,
  }
}

const matches = []
const unmatched = []
for (const stay of stays) {
  const properties = propertiesByCity.get(stay.city.trim()) || []
  const best = bestMatch(stay, properties)
  if (best) {
    matches.push(toMatch(stay, best))
    console.log(`  ${stay.localName} → ${best.property.name}`)
  } else {
    unmatched.push(stay)
  }
}

// City result pages cap at 20 properties; a targeted "city hotels <name>"
// query surfaces the long-tail reference stays without paginating everything.
for (const stay of unmatched) {
  const query = `${stay.city} hotels ${stay.localName}`
  const properties = await fetchGoogleProperties(
    query,
    `${stay.city}-${stay.localName}`,
  )
  remember(stay.city.trim(), properties)
  const best = bestMatch(stay, [...properties, ...(propertyPoolByCity.get(stay.city.trim())?.values() || [])])
  if (best) {
    matches.push(toMatch(stay, best))
    console.log(`  ${stay.localName} → ${best.property.name} (targeted)`)
  } else {
    console.warn(`  unmatched: ${stay.localName} (${stay.city})`)
  }
  await new Promise((resolve) => setTimeout(resolve, 200))
}

// Cross-query pool: a targeted search for one stay can surface another
// unmatched stay under a slightly different Google name.
const matchedIds = new Set(matches.map((match) => match.localId))
for (const stay of stays) {
  if (matchedIds.has(stay.localId)) continue
  const pool = [...(propertyPoolByCity.get(stay.city.trim())?.values() || [])]
  const best = bestMatch(stay, pool)
  if (best) {
    matches.push(toMatch(stay, best))
    matchedIds.add(stay.localId)
    console.log(`  ${stay.localName} → ${best.property.name} (pooled)`)
  }
}

const output = {
  generatedAt: new Date().toISOString(),
  source: 'google_hotels',
  matches,
}
await writeFile(OUT_PATH, `${JSON.stringify(output, null, 2)}\n`)
console.log(`Wrote ${matches.length}/${stays.length} Google matches to ${OUT_PATH}`)
