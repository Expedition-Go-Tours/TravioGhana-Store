#!/usr/bin/env node
/**
 * sync-stay-galleries.mjs — Scrape the real Booking.com photo gallery for every
 * matched reference stay.
 *
 *   node scripts/sync-stay-galleries.mjs
 *   node scripts/sync-stay-galleries.mjs --refresh
 *   node scripts/sync-stay-galleries.mjs --city=Accra
 *   node scripts/sync-stay-galleries.mjs --id=kempinski-accra
 *   node scripts/sync-stay-galleries.mjs --limit=2
 *
 * `src/data/stayBookingMatches.json` already has a verified Booking.com URL for
 * all 29 reference stays. The city search links below are used only when a
 * match has no direct URL (or as a future discovery fallback).
 *
 * The page exposes the total count as "+181 photos" and injects the gallery
 * photo IDs/URLs after the gallery is opened. We keep the first `totalCount`
 * unique photos in page order; the extra refs after that are room/recommended
 * images that are not part of the property gallery.
 *
 * Raw HTML and extracted results are cached under
 * `.cache/stay-booking-galleries/` (gitignored), so a rerun does not hit
 * Booking.com again unless --refresh is passed.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import puppeteer from 'puppeteer'

const INPUT_PATH = 'src/data/stayBookingMatches.json'
const OUT_PATH = 'src/data/stayGalleryImages.json'
const CACHE_DIR = '.cache/stay-booking-galleries'
const CITY_SEARCH_URLS = {
  Accra:
    'https://www.booking.com/searchresults.html?label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&checkin=2026-12-12&checkout=2026-12-13&dest_id=-2067935&dest_type=city&group_adults=null&req_adults=null&no_rooms=null&group_children=null&req_children=null',
  Kumasi:
    'https://www.booking.com/searchresults.html?label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&checkin=2026-12-12&checkout=2026-12-13&dest_id=-2075172&dest_type=city&group_adults=null&req_adults=null&no_rooms=null&group_children=null&req_children=null',
  'Cape Coast':
    'https://www.booking.com/searchresults.html?label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&checkin=2026-12-12&checkout=2026-12-13&dest_id=-2071693&dest_type=city&group_adults=null&req_adults=null&no_rooms=null&group_children=null&req_children=null',
  Takoradi:
    'https://www.booking.com/searchresults.html?ss=Sekondi-Takoradi&ssne=Sekondi-Takoradi&ssne_untouched=Sekondi-Takoradi&label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&lang=en-us&sb=1&src_elem=sb&src=searchresults&dest_id=-2079159&dest_type=city&checkin=2026-12-11&checkout=2026-12-13&group_adults=2&no_rooms=1&group_children=0&efdco=1',
  Tema:
    'https://www.booking.com/searchresults.html?label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&checkin=2026-12-12&checkout=2026-12-13&dest_id=-2079374&dest_type=city&group_adults=null&req_adults=null&no_rooms=null&group_children=null&req_children=null',
  Kokrobite:
    'https://www.booking.com/searchresults.html?label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&checkin=2026-12-12&checkout=2026-12-13&dest_id=-2074613&dest_type=city&group_adults=null&req_adults=null&no_rooms=null&group_children=null&req_children=null',
  Koforidua:
    'https://www.booking.com/searchresults.html?label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&checkin=2026-12-12&checkout=2026-12-13&dest_id=-2074535&dest_type=city&group_adults=null&req_adults=null&no_rooms=null&group_children=null&req_children=null',
  Elmina:
    'https://www.booking.com/searchresults.html?label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&checkin=2026-12-12&checkout=2026-12-13&dest_id=-2072862&dest_type=city&group_adults=null&req_adults=null&no_rooms=null&group_children=null&req_children=null',
  'North Legon':
    'https://www.booking.com/searchresults.html?ss=North+Legon&ssne=North+Legon&ssne_untouched=North+Legon&label=mkt123sc-ad9fba03-e564-4d38-aab7-3cfa8133e21a&aid=304142&lang=en-us&sb=1&src_elem=sb&src=searchresults&dest_id=900052809&dest_type=city&checkin=2026-12-12&checkout=2026-12-26&group_adults=2&no_rooms=1&group_children=0&efdco=1',
}

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const value = (name) => {
  const hit = args.find((arg) => arg.startsWith(`${name}=`))
  return hit ? hit.slice(name.length + 1) : ''
}

const REFRESH = flag('--refresh')
const ONLY_CITY = value('--city').trim()
const ONLY_ID = value('--id').trim()
const LIMIT = Math.max(0, Number(value('--limit') || 0) || 0)
const DELAY_MS = Math.max(0, Number(value('--delay') || 1400) || 1400)
const MAX_RETRIES = 2

function safeFileName(value) {
  return String(value || 'stay')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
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

function decodeHtml(value) {
  return String(value || '').replace(/&amp;/g, '&').replace(/&#38;/g, '&')
}

function isBookingImageUrl(value) {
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

function photoIdFromUrl(value) {
  try {
    const match = /\/xdata\/images\/hotel\/[^/]+\/(\d+)\./.exec(new URL(value).pathname)
    return match?.[1] ?? null
  } catch {
    return null
  }
}

function imageQuality(value) {
  if (value.includes('/max1280x900/')) return 5
  if (value.includes('/max1024x768/')) return 4
  if (value.includes('/max500/')) return 3
  if (value.includes('/max300/')) return 2
  if (value.includes('/max200/')) return 1
  if (value.includes('/square')) return 0
  return 0
}

function parsePhotoCount(html) {
  const explicit = html.match(/\+\s*([0-9][0-9,]*)\s*photos?\b/i)
  if (explicit) return Number(explicit[1].replace(/,/g, ''))
  const fallback = html.match(/([0-9][0-9,]*)\s*photos?\b/i)
  return fallback ? Number(fallback[1].replace(/,/g, '')) : 0
}

/** Extract a balanced `[...]` block after a marker such as `hotelPhotos: [`. */
function extractArrayBlock(html, marker) {
  const start = html.indexOf(marker)
  if (start < 0) return ''
  const bracket = html.indexOf('[', start)
  if (bracket < 0) return ''
  let depth = 0
  for (let i = bracket; i < html.length; i++) {
    if (html[i] === '[') depth++
    else if (html[i] === ']') {
      depth--
      if (depth === 0) return html.slice(bracket, i + 1)
    }
  }
  return ''
}

