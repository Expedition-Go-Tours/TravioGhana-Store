import { describe, expect, it } from 'vitest'
import { isProxyableApiBase, normalizeApiBase, resolveApiBase } from './apiBase'

describe('normalizeApiBase', () => {
  it('appends /api to a bare origin', () => {
    expect(normalizeApiBase('https://apiv1.travioafrica.com')).toBe(
      'https://apiv1.travioafrica.com/api',
    )
  })

  it('drops trailing slashes', () => {
    expect(normalizeApiBase('https://apiv1.travioafrica.com/api/')).toBe(
      'https://apiv1.travioafrica.com/api',
    )
  })

  it('keeps an origin that already carries /api', () => {
    expect(normalizeApiBase('https://api.travioghana.com/api')).toBe(
      'https://api.travioghana.com/api',
    )
  })

  it('keeps the relative mount used when no origin is configured', () => {
    expect(normalizeApiBase('/api')).toBe('/api')
    expect(normalizeApiBase('')).toBe('/api')
  })

  it('keeps a custom mount untouched', () => {
    expect(normalizeApiBase('https://apiv1.travioafrica.com/api/travioghana')).toBe(
      'https://apiv1.travioafrica.com/api/travioghana',
    )
  })
})

describe('isProxyableApiBase', () => {
  it('accepts the standard mount behind the dev proxy', () => {
    expect(isProxyableApiBase('/api')).toBe(true)
    expect(isProxyableApiBase('https://api.travioghana.com/api')).toBe(true)
  })

  it('rejects custom or non-api mounts', () => {
    expect(isProxyableApiBase('https://apiv1.travioafrica.com/api/travioghana')).toBe(false)
    expect(isProxyableApiBase('https://api.travioghana.com')).toBe(false)
  })
})

describe('resolveApiBase', () => {
  it('uses the same-origin /api in dev', () => {
    expect(
      resolveApiBase('https://apiv1.travioafrica.com/api', true),
    ).toBe('/api')
    expect(resolveApiBase('https://apiv1.travioafrica.com', true)).toBe('/api')
  })

  it('keeps the absolute base outside dev so production is unchanged', () => {
    expect(resolveApiBase('https://apiv1.travioafrica.com/api', false)).toBe(
      'https://apiv1.travioafrica.com/api',
    )
  })

  it('bypasses the dev proxy for a custom mount', () => {
    expect(
      resolveApiBase('https://apiv1.travioafrica.com/api/travioghana', true),
    ).toBe('https://apiv1.travioafrica.com/api/travioghana')
  })
})
