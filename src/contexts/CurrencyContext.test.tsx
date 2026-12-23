import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { CURRENCIES, RATE_CACHE_KEY, writeRateCache } from '../lib/currency'
import { CurrencyProvider, useCurrency } from './CurrencyContext'

function wrapper({ children }: { children: ReactNode }) {
  return <CurrencyProvider>{children}</CurrencyProvider>
}

const allUnitRates = () => Object.fromEntries(CURRENCIES.map((currency) => [currency.code, 1]))

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('CurrencyProvider', () => {
  it('formats a cached EUR conversion as a whole unit with no decimals', () => {
    localStorage.setItem('eg_currency', 'EUR')
    const rates = allUnitRates()
    rates.EUR = 0.93479
    writeRateCache({
      version: 2,
      base: 'USD',
      date: '2026-12-23',
      timestamp: Date.now(),
      rates,
    })
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    const { result } = renderHook(() => useCurrency(), { wrapper })

    expect(result.current.currency.code).toBe('EUR')
    expect(result.current.formatPrice(80)).toBe('€75')
    expect(result.current.formatPrice(80)).not.toContain('.')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('never applies a 1:1 rate with a foreign symbol when the selected rate is missing', async () => {
    localStorage.setItem('eg_currency', 'EUR')
    // A cache missing EUR (for example an interrupted/older snapshot) must
    // fall back to honest USD display, never "€80" for an $80 tour.
    writeRateCache({
      version: 2,
      base: 'USD',
      date: '2026-12-23',
      timestamp: Date.now(),
      rates: { USD: 1 },
    })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const { result } = renderHook(() => useCurrency(), { wrapper })
    expect(result.current.currency.code).toBe('USD')
    expect(result.current.formatPrice(80)).toBe('$80')

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.currency.code).toBe('USD')
    expect(result.current.formatPrice(80)).toBe('$80')
  })

  it('loads Frankfurter rates when no cache exists and caches them', async () => {
    localStorage.setItem('eg_currency', 'EUR')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([
      { date: '2026-12-23', base: 'USD', quote: 'EUR', rate: 0.93479 },
    ]), { status: 200 })))

    const { result } = renderHook(() => useCurrency(), { wrapper })
    await waitFor(() => expect(result.current.formatPrice(80)).toBe('€75'))

    const cached = JSON.parse(localStorage.getItem(RATE_CACHE_KEY) || '{}')
    expect(cached).toMatchObject({ version: 2, base: 'USD', date: '2026-12-23' })
    expect(cached.rates.EUR).toBe(0.93479)
  })
})
