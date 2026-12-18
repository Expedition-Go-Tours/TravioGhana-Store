import type { SpecialOfferData } from '../hooks/useExpeditionTours'
import type { TourCardData } from '../hooks/useExpeditionTours'

/* ─── Campaign constants (mirrors the backend December Deals config) ─── */

export const HERO_TOUR_IDS = [
  'cmt8hjkii00bo646phdiznmrr', // Cape Coast Castle, Elmina Castle & Kakum National Park Tour
  'cmt8ij61a00oc646p0sq1d8xq', // Accra Guided City Tour: Cultural and Historical Experience
  'cmud56vnk00ftqggg0re7h3wn', // Accra: Shai Hills Safari & Akosombo Boat Cruise Day Tour
  'cmt8hizsj00bk646ppg06lw18', // From Accra : Waterfalls, Aburi Gardens & Cocoa Farm Tour
] as const

export const HERO_TOUR_LABELS: Record<string, string> = {
  cmt8hjkii00bo646phdiznmrr: 'Cape Coast & Kakum',
  cmt8ij61a00oc646p0sq1d8xq: 'Accra City Tour',
  cmud56vnk00ftqggg0re7h3wn: 'Shai Hills Safari',
  cmt8hizsj00bk646ppg06lw18: 'Boti Falls & Aburi',
}

const HERO_TOUR_SET: ReadonlySet<string> = new Set(HERO_TOUR_IDS)

/** True when a tour id is one of the four Massive December Deals hero tours. */
export function isHeroTourId(tourId: string | null | undefined): boolean {
  return typeof tourId === 'string' && HERO_TOUR_SET.has(tourId)
}

/** Staggered animation delay for the hero-tour card pulse, or null for other tours. */
export function heroTourPulseDelay(tourId: string | null | undefined): string | null {
  const index = HERO_TOUR_IDS.findIndex((heroId) => heroId === tourId)
  return index >= 0 ? `${index * 0.45}s` : null
}

export type ComboTierKey = 'COMBO' | 'SPECIAL' | 'SUPER_SALE'

export interface ComboTier {
  key: ComboTierKey
  name: string
  description: string
  heroCount: number
  extraCount: number
  discountPct: number
  discountOn: 'none' | 'extra' | 'heroes_total' | 'next_tour'
  /** SUPER_SALE: percent off the next non-hero tour booked with the same email. */
  nextTourDiscountPct?: number
}

export interface DecemberDealsConfig {
  campaign: {
    slug: string
    title: string
    startDate: string
    endDate: string
    active: boolean
  }
  heroTourIds: string[]
  tiers: ComboTier[]
  pickupForWholeCombo: boolean
  checkoutEnabled: boolean
}

export const CAMPAIGN_START = '2026-12-01T00:00:00.000Z'
export const CAMPAIGN_END = '2027-01-10T23:59:59.999Z'

export const DEFAULT_TIERS: ComboTier[] = [
  {
    key: 'COMBO',
    name: 'Combo Deal',
    description: 'Pick any 2 hero tours and book them together at their December Sale prices.',
    heroCount: 2,
    extraCount: 0,
    discountPct: 0,
    discountOn: 'none',
  },
  {
    key: 'SPECIAL',
    name: 'TravioGhana Special',
    description: 'Pick any 3 hero tours and book them at their December Sale prices. Optionally add any other tour operated by Expedition-Go Tours for 1.5% off that fourth tour.',
    heroCount: 3,
    extraCount: 1,
    discountPct: 1.5,
    discountOn: 'extra',
  },
  {
    key: 'SUPER_SALE',
    name: 'TravioGhana Super Sale',
    description:
      'Book all 4 hero tours at December Sale prices and unlock 3% off your next other tour operated by Expedition-Go Tours with the same email, valid until 10 January 2027.',
    heroCount: 4,
    extraCount: 0,
    discountPct: 0,
    discountOn: 'none',
    nextTourDiscountPct: 3,
  },
]

export function campaignActive(now = Date.now(), start = CAMPAIGN_START, end = CAMPAIGN_END): boolean {
  const t = now
  return t >= new Date(start).getTime() && t <= new Date(end).getTime()
}

