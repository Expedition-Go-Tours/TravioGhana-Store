import { describe, expect, it } from 'vitest'
import { resolveComboRecovery } from './comboLinkRecovery'

describe('resolveComboRecovery', () => {
  it('recovers a shared combo query that landed on an unmatched path', () => {
    expect(resolveComboRecovery('/some-old-path', '?combo=tour-a,tour-b')).toBe(
      '/december-deals?combo=tour-a%2Ctour-b',
    )
  })

  it('preserves extra query params when recovering a combo link', () => {
    const target = resolveComboRecovery('/december-dealsx', '?utm_source=whatsapp&combo=tour-a,tour-b')
    expect(target).toBe('/december-deals?utm_source=whatsapp&combo=tour-a%2Ctour-b')
  })

  it('normalizes trailing, repeated and encoded path variants of /december-deals', () => {
    expect(resolveComboRecovery('/december-deals/', '?combo=a,b', '#combo-builder')).toBe(
      '/december-deals?combo=a,b#combo-builder',
    )
    expect(resolveComboRecovery('//december-deals//', '')).toBe('/december-deals')
    expect(resolveComboRecovery('/December-Deals', '?utm_campaign=x')).toBe(
      '/december-deals?utm_campaign=x',
    )
    expect(resolveComboRecovery('/december-deals%2F', '')).toBe('/december-deals')
  })

  it('leaves genuine unknown URLs for the 404 page', () => {
    expect(resolveComboRecovery('/not-a-real-page', '')).toBeNull()
    expect(resolveComboRecovery('/not-a-real-page', '?foo=bar')).toBeNull()
  })
})
