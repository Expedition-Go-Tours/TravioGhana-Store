#!/usr/bin/env node
/**
 * Verifies the hand-written place signatures that render on every places card.
 *
 * Two modes:
 *
 *   node scripts/audit-place-signatures.mjs           validate the map (prebuild)
 *   node scripts/audit-place-signatures.mjs --list    print the places page's
 *                                                    places, in section order,
 *                                                    with the ones still
 *                                                    missing a signature marked
 *
 * The validate mode is deliberately strict about the things a card cannot
 * absorb — a phrase that wraps to a second row, a trailing full stop, a slug
 * that could never match — and deliberately tolerant about coverage: a place
 * without a signature renders a shorter card, which is a valid state while the
 * list is being written.
 *
 * --list needs the API. It reads the same payload the page renders, so the
 * order it prints is the order the cards appear in.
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

    const match = trimmed.match(/^['"]([^'"]+)['"]\s*:\s*(['"])(.*)\2\s*,?\s*$/)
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
    if (!phrase.trim()) {
      failures.push(`line ${line}: ${slug} has an empty signature`)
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

  console.log(`place signatures: ${entries.length} valid entr${entries.length === 1 ? 'y' : 'ies'}, max ${MAX_LENGTH} chars`)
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

  let total = 0
  let missing = 0
  for (const rail of rails) {
    const places = rail?.places ?? []
    if (!places.length) continue
    const gaps = places.filter((place) => place.slug && !written.has(place.slug))
    missing += gaps.length
    total += places.length
    console.log(`\n## ${rail.title} (${places.length})`)
    for (const place of places) {
      const where = [place.city || place.region, place.category].filter(Boolean).join(' · ')
      const mark = place.slug && written.has(place.slug) ? '✓' : '·'
      console.log(`  ${mark} ${place.slug ?? '(no slug)'}  —  ${place.name}${where ? `  [${where}]` : ''}`)
    }
  }

  console.log(`\n${total - missing} of ${total} card positions signed (${missing} missing)`)
}

if (process.argv.includes('--list')) {
  list().catch((error) => {
    console.error(error?.message || error)
    process.exit(1)
  })
} else {
  validate()
}