export function isCampaignLive(
  config: Pick<DecemberDealsConfig, 'campaign'>,
  now = Date.now(),
): boolean {
  return campaignActive(now, config.campaign.startDate, config.campaign.endDate)
}

/**
 * Seasonal decorations (the Santa hat on the TravioGhana logos and the hero
 * tour booking-widget glow) run for the same window as the December campaign.
 * To extend them, change CAMPAIGN_END above (and the backend campaign config
 * too if the December Deals sale itself is being extended).
 */
export function isHolidayDecorLive(now = Date.now()): boolean {
  return campaignActive(now, CAMPAIGN_START, CAMPAIGN_END)
}

export const FALLBACK_DECEMBER_CONFIG: DecemberDealsConfig = {
  campaign: {
    slug: 'december-deals',
    title: 'TravioGhana Massive December Deals',
    startDate: CAMPAIGN_START,
    endDate: CAMPAIGN_END,
    active: true,
  },
  heroTourIds: [...HERO_TOUR_IDS],
  tiers: DEFAULT_TIERS,
  pickupForWholeCombo: true,
  checkoutEnabled: true,
}

/** Merge the backend config with bundled defaults so a partial payload never breaks the page. */
export function normalizeDecemberConfig(input: unknown): DecemberDealsConfig {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<DecemberDealsConfig>
  const campaign = raw.campaign && typeof raw.campaign === 'object' ? raw.campaign : FALLBACK_DECEMBER_CONFIG.campaign
  const heroTourIds = Array.isArray(raw.heroTourIds) && raw.heroTourIds.length > 0
    ? raw.heroTourIds.map(String)
    : FALLBACK_DECEMBER_CONFIG.heroTourIds
  const tiers = Array.isArray(raw.tiers) && raw.tiers.length > 0
    ? raw.tiers.map((tier) => ({ ...tier }))
    : DEFAULT_TIERS
  return {
    campaign: {
      slug: campaign.slug || FALLBACK_DECEMBER_CONFIG.campaign.slug,
      title: campaign.title || FALLBACK_DECEMBER_CONFIG.campaign.title,
      startDate: campaign.startDate || CAMPAIGN_START,
      endDate: campaign.endDate || CAMPAIGN_END,
      active: campaign.active ?? campaignActive(Date.now(), campaign.startDate || CAMPAIGN_START, campaign.endDate || CAMPAIGN_END),
    },
    heroTourIds,
    tiers,
    pickupForWholeCombo: raw.pickupForWholeCombo !== false,
    checkoutEnabled: raw.checkoutEnabled !== false,
  }
}

/* ─── Combo classification & discount preview (mirrors backend) ─── */

export interface ComboClassification {
  ok: boolean
  tier?: ComboTier
  extraTourId?: string
  reason?: string
}

export function classifyComboSelection(
  tourIds: string[],
  config: Pick<DecemberDealsConfig, 'heroTourIds' | 'tiers'> = FALLBACK_DECEMBER_CONFIG,
): ComboClassification {
  const ids = tourIds.filter(Boolean)
  if (ids.length < 2) return { ok: false, reason: 'Choose at least two hero tours to build a combo.' }
  if (ids.length > 4) return { ok: false, reason: 'A combo can include at most four tours.' }
  if (new Set(ids).size !== ids.length) return { ok: false, reason: 'Each tour can only be selected once in a combo.' }

  const heroSet = new Set(config.heroTourIds)
  const heroIds = ids.filter((id) => heroSet.has(id))
  const extraIds = ids.filter((id) => !heroSet.has(id))
  const tierFor = (key: ComboTierKey) => config.tiers.find((t) => t.key === key) || DEFAULT_TIERS.find((t) => t.key === key)!

  if (heroIds.length === 4 && extraIds.length === 0) {
    return { ok: true, tier: tierFor('SUPER_SALE') }
  }
  if (heroIds.length === 3 && extraIds.length <= 1) {
    return {
      ok: true,
      tier: tierFor('SPECIAL'),
      ...(extraIds.length === 1 ? { extraTourId: extraIds[0] } : {}),
    }
  }
  if (heroIds.length === 2 && extraIds.length === 0) {
    return { ok: true, tier: tierFor('COMBO') }
  }
  return { ok: false, reason: 'This selection is not one of the December combo deals.' }
}

