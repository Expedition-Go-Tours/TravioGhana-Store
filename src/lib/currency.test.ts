import { describe, expect, it, vi } from 'vitest'
import {
  CURRENCIES,
  CURRENCY_CODES,
  RATE_CACHE_KEY,
  RATE_CACHE_TTL,
  fetchLatestRates,
  formatExactUsd,
  formatWholeCurrency,
  getCurrencyInfo,
  parseFrankfurterRates,
  readRateCache,
  writeRateCache,
  type RateSnapshot,
} from './currency'

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
  }
}

describe('currency catalog', () => {
  it('offers 40 unique currencies, each with a visible symbol', () => {
    expect(CURRENCIES).toHaveLength(40)
    expect(new Set(CURRENCY_CODES).size).toBe(40)
    for (const currency of CURRENCIES) {
      expect(currency.symbol.trim(), `${currency.code} needs a symbol`).not.toBe('')
      expect(currency.decimals).toBe(0)
      expect(Number.isInteger(new Intl.NumberFormat('en', { style: 'currency', currency: currency.code }).resolvedOptions().maximumFractionDigits)).toBe(true)
    }
    expect(getCurrencyInfo('USD').symbol).toBe('$')
    expect(getCurrencyInfo('GHS').symbol).toBe('₵')
    expect(getCurrencyInfo('AUD').symbol).toBe('A$')
    expect(getCurrencyInfo('XOF').symbol).toBe('CFA')
  })
})

describe('rate parsing and caching', () => {
  it('parses Frankfurter v2 rows, keeps supported positive USD quotes and drops junk', () => {
    const parsed = parseFrankfurterRates([
      { date: '2026-12-23', base: 'USD', quote: 'EUR', rate: 0.93479 },
      { date: '2026-12-23', base: 'USD', quote: 'GHS', rate: 11.9126 },
      { date: '2026-12-23', base: 'usd', quote: 'aud', rate: 1.5 },
      { date: '2026-12-23', base: 'EUR', quote: 'GBP', rate: 0.85 },
      { date: '2026-12-23', base: 'USD', quote: 'EUR', rate: -1 },
      { date: '2026-12-23', base: 'USD', quote: 'BTC', rate: 1 },
    ])

    expect(parsed?.date).toBe('2026-12-23')
    expect(parsed?.rates).toMatchObject({ USD: 1, EUR: 0.93479, GHS: 11.9126, AUD: 1.5 })
    expect(parsed?.rates.GBP).toBeUndefined()
    expect(parsed?.rates.BTC).toBeUndefined()
    expect(parseFrankfurterRates({ rates: {} })).toBeNull()
    expect(parseFrankfurterRates([])).toBeNull()
  })

  it('fetches the provider once with our explicit quote list and applies the 12-hour cache', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify([
      { date: '2026-12-23', base: 'USD', quote: 'EUR', rate: 0.93 },
      { date: '2026-12-23', base: 'USD', quote: 'GHS', rate: 12 },
    ]), { status: 200 })) as unknown as typeof fetch

    const snapshot = await fetchLatestRates(fetcher)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher).toHaveBeenCalledWith(expect.stringContaining('https://api.frankfurter.dev/v2/rates?base=usd&quotes='))
    expect(snapshot).toMatchObject({ version: 2, base: 'USD', date: '2026-12-23' })
    expect(snapshot.rates).toMatchObject({ USD: 1, EUR: 0.93, GHS: 12 })

    const storage = memoryStorage()
    writeRateCache(snapshot, storage)
    expect(JSON.parse(storage.getItem(RATE_CACHE_KEY) || '{}')).toMatchObject({ version: 2, base: 'USD' })

    const fresh = readRateCache(storage, snapshot.timestamp + RATE_CACHE_TTL - 1)
    expect(fresh?.stale).toBe(false)
    const stale = readRateCache(storage, snapshot.timestamp + RATE_CACHE_TTL)
    expect(stale?.stale).toBe(true)
  })

  it('rejects old cache shapes instead of trusting stale open.er-api data', () => {
    const storage = memoryStorage()
    const legacy = { rates: { USD: 1, GHS: 15.5 }, timestamp: Date.now() } as unknown as RateSnapshot
    storage.setItem(RATE_CACHE_KEY, JSON.stringify(legacy))
    expect(readRateCache(storage)).toBeNull()
  })
})

describe('price formatting', () => {
  it('rounds converted prices to whole units with no decimal points', () => {
    expect(formatWholeCurrency(80 * 0.93479, getCurrencyInfo('EUR'))).toBe('€75')
    expect(formatWholeCurrency(80 * 11.9126, getCurrencyInfo('GHS'))).toBe('₵953')
    expect(formatWholeCurrency(80 * 161.74, getCurrencyInfo('JPY'))).toBe('¥12,939')
    expect(formatWholeCurrency(1000, getCurrencyInfo('CHF'))).toBe("CHF 1'000")
    expect(formatWholeCurrency(74.82, getCurrencyInfo('EUR'))).not.toMatch(/[.,]\d/)
  })

  it('keeps cents on the exact USD charge', () => {
    expect(formatExactUsd(95.2)).toBe('$95.20')
    expect(formatExactUsd(80)).toBe('$80.00')
  })
})
