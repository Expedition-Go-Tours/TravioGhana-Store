export interface CurrencyInfo {
  code: string
  symbol: string
  locale: string
  /** Display precision for storefront prices. Converted prices are always whole units. */
  decimals: number
  label: string
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', symbol: '$', locale: 'en-US', decimals: 0, label: 'US Dollar' },
  { code: 'EUR', symbol: '€', locale: 'de-DE', decimals: 0, label: 'Euro' },
  { code: 'GBP', symbol: '£', locale: 'en-GB', decimals: 0, label: 'British Pound' },
  { code: 'JPY', symbol: '¥', locale: 'ja-JP', decimals: 0, label: 'Japanese Yen' },
  { code: 'AUD', symbol: 'A$', locale: 'en-AU', decimals: 0, label: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', locale: 'en-CA', decimals: 0, label: 'Canadian Dollar' },
  { code: 'CHF', symbol: 'CHF', locale: 'de-CH', decimals: 0, label: 'Swiss Franc' },
  { code: 'CNY', symbol: '¥', locale: 'zh-CN', decimals: 0, label: 'Chinese Yuan' },
  { code: 'INR', symbol: '₹', locale: 'en-IN', decimals: 0, label: 'Indian Rupee' },
  { code: 'SGD', symbol: 'S$', locale: 'en-SG', decimals: 0, label: 'Singapore Dollar' },
  { code: 'HKD', symbol: 'HK$', locale: 'en-HK', decimals: 0, label: 'Hong Kong Dollar' },
  { code: 'THB', symbol: '฿', locale: 'en-TH', decimals: 0, label: 'Thai Baht' },
  { code: 'GHS', symbol: '₵', locale: 'en-GH', decimals: 0, label: 'Ghanaian Cedi' },
  { code: 'NGN', symbol: '₦', locale: 'en-NG', decimals: 0, label: 'Nigerian Naira' },
  { code: 'NZD', symbol: 'NZ$', locale: 'en-NZ', decimals: 0, label: 'New Zealand Dollar' },
  { code: 'SEK', symbol: 'kr', locale: 'sv-SE', decimals: 0, label: 'Swedish Krona' },
  { code: 'NOK', symbol: 'kr', locale: 'nb-NO', decimals: 0, label: 'Norwegian Krone' },
  { code: 'DKK', symbol: 'kr', locale: 'da-DK', decimals: 0, label: 'Danish Krone' },
  { code: 'PLN', symbol: 'zł', locale: 'pl-PL', decimals: 0, label: 'Polish Złoty' },
  { code: 'CZK', symbol: 'Kč', locale: 'cs-CZ', decimals: 0, label: 'Czech Koruna' },
  { code: 'HUF', symbol: 'Ft', locale: 'hu-HU', decimals: 0, label: 'Hungarian Forint' },
  { code: 'RON', symbol: 'lei', locale: 'ro-RO', decimals: 0, label: 'Romanian Leu' },
  { code: 'TRY', symbol: '₺', locale: 'tr-TR', decimals: 0, label: 'Turkish Lira' },
  { code: 'KRW', symbol: '₩', locale: 'ko-KR', decimals: 0, label: 'South Korean Won' },
  { code: 'TWD', symbol: 'NT$', locale: 'zh-TW', decimals: 0, label: 'New Taiwan Dollar' },
  { code: 'MYR', symbol: 'RM', locale: 'ms-MY', decimals: 0, label: 'Malaysian Ringgit' },
  { code: 'IDR', symbol: 'Rp', locale: 'id-ID', decimals: 0, label: 'Indonesian Rupiah' },
  { code: 'PHP', symbol: '₱', locale: 'en-PH', decimals: 0, label: 'Philippine Peso' },
  { code: 'VND', symbol: '₫', locale: 'vi-VN', decimals: 0, label: 'Vietnamese Dong' },
  { code: 'MXN', symbol: 'MX$', locale: 'es-MX', decimals: 0, label: 'Mexican Peso' },
  { code: 'BRL', symbol: 'R$', locale: 'pt-BR', decimals: 0, label: 'Brazilian Real' },
  { code: 'AED', symbol: 'AED', locale: 'en-AE', decimals: 0, label: 'UAE Dirham' },
  { code: 'SAR', symbol: 'SAR', locale: 'en-SA', decimals: 0, label: 'Saudi Riyal' },
  { code: 'QAR', symbol: 'QAR', locale: 'en-QA', decimals: 0, label: 'Qatari Riyal' },
  { code: 'ILS', symbol: '₪', locale: 'he-IL', decimals: 0, label: 'Israeli New Shekel' },
  { code: 'ZAR', symbol: 'R', locale: 'en-ZA', decimals: 0, label: 'South African Rand' },
  { code: 'KES', symbol: 'KSh', locale: 'en-KE', decimals: 0, label: 'Kenyan Shilling' },
  { code: 'EGP', symbol: 'E£', locale: 'en-EG', decimals: 0, label: 'Egyptian Pound' },
  { code: 'MAD', symbol: 'MAD', locale: 'en-MA', decimals: 0, label: 'Moroccan Dirham' },
  { code: 'XOF', symbol: 'CFA', locale: 'fr-SN', decimals: 0, label: 'West African CFA Franc' },
]

export const CURRENCY_CODES = CURRENCIES.map((currency) => currency.code)

export const RATE_CACHE_KEY = 'eg_currency_rates'
export const RATE_CACHE_TTL = 12 * 60 * 60 * 1000
const RATE_CACHE_VERSION = 2
export const RATE_API_URL = 'https://api.frankfurter.dev/v2/rates'

export interface RateSnapshot {
  version: number
  base: 'USD'
  date: string
  timestamp: number
  rates: Record<string, number>
}

export function getCurrencyInfo(code: string): CurrencyInfo {
  return CURRENCIES.find((currency) => currency.code === code) ?? CURRENCIES[0]
}

export function isSupportedCurrency(code: string): boolean {
  return CURRENCY_CODES.includes(code)
}

function isPositiveRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function normalizeRates(input: Record<string, unknown>): Record<string, number> {
  const rates: Record<string, number> = { USD: 1 }
  for (const code of CURRENCY_CODES) {
    if (code === 'USD') continue
    const value = input[code]
    if (isPositiveRate(value)) rates[code] = value
  }
  return rates
}

/**
 * Parse Frankfurter v2's `[{ date, base, quote, rate }]` payload.
 * Invalid rows are dropped; a payload without usable quotes returns null.
 */
export function parseFrankfurterRates(payload: unknown): { date: string; rates: Record<string, number> } | null {
  if (!Array.isArray(payload)) return null

  const rawRates: Record<string, number> = { USD: 1 }
  let date = ''

  for (const row of payload) {
    if (!row || typeof row !== 'object') continue
    const entry = row as Record<string, unknown>
    if (typeof entry.base !== 'string' || entry.base.toUpperCase() !== 'USD') continue
    if (typeof entry.quote !== 'string') continue
    const code = entry.quote.toUpperCase()
    if (code === 'USD' || !isSupportedCurrency(code)) continue
    if (!isPositiveRate(entry.rate)) continue
    rawRates[code] = entry.rate
    if (typeof entry.date === 'string' && entry.date > date) date = entry.date
  }

  const rates = normalizeRates(rawRates)
  if (Object.keys(rates).length <= 1) return null
  return { date, rates }
}

export async function fetchLatestRates(fetcher: typeof fetch = fetch): Promise<RateSnapshot> {
  const url = new URL(RATE_API_URL)
  url.searchParams.set('base', 'usd')
  url.searchParams.set('quotes', CURRENCY_CODES.filter((code) => code !== 'USD').join(','))

  const response = await fetcher(url.toString())
  if (!response.ok) throw new Error(`Currency rate request failed (${response.status})`)

  const parsed = parseFrankfurterRates(await response.json())
  if (!parsed) throw new Error('Currency rate response did not contain usable USD rates')

  return {
    version: RATE_CACHE_VERSION,
    base: 'USD',
    date: parsed.date,
    timestamp: Date.now(),
    rates: parsed.rates,
  }
}

export function readRateCache(
  storage: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage,
  now = Date.now(),
): { snapshot: RateSnapshot; stale: boolean } | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(RATE_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<RateSnapshot>
    if (
      parsed.version !== RATE_CACHE_VERSION ||
      parsed.base !== 'USD' ||
      typeof parsed.timestamp !== 'number' ||
      !Number.isFinite(parsed.timestamp) ||
      typeof parsed.date !== 'string' ||
      !parsed.rates ||
      typeof parsed.rates !== 'object'
    ) {
      return null
    }
    const rates = normalizeRates(parsed.rates as Record<string, unknown>)
    if (Object.keys(rates).length <= 1) return null
    return {
      snapshot: { ...parsed, rates } as RateSnapshot,
      stale: now - parsed.timestamp >= RATE_CACHE_TTL,
    }
  } catch {
    return null
  }
}

export function writeRateCache(
  snapshot: RateSnapshot,
  storage: Pick<Storage, 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage,
): void {
  if (!storage) return
  try {
    storage.setItem(RATE_CACHE_KEY, JSON.stringify(snapshot))
  } catch {
    /* storage unavailable or full */
  }
}

/** Whole-unit storefront display: no decimal points in any currency. */
export function formatWholeCurrency(amount: number, info: CurrencyInfo): string {
  const value = Number.isFinite(amount) ? Math.round(amount) : 0
  let formatted: string
  try {
    formatted = value.toLocaleString(info.locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  } catch {
    formatted = value.toLocaleString('en-US', { maximumFractionDigits: 0 })
  }
  const separator = /[A-Za-z]/.test(info.symbol) ? ' ' : ''
  return `${info.symbol}${separator}${formatted}`
}

/** Exact USD charge/payment text. Keeps cents when the amount has them. */
export function formatExactUsd(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
}
