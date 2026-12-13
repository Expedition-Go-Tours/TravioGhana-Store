import { describe, expect, it } from 'vitest'
import { PLACE_SIGNATURES, SIGNATURE_MAX_LENGTH, placeSignature } from './placeSignatures'

describe('place signatures', () => {
  it('holds only phrases the card can render on one row', () => {
    for (const [slug, phrase] of Object.entries(PLACE_SIGNATURES)) {
      expect(slug, `${slug} is not a kebab-case slug`).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      // An empty phrase is a place still waiting for its line; the rules only
      // apply once there is one.
      if (!phrase) continue
      expect(phrase.length, `${slug} is too long for the card`).toBeLessThanOrEqual(SIGNATURE_MAX_LENGTH)
      expect(phrase, `${slug} has surrounding space`).toBe(phrase.trim())
      expect(phrase, `${slug} ends with punctuation`).not.toMatch(/[.!?]$/)
    }
  })

  it('resolves every written phrase through the lookup', () => {
    for (const [slug, phrase] of Object.entries(PLACE_SIGNATURES)) {
      expect(placeSignature(slug)).toBe(phrase || null)
    }
  })

  it('returns null for a place with no signature, so the card drops the row', () => {
    expect(placeSignature('a-place-nobody-has-signed')).toBeNull()
    expect(placeSignature(null)).toBeNull()
    expect(placeSignature(undefined)).toBeNull()
    expect(placeSignature('')).toBeNull()
  })
})
