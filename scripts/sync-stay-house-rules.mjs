#!/usr/bin/env node
/**
 * sync-stay-house-rules.mjs — Scrape the real Booking.com house rules for every
 * matched reference stay and write `src/data/stayHouseRules.json`.
 *
 *   node scripts/sync-stay-house-rules.mjs
 *   node scripts/sync-stay-house-rules.mjs --refresh
 *   node scripts/sync-stay-house-rules.mjs --city=Accra
 *   node scripts/sync-stay-house-rules.mjs --id=kempinski-accra
 *   node scripts/sync-stay-house-rules.mjs --limit=2
 *
 * Booking.com lazily renders the policies section. The script scrolls to
 * `#policies`, waits for the house-rules text, and parses the sections into a
 * compact per-property manifest. Live Travio inventory is never scraped —
 * only the reference stays in `stayBookingMatches.json`.
 *
 * Raw extracted text is cached under `.cache/stay-house-rules/` (gitignored),
 * so reruns do not hit Booking.com unless --refresh is passed.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer'

const INPUT_PATH = 'src/data/stayBookingMatches.json'
const OUT_PATH = 'src/data/stayHouseRules.json'
const CACHE_DIR = '.cache/stay-house-rules'
const DELAY_MS = 1400
const MAX_RETRIES = 2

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

const HEADINGS = [
  [/^check-in$/i, 'checkIn'],
  [/^check-out$/i, 'checkOut'],
  [/^cancellation\s*\/?\s*prepayment$/i, 'cancellation'],
  [/^children\s*(and|&)\s*beds$/i, 'children'],
  [/^(cot|crib)\s*(and|&)\s*extra bed policies\.?$/i, 'beds'],
  [/^(no age restriction|age restriction)$/i, 'age'],
  [/^smoking$/i, 'smoking'],
  [/^pets$/i, 'pets'],
  [/^groups$/i, 'groups'],
  [/^parties(\s*(and|&)\s*events)?$/i, 'parties'],
  [/^accepted payment methods$|^payment methods$/i, 'payment'],
  [/^cash only$/i, 'cashOnly'],
  [/^the fine print$|^important information$/i, 'stop'],
]

function headingFor(line) {
  for (const [pattern, key] of HEADINGS) {
    if (pattern.test(line)) return key
  }
  return null
}

function joinSentences(lines) {
  const cleaned = lines.map((line) => line.trim()).filter(Boolean)
  if (cleaned.length === 0) return ''
  return cleaned
    .map((line) => (/[.!?]$/.test(line) ? line : `${line}.`))
    .join(' ')
}

function formatBeds(lines) {
  if (lines.length === 0) return ''
  if (lines.length === 1) return lines[0]

  const extraPhrase =
    /(Prices for (?:cots|cribs)|The number of (?:extra beds|cribs)|There are no extra beds|All (?:cots|cribs))/i
  let splitIndex = -1
  let splitPrefix = ''
  let splitText = ''
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(extraPhrase)
    if (!match || match.index == null) continue
    splitIndex = i
    splitPrefix = lines[i].slice(0, match.index).trim()
    splitText = lines[i].slice(match.index).trim()
    break
  }

  const bandLines = splitIndex >= 0 ? lines.slice(0, splitIndex) : lines
  if (splitPrefix) bandLines.push(splitPrefix)
  const extraLines = splitIndex >= 0
    ? [splitText, ...lines.slice(splitIndex + 1)].filter(Boolean)
    : []

  const bands = []
  let current = null
  for (const line of bandLines) {
    if (/^\d+\s*[-–]\s*\d+\s*years\.?$/i.test(line) || /^\d+\+\s*years\.?$/i.test(line)) {
      current = { label: line.replace(/\.$/, ''), items: [] }
      bands.push(current)
    } else if (current) {
      current.items.push(line)
    } else {
      bands.push({ label: '', items: [line] })
    }
  }

  let formatted = bands
    .map((band) => band.label
      ? `${band.label}: ${band.items.join(', ')}`
      : band.items.join(' '))
    .join(' · ')
  const extra = joinSentences(extraLines)
  if (formatted && extra && !/[.!?]$/.test(formatted)) formatted += '.'
  return [formatted, extra].filter(Boolean).join(' ')
}

/** Parse the `#policies` innerText into the fields Travio renders. */
export function parseStayHouseRules(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const start = lines.findIndex((line) => /^house rules$/i.test(line))
  const scan = start >= 0 ? lines.slice(start + 1) : lines
  const sections = {
    checkIn: [],
    checkOut: [],
    cancellation: [],
    children: [],
    beds: [],
    age: [],
    smoking: [],
    pets: [],
    groups: [],
    parties: [],
    payment: [],
  }
  let current = null
  let ageLabel = ''
  let cashOnly = false

  for (const raw of scan) {
    const line = raw.replace(/\s+/g, ' ').trim()
    const key = headingFor(line)
    if (key === 'stop') break
    if (key === 'cashOnly') {
      current = 'payment'
      cashOnly = true
      sections.payment.push('Cash only')
      continue
    }
    if (key) {
      current = key
      if (key === 'age') ageLabel = line
      continue
    }
    if (current === 'children' && /^child policies$/i.test(line)) continue
    if (current === 'children' && /^to see correct prices/i.test(line)) continue
    if (current) sections[current].push(line)
  }

  const join = (values) => values.join(' ').replace(/\s+/g, ' ').trim()
  const checkInLines = sections.checkIn
  const paymentLines = sections.payment
  let payment = ''
  let paymentNote = ''
  if (cashOnly) {
    payment = 'Cash only'
    paymentNote = paymentLines.filter((line) => line !== 'Cash only').join(' ').trim()
  } else {
    payment = paymentLines.join(', ').replace(/,\s*,/g, ',').trim()
  }

  const age = joinSentences([ageLabel, ...sections.age])
  return {
    checkIn: checkInLines[0] || '',
    checkInNote: joinSentences(checkInLines.slice(1)),
    checkOut: join(sections.checkOut),
    cancellation: joinSentences(sections.cancellation),
    children: joinSentences(sections.children),
    beds: formatBeds(sections.beds),
    age,
    smoking: joinSentences(sections.smoking) || null,
    pets: joinSentences(sections.pets) || null,
    parties: joinSentences(sections.parties) || null,
    groups: joinSentences(sections.groups) || null,
    payment: payment || null,
    paymentNote: paymentNote || null,
  }
}

