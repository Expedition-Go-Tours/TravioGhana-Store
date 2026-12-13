#!/usr/bin/env node
/**
 * Verifies the hand-written place signatures that render on every places card.
 *
 * Two modes:
 *
 *   node scripts/audit-place-signatures.mjs           validate the map (prebuild)
 *   node scripts/audit-place-signatures.mjs --list    print the places page's
 *                                                    places, in page order, as
 *                                                    fillable map rows
 *
 * The validate mode is deliberately strict about the things a card cannot
 * absorb — a phrase that wraps to a second row, a trailing full stop, a slug
 * that could never match — and deliberately tolerant about coverage: a place
 * without a signature renders a shorter card, which is a valid state while the
 * list is being written. An empty entry is "pending", not a failure.
 *
 * --list needs the API. It reads the same payload the page renders, so the
 * order it prints is the order the cards appear in, deduplicated: a place may
 * lead up to three rails but needs exactly one signature.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FILE = join(ROOT, 'src', 'data', 'placeSignatures.ts')
const API_BASE = (process.env.API_BASE || 'https://api.travioghana.com/api').replace(/\/+$/, '')
const MAX_LENGTH = 26
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Pull `'slug': 'phrase',` rows out of the TypeScript object literal. */
function readEntries(source) {
  const entries = []
  const duplicates = []
  const malformed = []
  const seen = new Set()
  const lines = source.split('\n')

  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
    // Only object rows; skip the export declaration and the helpers.
    if (!/^['"][^'"]+['"]\s*:/.test(trimmed)) continue

    const match = trimmed.match(/^['"]([^'"]+)['"]\s*:\s*(['"])(.*?)\2\s*,?(?:\s*\/\/.*)?$/)
    if (!match) {
      malformed.push({ line: index + 1, text: trimmed })
      continue
    }
    const [, slug, , phrase] = match
    if (seen.has(slug)) duplicates.push(slug)
    seen.add(slug)
    entries.push({ slug, phrase, line: index + 1 })
  }

  return { entries, duplicates, malformed }
}

function validate() {
  const source = readFileSync(FILE, 'utf8')
  const { entries, duplicates, malformed } = readEntries(source)
  const failures = []
  const pending = []

  for (const entry of malformed) {
    failures.push(`line ${entry.line}: could not parse → ${entry.text}`)
  }
  for (const slug of duplicates) {
    failures.push(`duplicate slug: ${slug}`)
  }
  for (const { slug, phrase, line } of entries) {
    if (!SLUG.test(slug)) {
      failures.push(`line ${line}: "${slug}" is not a kebab-case slug`)
    }
    // An empty entry is a place still waiting for its phrase. The card hides
    // the line, which is a finished state, so this is a note and not a failure.
    if (!phrase.trim()) {
      pending.push(slug)
      continue
    }
    if (phrase.length > MAX_LENGTH) {
      failures.push(`line ${line}: ${slug} is ${phrase.length} chars (max ${MAX_LENGTH}) → "${phrase}"`)
    }
    if (/\s{2,}/.test(phrase)) {
      failures.push(`line ${line}: ${slug} has repeated spaces → "${phrase}"`)
    }
    if (/[.!?]$/.test(phrase)) {
      failures.push(`line ${line}: ${slug} ends with punctuation → "${phrase}"`)
    }
    if (/^["'“]|["'”]$/.test(phrase)) {
      failures.push(`line ${line}: ${slug} is wrapped in quotes → "${phrase}"`)
    }
    if (phrase !== phrase.trim()) {
      failures.push(`line ${line}: ${slug} has leading or trailing space`)
    }
    if (/[A-Z]{3,}/.test(phrase)) {
      failures.push(`line ${line}: ${slug} shouts → "${phrase}"`)
    }
  }

  if (failures.length) {
    console.error(`place signatures: ${failures.length} problem${failures.length === 1 ? '' : 's'}`)
    for (const failure of failures) console.error(`  ✗ ${failure}`)
    process.exit(1)
  }

  const signed = entries.length - pending.length
  console.log(
    `place signatures: ${signed} written, ${pending.length} pending, max ${MAX_LENGTH} chars`,
  )
}

async function list() {
  const res = await fetch(`${API_BASE}/places/home`)
  if (!res.ok) {
    console.error(`places/home responded ${res.status}`)
    process.exit(1)
  }
  const payload = await res.json().catch(() => ({}))
  const rails = payload?.data?.rails ?? []
  const source = readFileSync(FILE, 'utf8')
  const { entries } = readEntries(source)
  const written = new Set(entries.map((entry) => entry.slug))

  // Deduplicate: a place may lead up to three rails, but it needs one
  // signature. First appearance decides its priority in the work list.
  const order = new Map()
  let positions = 0
  for (const rail of rails) {
    for (const place of rail.places ?? []) {
      if (!place.slug) continue
      positions += 1
      const entry = order.get(place.slug) || { place, rails: [] }
      entry.rails.push(rail.title)
      order.set(place.slug, entry)
    }
  }

  let missing = 0
  for (const [index, [slug, entry]] of [...order.entries()].entries()) {
    const { place, rails: on } = entry
    const where = [place.city || place.region].filter(Boolean).join(' · ')
    const note = `${String(index + 1).padStart(3, ' ')} ${place.name}${where ? ` · ${where}` : ''}${on.length > 1 ? ` · ${on.length} rails` : ''}`
    if (written.has(slug)) {
      console.log(`  ✓ ${note}`)
    } else {
      missing += 1
      // Ready to paste into PLACE_SIGNATURES: type the phrase between the
      // quotes and the row is done.
      console.log(`    ${note}`)
      console.log(`  '${slug}': '', // ${String(index + 1).padStart(3, ' ')} ${place.name}${where ? ` · ${where}` : ''}`)
    }
  }

  console.log(
    `\n${order.size} unique places (${positions} card positions) — ` +
    `${order.size - missing} signed, ${missing} to write`,
  )
}

if (process.argv.includes('--list')) {
  list().catch((error) => {
    console.error(error?.message || error)
    process.exit(1)
  })
} else {
  validate()
}