export const COMBO_DUPLICATE_DATE_ERROR =
  'Each tour in the combo must be on a different date. You can\'t choose the same date for all packages.'

/**
 * The shared travelers cannot attend two combo tours on the same day.
 * Returns the first duplicated YYYY-MM-DD date, or null when every chosen
 * tour has its own date (or dates are still missing).
 */
export function findDuplicateComboDate(
  tourIds: string[],
  dates: Record<string, string | null | undefined>,
): string | null {
  const seen = new Set<string>()
  for (const tourId of tourIds) {
    const date = dates[tourId]?.slice(0, 10)
    if (!date) continue
    if (seen.has(date)) return date
    seen.add(date)
  }
  return null
}

/* ─── Shareable combo links (`/december-deals?combo=<ids>`) ─── */

export interface ParsedComboSelection {
  heroTourIds: string[]
  extraTourId: string | null
  tourIds: string[]
  classification: ComboClassification
}

/** Order a combo the same way for checkout, the address bar and shared links. */
export function canonicalComboTourIds(
  tourIds: string[],
  config: Pick<DecemberDealsConfig, 'heroTourIds'> = FALLBACK_DECEMBER_CONFIG,
): string[] {
  const selected = new Set(tourIds.filter(Boolean))
  const heroSet = new Set(config.heroTourIds)
  const heroes = config.heroTourIds.filter((id) => selected.has(id))
  const extras = Array.from(selected).filter((id) => !heroSet.has(id))
  return [...heroes, ...extras]
}

/** Encode a valid combo selection for the `combo` query parameter. */
export function encodeComboSelection(
  tourIds: string[],
  config: Pick<DecemberDealsConfig, 'heroTourIds'> = FALLBACK_DECEMBER_CONFIG,
): string {
  return canonicalComboTourIds(tourIds, config).map(encodeURIComponent).join(',')
}

/** Canonical public URL for a combo share link. */
export function buildComboShareUrl(
  tourIds: string[],
  config: Pick<DecemberDealsConfig, 'heroTourIds'> = FALLBACK_DECEMBER_CONFIG,
  origin = 'https://www.travioghana.com',
): string {
  const base = (origin || 'https://www.travioghana.com').replace(/\/+$/, '')
  const url = new URL('/december-deals', base)
  url.searchParams.set('combo', encodeComboSelection(tourIds, config))
  return url.toString()
}

/** Decode up to two URL-encoding layers so double-encoded links (%252C) still parse. */
function decodeComboParam(raw: string): string {
  let value = raw
  for (let i = 0; i < 2; i += 1) {
    if (!/%[0-9a-f]{2}/i.test(value)) break
    try {
      const next = decodeURIComponent(value)
      if (next === value) break
      value = next
    } catch {
      break
    }
  }
  return value
}

/** Parse and validate the `combo` query parameter from a shared builder link. */
export function parseComboSelection(
  raw: string | null | undefined,
  config: Pick<DecemberDealsConfig, 'heroTourIds' | 'tiers'> = FALLBACK_DECEMBER_CONFIG,
): ParsedComboSelection | null {
  if (!raw) return null
  const ids = decodeComboParam(raw)
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  if (ids.length === 0) return null
  if (new Set(ids).size !== ids.length) return null

  const classification = classifyComboSelection(ids, config)
  if (!classification.ok || !classification.tier) return null

  const heroSet = new Set(config.heroTourIds)
  const heroTourIds = config.heroTourIds.filter((id) => ids.includes(id) && heroSet.has(id))
  const extraTourId = classification.extraTourId ?? null
  return {
    heroTourIds,
    extraTourId,
    tourIds: extraTourId ? [...heroTourIds, extraTourId] : heroTourIds,
    classification,
  }
}

export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

function toCents(amount: number): number {
  return Math.round(Number(amount || 0) * 100)
}

export interface ComboDiscountResult {
  discount: number
  shares: Record<string, number>
}