/** The high-confidence gallery photos embedded in the property page. */
function parseHotelPhotos(html) {
  const block = extractArrayBlock(html, 'hotelPhotos:')
  const photos = []
  const seen = new Set()
  for (const match of block.matchAll(/\{\s*id:\s*['"](\d+)['"][\s\S]*?large_url:\s*['"]([^'"]+)['"]/g)) {
    const id = match[1]
    if (seen.has(id)) continue
    seen.add(id)
    photos.push({ id, url: decodeHtml(match[2]) })
  }
  return photos
}

/** Every Booking image URL on the page, keyed by photo ID with the best size. */
function parseImageUrls(html) {
  const byId = new Map()
  for (const match of html.matchAll(/https:\/\/cf\.bstatic\.com\/xdata\/images\/hotel\/[^/"']+\/\d+\.jpg[^"'\\]*/g)) {
    const url = decodeHtml(match[0])
    if (!isBookingImageUrl(url)) continue
    const id = photoIdFromUrl(url)
    if (!id) continue
    const current = byId.get(id)
    if (!current || imageQuality(url) > imageQuality(current)) byId.set(id, url)
  }
  return byId
}

/**
 * All unique property photo IDs in document order. The count text tells us how
 * many are gallery photos; the extra refs after that are room/recommended
 * images, so the caller trims to the reported count.
 */
function parseOrderedPhotoIds(html) {
  const found = []
  for (const match of html.matchAll(/AccommodationPhoto:(\d+)/g)) {
    found.push({ id: match[1], index: match.index ?? 0 })
  }
  for (const match of html.matchAll(/https:\/\/cf\.bstatic\.com\/xdata\/images\/hotel\/[^/"']+\/(\d+)\.jpg/g)) {
    found.push({ id: match[1], index: match.index ?? 0 })
  }
  found.sort((a, b) => a.index - b.index)
  const seen = new Set()
  const ordered = []
  for (const item of found) {
    if (seen.has(item.id)) continue
    seen.add(item.id)
    ordered.push(item.id)
  }
  return ordered
}

function buildGallery(html) {
  const totalCount = parsePhotoCount(html)
  const hotelPhotos = parseHotelPhotos(html)
  const imageUrls = parseImageUrls(html)
  const orderedIds = parseOrderedPhotoIds(html)
  const seen = new Set()
  const ids = []

  // Keep the property gallery's own high-confidence photos first, then fill in
  // the remaining room photos in the order the page exposed them.
  for (const photo of hotelPhotos) {
    if (seen.has(photo.id)) continue
    seen.add(photo.id)
    ids.push(photo.id)
  }
  for (const id of orderedIds) {
    if (seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }

  const selected = totalCount > 0 ? ids.slice(0, totalCount) : ids
  const hotelById = new Map(hotelPhotos.map((photo) => [photo.id, photo.url]))
  const images = selected
    .map((id) => imageUrls.get(id) || hotelById.get(id) || null)
    .filter((url) => url && isBookingImageUrl(url))

  return {
    totalCount,
    extractedCount: ids.length,
    images,
    complete: totalCount > 0 && images.length === totalCount,
  }
}

async function openGallery(page) {
  const clicked = await page.evaluate(() => {
    const span = [...document.querySelectorAll('span')].find((element) =>
      /^\+\s*[0-9][0-9,]*\s*photos$/i.test((element.textContent || '').trim()),
    )
    if (!span) return false
    span.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }))
    return true
  })
  if (clicked) {
    await page.waitForNetworkIdle({ idleTime: 700, timeout: 8000 }).catch(() => {})
    await new Promise((resolve) => setTimeout(resolve, 1200))
  }
  return clicked
}

async function findBookingUrlFromCity(page, stay) {
  const cityUrl = CITY_SEARCH_URLS[stay.city]
  if (!cityUrl) return null
  await page.goto(cityUrl, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await new Promise((resolve) => setTimeout(resolve, 5000))
  const candidates = await page.evaluate(() =>
    [...document.querySelectorAll('a[href*="/hotel/gh/"]')]
      .map((anchor) => ({
        href: anchor.getAttribute('href') || '',
        text: (anchor.textContent || '').replace(/\s+/g, ' ').trim(),
      }))
      .filter((item) => item.href && item.text),
  )
  const wanted = normalise(stay.localName)
  const exact = candidates.find((candidate) => normalise(candidate.text) === wanted)
  const contains = candidates.find((candidate) => {
    const name = normalise(candidate.text)
    return name.includes(wanted) || wanted.includes(name)
  })
  const match = exact || contains
  if (!match) return null
  try {
    return new URL(match.href, 'https://www.booking.com').href
  } catch {
    return null
  }
}

async function scrapeStay(page, stay) {
  const bookingUrl = stay.bookingUrl || (await findBookingUrlFromCity(page, stay))
  if (!bookingUrl) throw new Error('No Booking.com property URL')

  await mkdir(CACHE_DIR, { recursive: true })
  const cachePath = path.join(CACHE_DIR, `${safeFileName(stay.localId)}.json`)
  if (!REFRESH && existsSync(cachePath)) {
    try {
      const cached = JSON.parse(await readFile(cachePath, 'utf8'))
      if (cached?.images?.length && cached?.totalCount) return cached
    } catch {
      /* stale cache is ignored */
    }
  }

  let lastError = null
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await page.goto(bookingUrl, { waitUntil: 'domcontentloaded', timeout: 60000 })
      await new Promise((resolve) => setTimeout(resolve, attempt === 1 ? 5000 : 7000))
      await page.waitForFunction(
        () => /photos/i.test(document.body?.innerText || '') || Boolean(document.title),
        { timeout: 20000 },
      ).catch(() => {})

      let html = await page.content()
      let gallery = buildGallery(html)
      if (gallery.totalCount > 0 && gallery.images.length < gallery.totalCount) {
        await openGallery(page)
        html = await page.content()
        gallery = buildGallery(html)
      }

      if (gallery.images.length === 0) {
        throw new Error('No Booking.com gallery images found')
      }
      if (gallery.totalCount > 0 && gallery.images.length < gallery.totalCount) {
        throw new Error(
          `Only ${gallery.images.length} of ${gallery.totalCount} photos extracted`,
        )
      }

      const result = {
        propertyName: stay.localName,
        bookingUrl,
        totalCount: gallery.totalCount || gallery.images.length,
        images: gallery.images,
        scrapedAt: new Date().toISOString(),
      }
      await writeFile(cachePath, JSON.stringify(result, null, 2))
      return result
    } catch (error) {
      lastError = error
      if (attempt < MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, 2500 * attempt))
      }
    }
  }
  throw lastError || new Error('Booking.com gallery scrape failed')
}

async function main() {
  const manifest = JSON.parse(await readFile(INPUT_PATH, 'utf8'))
  let stays = (manifest.matches || []).filter(
    (entry) => entry.status === 'matched' && entry.localId && entry.localName && entry.city,
  )
  if (ONLY_CITY) stays = stays.filter((entry) => normalise(entry.city) === normalise(ONLY_CITY))
  if (ONLY_ID) stays = stays.filter((entry) => entry.localId === ONLY_ID)
  if (LIMIT > 0) stays = stays.slice(0, LIMIT)
  if (stays.length === 0) {
    console.error('No matching reference stays found.')
    process.exit(1)
  }

  let previous = { galleries: {} }
  if (existsSync(OUT_PATH)) {
    try {
      previous = JSON.parse(await readFile(OUT_PATH, 'utf8'))
    } catch {
      /* start fresh */
    }
  }

  console.log(`Scraping Booking.com galleries for ${stays.length} reference stays…`)
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  })
  const galleries = { ...(previous.galleries || {}) }
  const failures = []

  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 })
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36',
    )
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' })

    for (const [index, stay] of stays.entries()) {
      const label = `[${index + 1}/${stays.length}] ${stay.localName}`
      try {
        const gallery = await scrapeStay(page, stay)
        galleries[stay.localId] = {
          propertyName: gallery.propertyName,
          bookingUrl: gallery.bookingUrl,
          totalCount: gallery.totalCount,
          images: gallery.images,
          scrapedAt: gallery.scrapedAt,
        }
        console.log(
          `  ${label}: ${gallery.images.length}/${gallery.totalCount} photos`,
        )
      } catch (error) {
        failures.push({ stay: stay.localName, error: error.message })
        console.warn(`  ${label}: FAILED — ${error.message}`)
        // Keep the previous gallery for a failed rerun.
        if (!galleries[stay.localId] && stay.thumbnail) {
          galleries[stay.localId] = {
            propertyName: stay.localName,
            bookingUrl: stay.bookingUrl || null,
            totalCount: 1,
            images: [stay.thumbnail],
            scrapedAt: new Date().toISOString(),
          }
        }
      }
      if (index < stays.length - 1 && DELAY_MS > 0) {
        await new Promise((resolve) => setTimeout(resolve, DELAY_MS))
      }
    }
  } finally {
    await browser.close()
  }

  const output = {
    generatedAt: new Date().toISOString(),
    source: 'booking.com',
    galleries,
  }
  await writeFile(OUT_PATH, `${JSON.stringify(output, null, 2)}\n`)
  const totalImages = Object.values(galleries).reduce(
    (sum, gallery) => sum + (Array.isArray(gallery.images) ? gallery.images.length : 0),
    0,
  )
  console.log(
    `Wrote ${totalImages} photos across ${Object.keys(galleries).length} stays to ${OUT_PATH}`,
  )
  if (failures.length > 0) {
    console.warn(`${failures.length} stay(s) failed:`)
    for (const failure of failures) console.warn(`  - ${failure.stay}: ${failure.error}`)
    process.exitCode = 1
  }
}

await main()