async function readPoliciesText(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await new Promise((resolve) => setTimeout(resolve, 5000))

  const scrolled = await page.evaluate(() => {
    const el = document.querySelector('#policies')
    if (!el) return false
    el.scrollIntoView({ block: 'start' })
    return true
  })
  if (!scrolled) {
    await page.evaluate(() => {
      location.hash = '#policies'
    })
  }

  await page.waitForFunction(
    () => {
      const el = document.querySelector('#policies')
      return Boolean(el && /check-in/i.test(el.innerText || ''))
    },
    { timeout: 15000 },
  ).catch(() => {})
  await new Promise((resolve) => setTimeout(resolve, 3500))

  return page.evaluate(() => {
    const el = document.querySelector('#policies')
    return el ? el.innerText : ''
  })
}

async function scrapeStay(page, stay) {
  if (!stay.bookingUrl) throw new Error('No Booking.com property URL')

  await mkdir(CACHE_DIR, { recursive: true })
  const cachePath = path.join(CACHE_DIR, `${safeFileName(stay.localId)}.json`)
  if (!REFRESH && existsSync(cachePath)) {
    try {
      const cached = JSON.parse(await readFile(cachePath, 'utf8'))
      if (cached?.rules?.checkIn) return cached
    } catch {
      /* stale cache is ignored */
    }
  }

  let lastError = null
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const text = await readPoliciesText(page, stay.bookingUrl)
      const rules = parseStayHouseRules(text)
      if (!rules.checkIn || !rules.checkOut) {
        throw new Error('Missing check-in/check-out in Booking.com policies')
      }
      const result = {
        propertyName: stay.localName,
        bookingUrl: stay.bookingUrl,
        rules,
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
  throw lastError || new Error('Booking.com house-rules scrape failed')
}

async function main() {
  const manifest = JSON.parse(await readFile(INPUT_PATH, 'utf8'))
  let stays = (manifest.matches || []).filter(
    (entry) => entry.status === 'matched' && entry.localId && entry.localName && entry.bookingUrl,
  )
  if (ONLY_CITY) stays = stays.filter((entry) => normalise(entry.city) === normalise(ONLY_CITY))
  if (ONLY_ID) stays = stays.filter((entry) => entry.localId === ONLY_ID)
  if (LIMIT > 0) stays = stays.slice(0, LIMIT)
  if (stays.length === 0) {
    console.error('No matching reference stays found.')
    process.exit(1)
  }

  let previous = { properties: {} }
  if (existsSync(OUT_PATH)) {
    try {
      previous = JSON.parse(await readFile(OUT_PATH, 'utf8'))
    } catch {
      /* start fresh */
    }
  }

  console.log(`Scraping Booking.com house rules for ${stays.length} reference stays…`)
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  })
  const properties = { ...(previous.properties || {}) }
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
        const result = await scrapeStay(page, stay)
        properties[stay.localId] = {
          propertyName: result.propertyName,
          bookingUrl: result.bookingUrl,
          ...result.rules,
          scrapedAt: result.scrapedAt,
        }
        console.log(
          `  ${label}: ${result.rules.checkIn} → ${result.rules.checkOut}`,
        )
      } catch (error) {
        failures.push({ stay: stay.localName, error: error.message })
        console.warn(`  ${label}: FAILED — ${error.message}`)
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
    properties,
  }
  await writeFile(OUT_PATH, `${JSON.stringify(output, null, 2)}\n`)
  console.log(
    `Wrote ${Object.keys(properties).length} property rule sets to ${OUT_PATH}`,
  )
  if (failures.length > 0) {
    console.warn(`${failures.length} stay(s) failed:`)
    for (const failure of failures) console.warn(`  - ${failure.stay}: ${failure.error}`)
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
