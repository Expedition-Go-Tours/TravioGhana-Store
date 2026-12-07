import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STAYS } from '../data/stays'
import {
  getStayBookingMatchManifestMeta,
  isStayBookingMatched,
  lookupStayBookingMatch,
  normaliseStayName,
  stayBookingSourceFromMatch,
} from './stayBookingMatch'

describe('stayBookingMatch', () => {
  it('normalises accents, punctuation and ampersands', () => {
    expect(normaliseStayName('Mövenpick Ambassador Hotel Accra')).toBe(
      'movenpick ambassador hotel accra',
    )
    expect(normaliseStayName('Number One Oxford Street Hotel & Suites')).toBe(
      'number one oxford street hotel and suites',
    )
    expect(normaliseStayName("Cape Coast Travellers' Inn")).toBe(
      'cape coast travellers inn',
    )
  })

  it('finds the verified match for the Kempinski seed', () => {
    const match = lookupStayBookingMatch({
      name: 'Kempinski Hotel Gold Coast City',
      city: 'Accra',
    })
    expect(match).toMatchObject({
      status: 'matched',
      confidence: 'existing-id',
      propertyId: 1584216,
      bookingSlug: 'kempinski-gold-coast-city',
    })
    expect(isStayBookingMatched({
      name: 'Kempinski Hotel Gold Coast City',
      city: 'Accra',
    })).toBe(true)
  })

  it('finds a match by local id when the API name differs slightly', () => {
    const match = lookupStayBookingMatch({
      id: 'mvh-apartment-sunyani',
      name: 'MVH Apartment -2 Bedroom Unit',
      city: 'Sunyani',
    })
    expect(match?.propertyId).toBe(9099542)
  })

  it('never matches live TravioGhana inventory', () => {
    const live = { ...STAYS[0], source: 'live-api' as const }
    expect(lookupStayBookingMatch(live)).toBeNull()
    expect(isStayBookingMatched(live)).toBe(false)
  })

  it('does not resurrect the Cape Coast Heritage Inn false positive', () => {
    expect(lookupStayBookingMatch({
      name: 'Cape Coast Heritage Inn',
      city: 'Cape Coast',
    })).toBeNull()
  })

  it('returns the booking source shape used by the detail hook', () => {
    const source = stayBookingSourceFromMatch(lookupStayBookingMatch({
      name: 'Zaina Lodge',
      city: 'Mole',
    }))
    expect(source).toMatchObject({
      propertyId: 1534692,
      slug: 'zaina-lodge',
      query: 'Zaina Lodge',
    })
  })

  it('covers every reference stay and keeps property ids unique', () => {
    const ids = new Set<number>()
    for (const stay of STAYS) {
      const match = lookupStayBookingMatch(stay)
      expect(match, `${stay.id} should have a manifest entry`).not.toBeNull()
      expect(match?.status).toBe('matched')
      expect(match?.propertyId).toBeTypeOf('number')
      expect(match?.bookingUrl).toMatch(/^https:\/\/www\.booking\.com\//)
      if (match?.propertyId) {
        expect(ids.has(match.propertyId)).toBe(false)
        ids.add(match.propertyId)
      }
    }
    expect(ids.size).toBe(STAYS.length)
  })

  it('keeps the audit candidate list in sync with the reference catalogue', () => {
    const candidates = JSON.parse(
      readFileSync(resolve(process.cwd(), 'scripts/stay-match-candidates.json'), 'utf8'),
    ) as Array<{ id: string }>
    expect(candidates.map((candidate) => candidate.id).sort()).toEqual(
      STAYS.map((stay) => stay.id).sort(),
    )
  })

  it('exposes the manifest metadata', () => {
    const meta = getStayBookingMatchManifestMeta()
    expect(meta.total).toBe(STAYS.length)
    expect(meta.generatedAt).toBeTruthy()
    expect(meta.source).toContain('SerpApi')
  })

  it('keeps the checked-in manifest reference-only', () => {
    const manifest = JSON.parse(
      readFileSync(resolve(process.cwd(), 'src/data/stayBookingMatches.json'), 'utf8'),
    ) as { matches: Array<{ source?: string }> }
    expect(manifest.matches.length).toBeGreaterThan(0)
    expect(manifest.matches.every((match) => match.source !== 'live-api')).toBe(true)
  })
})
