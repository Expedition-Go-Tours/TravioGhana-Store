import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { STAYS } from '../data/stays'
import { clearConsent, GRANTED_STATE, writeConsent } from '../lib/cookieConsent'

async function loadStore() {
  return import('./useViewedStays')
}

beforeEach(() => {
  vi.resetModules()
  window.localStorage.clear()
  clearConsent()
  writeConsent(GRANTED_STATE, 'accept-all')
})

describe('useViewedStays', () => {
  it('records views most recent first and de-duplicates', async () => {
    const { addViewedStay, useViewedStays } = await loadStore()
    const { result } = renderHook(() => useViewedStays())

    act(() => addViewedStay(STAYS[0].id))
    act(() => addViewedStay(STAYS[1].id))
    act(() => addViewedStay(STAYS[0].id))

    expect(result.current.stays.map((stay) => stay.id)).toEqual([STAYS[0].id, STAYS[1].id])
  })

  it('caps the history at the twelve most recent stays', async () => {
    const { addViewedStay, useViewedStays } = await loadStore()
    const { result } = renderHook(() => useViewedStays())

    act(() => {
      for (const stay of STAYS.slice(0, 15)) addViewedStay(stay.id)
    })

    expect(result.current.stays).toHaveLength(12)
    expect(result.current.stays[0].id).toBe(STAYS[14].id)
    expect(result.current.stays.some((stay) => stay.id === STAYS[0].id)).toBe(false)
  })

  it('ignores ids that are not in the stays catalogue', async () => {
    const { addViewedStay, useViewedStays } = await loadStore()
    const { result } = renderHook(() => useViewedStays())

    act(() => addViewedStay('not-a-real-stay'))

    expect(result.current.stays).toHaveLength(0)
  })

  it('clears the history', async () => {
    const { addViewedStay, useViewedStays } = await loadStore()
    const { result } = renderHook(() => useViewedStays())

    act(() => addViewedStay(STAYS[0].id))
    expect(result.current.stays).toHaveLength(1)

    act(() => result.current.clear())

    expect(result.current.stays).toHaveLength(0)
  })
})
