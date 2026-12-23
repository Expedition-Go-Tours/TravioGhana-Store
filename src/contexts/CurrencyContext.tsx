import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import {
  CURRENCIES,
  CURRENCY_CODES,
  formatWholeCurrency,
  fetchLatestRates,
  getCurrencyInfo,
  isSupportedCurrency,
  readRateCache,
  writeRateCache,
  type CurrencyInfo,
  type RateSnapshot,
} from '../lib/currency'

export type { CurrencyInfo } from '../lib/currency'

/** @deprecated Use CURRENCIES from lib/currency; kept as the picker-facing alias. */
export const availableCurrencies: CurrencyInfo[] = CURRENCIES

const STORAGE_KEY = 'eg_currency'
const USD_ONLY_RATES: Record<string, number> = { USD: 1 }

interface CurrencyContextValue {
  currency: CurrencyInfo
  setCurrency: (code: string) => void
  convertPrice: (usdPrice: number) => number
  formatPrice: (usdPrice: number) => string
  loading: boolean
  /** Date of the latest provider observation (YYYY-MM-DD), when available. */
  ratesUpdatedAt: string | null
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null)

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currencyCode, setCurrencyCode] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) || 'USD'
      return isSupportedCurrency(stored) ? stored : 'USD'
    } catch {
      return 'USD'
    }
  })

  const [rateState, setRateState] = useState<{ snapshot: RateSnapshot | null; loading: boolean }>(() => {
    const cached = readRateCache()
    const hasEveryRate = cached
      ? CURRENCY_CODES.every((code) => code === 'USD' || cached.snapshot.rates[code] != null)
      : false
    return {
      snapshot: cached?.snapshot ?? null,
      loading: !cached || cached.stale || !hasEveryRate,
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, currencyCode)
    } catch { /* noop */ }
  }, [currencyCode])

  useEffect(() => {
    let cancelled = false

    const cached = readRateCache()
    const hasEveryRate = cached
      ? CURRENCY_CODES.every((code) => code === 'USD' || cached.snapshot.rates[code] != null)
      : false

    if (cached && !cached.stale && hasEveryRate) {
      return
    }

    async function loadRates() {
      try {
        const snapshot = await fetchLatestRates()
        if (cancelled) return
        writeRateCache(snapshot)
        setRateState({ snapshot, loading: false })
      } catch {
        // Keep the last valid cached snapshot when one exists. Without one,
        // prices stay in USD rather than applying a 1:1 rate to a foreign symbol.
        if (!cancelled) setRateState((previous) => ({ ...previous, loading: false }))
      }
    }

    void loadRates()
    return () => { cancelled = true }
  }, [])

  const rates = rateState.snapshot?.rates ?? USD_ONLY_RATES
  const selectedCurrency = getCurrencyInfo(currencyCode)
  const hasSelectedRate = currencyCode === 'USD' || rates[currencyCode] != null
  const displayCurrency = hasSelectedRate ? selectedCurrency : getCurrencyInfo('USD')

  const convertPrice = useCallback(
    (usdPrice: number) => {
      const rate = currencyCode === 'USD' ? 1 : rates[currencyCode]
      return usdPrice * (rate ?? 1)
    },
    [currencyCode, rates],
  )

  const formatPrice = useCallback(
    (usdPrice: number) => {
      const rate = currencyCode === 'USD' ? 1 : rates[currencyCode]
      if (rate == null) return formatWholeCurrency(usdPrice, getCurrencyInfo('USD'))
      return formatWholeCurrency(usdPrice * rate, getCurrencyInfo(currencyCode))
    },
    [currencyCode, rates],
  )

  const setCurrency = useCallback((code: string) => {
    if (isSupportedCurrency(code)) setCurrencyCode(code)
  }, [])

  return (
    <CurrencyContext.Provider
      value={{
        currency: displayCurrency,
        setCurrency,
        convertPrice,
        formatPrice,
        loading: rateState.loading,
        ratesUpdatedAt: rateState.snapshot?.date ?? null,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext)
  if (!ctx) throw new Error('useCurrency must be used within CurrencyProvider')
  return ctx
}
