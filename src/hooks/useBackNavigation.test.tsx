import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'

const navigateMock = vi.hoisted(() => vi.fn())

vi.mock('react-router-dom', () => ({ useNavigate: () => navigateMock }))

import { useBackNavigation } from './useBackNavigation'

const originalReferrer = Object.getOwnPropertyDescriptor(Document.prototype, 'referrer')

function setReferrer(value: string) {
  Object.defineProperty(document, 'referrer', { value, configurable: true })
}

function setHistoryIdx(idx: number | null) {
  window.history.replaceState(idx == null ? null : { idx }, '')
}

describe('useBackNavigation', () => {
  beforeEach(() => {
    navigateMock.mockClear()
    setHistoryIdx(0)
  })

  afterEach(() => {
    setHistoryIdx(null)
    if (originalReferrer) Object.defineProperty(document, 'referrer', originalReferrer)
    else setReferrer('')
  })

  it('goes back in in-app history first', () => {
    setHistoryIdx(2)
    setReferrer(`${window.location.origin}/places`)
    const { result } = renderHook(() => useBackNavigation('/tours'))

    result.current()

    expect(navigateMock).toHaveBeenCalledWith(-1)
  })

  it('returns to a same-origin referrer when opened in a fresh tab', () => {
    setReferrer(`${window.location.origin}/tours?section=Top%20Recommendations`)
    const { result } = renderHook(() => useBackNavigation('/tours'))

    result.current()

    expect(navigateMock).toHaveBeenCalledWith('/tours?section=Top%20Recommendations')
  })

  it('ignores cross-origin referrers and uses the safe fallback', () => {
    setReferrer('https://www.google.com/search?q=ghana+tours')
    const { result } = renderHook(() => useBackNavigation('/tours'))

    result.current()

    expect(navigateMock).toHaveBeenCalledWith('/tours')
  })

  it('falls back when there is no referrer or it points at the same page', () => {
    const { result } = renderHook(() => useBackNavigation('/tours'))
    result.current()
    expect(navigateMock).toHaveBeenCalledWith('/tours')

    navigateMock.mockClear()
    setReferrer(window.location.href)
    result.current()
    expect(navigateMock).toHaveBeenCalledWith('/tours')
  })
})
