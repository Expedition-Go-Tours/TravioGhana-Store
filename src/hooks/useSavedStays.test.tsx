import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { STAYS } from '../data/stays'

const api = vi.hoisted(() => ({
  listSavedStays: vi.fn(),
  addSavedStay: vi.fn(),
  removeSavedStay: vi.fn(),
}))

const auth = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  listener: null as ((user: { id: string; email: string } | null) => void) | null,
}))

vi.mock('../lib/staysApi', () => api)
vi.mock('../lib/cookieConsent', () => ({
  hasConsent: () => true,
}))
vi.mock('../lib/auth', () => ({
  getStoredAuthUser: () => auth.user,
  getAuthUserId: (user: { id?: string } | null) => user?.id || null,
  subscribeToAuthState: (callback: (user: { id: string; email: string } | null) => void) => {
    auth.listener = callback
    callback(auth.user)
    return Promise.resolve(() => {})
  },
}))

const liveRow = {
  id: 'live-1',
  slug: 'live-1',
  name: 'Live Stay',
  type: 'Hotel',
  city: 'Accra',
  area: 'Ridge',
  region: 'Greater Accra',
  country: 'Ghana',
  photos: ['https://example.com/live.jpg'],
  coverPhoto: 'https://example.com/live.jpg',
  features: ['Free Wi-Fi'],
  categories: ['hotels'],
  priceGhs: 1550,
  priceUsd: 100,
  sourceCurrency: 'USD',
  roomCount: 1,
  maxGuests: 2,
  addedAt: '2026-12-08T10:00:00.000Z',
}

async function loadStore() {
  vi.resetModules()
  const store = await import('./useSavedStays')
  return store
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  auth.user = null
  auth.listener = null
  api.listSavedStays.mockResolvedValue([])
  api.addSavedStay.mockResolvedValue(undefined)
  api.removeSavedStay.mockResolvedValue(undefined)
})

describe('useSavedStays', () => {
  it('migrates legacy id-only saves into snapshots', async () => {
    localStorage.setItem('expedition_go_saved_stays', JSON.stringify([STAYS[0].id]))
    const store = await loadStore()

    const { result } = renderHook(() => store.useSavedStays())

    expect(result.current.items).toHaveLength(1)
    expect(result.current.items[0].stay?.name).toBe(STAYS[0].name)
  })

  it('stores the full stay snapshot when the heart is toggled', async () => {
    const store = await loadStore()

    expect(store.toggleSavedStay(STAYS[0])).toBe(true)
    expect(store.toggleSavedStay(STAYS[0])).toBe(false)
  })

  it('pulls account stays and syncs removals through the stays API', async () => {
    auth.user = { id: 'user-1', email: 'guest@example.com' }
    api.listSavedStays.mockResolvedValue([liveRow])
    const store = await loadStore()

    const { result } = renderHook(() => store.useSavedStays())

    await waitFor(() => {
      expect(result.current.items.some((item) => item.id === 'live-1')).toBe(true)
    })
    expect(api.listSavedStays).toHaveBeenCalled()

    const live = result.current.items.find((item) => item.id === 'live-1')!
    store.toggleSavedStay(live.stay!)

    await waitFor(() => {
      expect(api.removeSavedStay).toHaveBeenCalledWith('live-1')
    })
  })
})
