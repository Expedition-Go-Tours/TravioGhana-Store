import { fetchWithAuth } from '../lib/api'

/** Customer-facing special offer, projected by GET /tours/:id (the backend
    already filters to ACTIVE offers whose date window includes today).
    Mirrors the supplier's offer builder (TravioAfrica-Supplier special-offers):
    every term the customer-facing promo flow needs — the promo code, the
    offer's valid weekdays, capacity, thresholds and stackability. */
export interface SpecialOfferData {
  id: string
  name: string
  offerType: 'LIMITED_TIME' | 'EARLY_BIRD' | 'LAST_MINUTE'
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT'
  discountPercentage: number | null
  fixedDiscountValue: number | null
  startDate: string | null
  endDate: string | null
  /** The code customers must enter to redeem this offer (null when the offer
      auto-applies without a code). */
  promoCode: string | null
  /** ALL_DAYS or SPECIFIC_WEEKDAYS — which days of the week the offer applies. */
  timeSlotMode: 'ALL_DAYS' | 'SPECIFIC_WEEKDAYS'
  /** Lowercase weekday names the offer is valid on when timeSlotMode is
      SPECIFIC_WEEKDAYS (e.g. ['monday', 'friday']). */
  specificWeekdays: string[]
  capacityType: 'UNLIMITED' | 'CAPPED'
  maxSpots: number | null
  /** How many traveler slots have already redeemed the offer (CAPPED only). */
  spotsSold: number | null
  minQuantity: number | null
  minSpendAmount: number | null
  maxRedemptionsPerCustomer: number | null
  stackable: boolean
  earlyBirdAdvanceDays: number | null
  lastMinuteWindowHours: number | null
  /** Tours/options this offer is scoped to (for display). */
  targets: { tourId: string; tourOptionKey: string | null; tourOptionLabel: string | null }[]
}

export function mapSpecialOffers(rawTour: any): SpecialOfferData[] | undefined {
  const offers = rawTour?.specialOffers
  if (!Array.isArray(offers) || offers.length === 0) return undefined
  return offers
    .filter((o: any) => o && typeof o === 'object')
    .map((o: any) => ({
      id: o.id,
      name: o.name || '',
      offerType: o.offerType,
      discountType: o.discountType,
      discountPercentage: o.discountPercentage != null ? Number(o.discountPercentage) : null,
      fixedDiscountValue: o.fixedDiscountValue != null ? Number(o.fixedDiscountValue) : null,
      startDate: o.startDate || null,
      endDate: o.endDate || null,
      promoCode: o.promoCode || null,
      timeSlotMode: o.timeSlotMode === 'SPECIFIC_WEEKDAYS' ? 'SPECIFIC_WEEKDAYS' : 'ALL_DAYS',
      specificWeekdays: Array.isArray(o.specificWeekdays) ? o.specificWeekdays : [],
      capacityType: o.capacityType === 'CAPPED' ? 'CAPPED' : 'UNLIMITED',
      maxSpots: o.maxSpots != null ? Number(o.maxSpots) : null,
      spotsSold: o.spotsSold != null ? Number(o.spotsSold) : null,
      minQuantity: o.minQuantity != null ? Number(o.minQuantity) : null,
      minSpendAmount: o.minSpendAmount != null ? Number(o.minSpendAmount) : null,
      maxRedemptionsPerCustomer: o.maxRedemptionsPerCustomer != null ? Number(o.maxRedemptionsPerCustomer) : null,
      stackable: o.stackable === true,
      earlyBirdAdvanceDays: o.earlyBirdAdvanceDays != null ? Number(o.earlyBirdAdvanceDays) : null,
      lastMinuteWindowHours: o.lastMinuteWindowHours != null ? Number(o.lastMinuteWindowHours) : null,
      targets: Array.isArray(o.targets)
        ? o.targets.map((t: any) => ({
            tourId: t.tourId,
            tourOptionKey: t.tourOptionKey ?? null,
            tourOptionLabel: t.tourOptionLabel ?? null,
          }))
        : [],
    }))
}

/**
 * Live offers keyed by tour id, fetched from the dedicated offers endpoint.
 *
 * Several card rails are built from listing endpoints that don't project
 * specialOffers — most visibly the tour-detail "Similar Experiences" rail,
 * whose rows showed the full price (e.g. Shai Hills at $80) while the same
 * tour advertised its live offer at $70 everywhere else. The dedicated
 * /homepage/offers payload already carries every active offer, so fetch it
 * once per page load and merge it onto those cards by tour id.
 *
 * The promise is cached so every rail shares one request.
 */
let offersByIdPromise: Promise<Map<string, SpecialOfferData[]>> | null = null

function getOffersByIdMap(): Promise<Map<string, SpecialOfferData[]>> {
  if (!offersByIdPromise) {
    offersByIdPromise = (async () => {
      try {
        const res = await fetchWithAuth('/homepage/offers?limit=100')
        if (!res.ok) return new Map()
        const payload = await res.json().catch(() => ({}))
        const tours: any[] = payload.data?.tours ?? payload.tours ?? []
        const map = new Map<string, SpecialOfferData[]>()
        for (const t of tours) {
          const offers = mapSpecialOffers(t)
          if (offers?.length) map.set(String(t.id), offers)
        }
        return map
      } catch {
        return new Map()
      }
    })()
  }
  return offersByIdPromise
}

/** Attach live offers to cards whose listing payload didn't carry them. */
export function applyOffersById<T extends { id: string }>(
  tours: T[],
  byId: Map<string, SpecialOfferData[]>,
): T[] {
  if (!tours || tours.length === 0 || byId.size === 0) return tours
  return tours.map((t) => {
    const offers = byId.get(String(t.id))
    return offers ? { ...t, specialOffers: offers } : t
  })
}

/** Fetch the live offers list once and merge it onto the given cards. */
export async function mergeOffersIntoTours<T extends { id: string }>(tours: T[]): Promise<T[]> {
  if (!tours || tours.length === 0) return tours
  return applyOffersById(tours, await getOffersByIdMap())
}