/** Extra combo discount per tour in dollars — exact integer-cent allocation like the backend. */
export function computeComboDiscountPreview(
  classification: ComboClassification,
  pricedItems: Array<{ tourId: string; afterOfferTotal: number }>,
): ComboDiscountResult {
  const shares: Record<string, number> = Object.fromEntries(pricedItems.map((i) => [i.tourId, 0]))
  if (!classification.ok || !classification.tier) return { discount: 0, shares }
  const tier = classification.tier

  // SUPER_SALE discounts the four hero tours by 0%: its benefit is the
  // email-bound 3% reward on the customer's next non-hero tour (issued by the
  // backend when the paid group settles).
  if (tier.key === 'COMBO' || tier.key === 'SUPER_SALE' || tier.discountPct <= 0) {
    return { discount: 0, shares }
  }

  if (tier.key === 'SPECIAL') {
    const extra = pricedItems.find((item) => item.tourId === classification.extraTourId)
    if (!extra) return { discount: 0, shares }
    const discountCents = Math.round((toCents(extra.afterOfferTotal) * tier.discountPct) / 100)
    shares[extra.tourId] = discountCents / 100
    return { discount: discountCents / 100, shares }
  }

  return { discount: 0, shares }
}

/* ─── Card price helpers for the landing-page combo preview ─── */

function isOfferActive(offer: SpecialOfferData, now = Date.now()): boolean {
  if (!offer || typeof offer !== 'object') return false
  if (offer.startDate && now < new Date(offer.startDate).getTime()) return false
  if (offer.endDate) {
    const end = new Date(offer.endDate).getTime()
    if (!Number.isFinite(end) || end <= now) return false
  }
  return true
}

export function bestActiveOfferDiscount(offers: SpecialOfferData[] | undefined, basePrice: number, now = Date.now()): number {
  if (!Array.isArray(offers) || basePrice <= 0) return 0
  let best = 0
  for (const offer of offers) {
    if (!isOfferActive(offer, now)) continue
    let amount = 0
    if (offer.discountType === 'FIXED_AMOUNT' && offer.fixedDiscountValue != null) {
      amount = Math.min(offer.fixedDiscountValue, basePrice)
    } else if (offer.discountPercentage != null) {
      amount = (basePrice * offer.discountPercentage) / 100
    }
    if (amount > best) best = amount
  }
  return round2(Math.min(best, basePrice))
}

export function cardPriceValue(card: Pick<TourCardData, 'priceValue' | 'price'>): number {
  if (typeof card.priceValue === 'number' && Number.isFinite(card.priceValue) && card.priceValue > 0) return card.priceValue
  const parsed = Number(String(card.price || '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

export interface DealPriceSummary {
  original: number
  saleDiscount: number
  afterOffer: number
  hasOffer: boolean
}

export function dealPriceSummary(card: Pick<TourCardData, 'priceValue' | 'price' | 'specialOffers'>): DealPriceSummary {
  const original = cardPriceValue(card)
  const saleDiscount = bestActiveOfferDiscount(card.specialOffers, original)
  return {
    original,
    saleDiscount,
    afterOffer: Math.max(0, round2(original - saleDiscount)),
    hasOffer: saleDiscount > 0,
  }
}

export interface DealRewardPriceSummary extends DealPriceSummary {
  rewardPercent: number
  rewardDiscount: number
  afterReward: number
}

/**
 * Super Sale next-tour reward preview: percent off a non-hero tour's current
 * after-offer price, calculated in integer cents to match the backend
 * applySuperSaleRewardToPricing calculation.
 */
export function dealRewardPriceSummary(
  card: Pick<TourCardData, 'priceValue' | 'price' | 'specialOffers'>,
  rewardPercent = 3,
): DealRewardPriceSummary {
  const base = dealPriceSummary(card)
  const parsedPercent = Number(rewardPercent)
  const percent = Number.isFinite(parsedPercent) ? Math.max(0, parsedPercent) : 0
  const baseCents = Math.round(base.afterOffer * 100)
  const discountCents = Math.min(baseCents, Math.round((baseCents * percent) / 100))
  return {
    ...base,
    rewardPercent: percent,
    rewardDiscount: discountCents / 100,
    afterReward: Math.max(0, (baseCents - discountCents) / 100),
  }
}

const usdFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatUsd(amount: number): string {
  return usdFormatter.format(Number.isFinite(amount) ? amount : 0)
}

/** YYYY-MM-DD for a local Date (calendar dates, never UTC-shifted). */
export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
