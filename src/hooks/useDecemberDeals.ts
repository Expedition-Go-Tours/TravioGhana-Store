import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'
import {
  useAllExpeditionTours,
  mapRawTourToListing,
  mapSpecialOffers,
  type TourCardData,
} from './useExpeditionTours'
import {
  FALLBACK_DECEMBER_CONFIG,
  normalizeDecemberConfig,
  type ComboTier,
  type DecemberDealsConfig,
} from '../lib/decemberDeals'

async function fetchTourSummary(id: string): Promise<TourCardData> {
  const res = await fetchWithAuth(`/tours/${encodeURIComponent(id)}`)
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
  const raw = payload.data?.tour ?? payload.tour ?? payload
  return {
    ...mapRawTourToListing(raw),
    specialOffers: mapSpecialOffers(raw),
  }
}

export function useDecemberDealsConfig() {
  const query = useQuery<DecemberDealsConfig>({
    queryKey: ['december-deals', 'config'],
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async () => {
      const res = await fetchWithAuth('/travioghana/deals/december')
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return normalizeDecemberConfig(payload.data ?? payload)
    },
  })
  return {
    config: query.data ?? FALLBACK_DECEMBER_CONFIG,
    isFallback: !query.data,
    isLoading: query.isLoading,
  }
}

/** The four hero tours, in the campaign config's order, with live offers. */
export function useDecemberHeroTours(heroTourIds: string[]) {
  const results = useQueries({
    queries: heroTourIds.map((id) => ({
      queryKey: ['december-deals', 'tour-summary', id],
      enabled: !!id,
      staleTime: 60_000,
      queryFn: () => fetchTourSummary(id),
    })),
  })
  const byId = new Map<string, TourCardData>()
  results.forEach((result, index) => {
    if (result.data) byId.set(heroTourIds[index], result.data)
  })
  return {
    tours: heroTourIds.map((id) => byId.get(id)).filter((card): card is TourCardData => Boolean(card)),
    isLoading: results.some((result) => result.isLoading),
  }
}

export function useDecemberTourSummary(tourId: string | null | undefined) {
  const query = useQuery<TourCardData>({
    queryKey: ['december-deals', 'tour-summary', tourId],
    enabled: !!tourId,
    staleTime: 60_000,
    retry: 1,
    queryFn: () => fetchTourSummary(tourId as string),
  })
  return { card: query.data ?? null, isLoading: query.isLoading }
}

/**
 * Full active TravioGhana catalogue for the "choose your fourth tour" picker.
 * Reuses the same paginated `/travioghana/tours` loader + enrichment as the
 * All Tours page so every active non-hero tour is selectable (limit is capped
 * at 50 per request, so a single request would silently omit tours).
 */
export function useDecemberCatalogue() {
  const query = useAllExpeditionTours()
  return {
    ...query,
    data: query.data?.tours,
  }
}

/* ─── Combo checkout API ─── */

export interface ComboCheckoutItemInput {
  tourId: string
  travelDate: string
  selectedTime?: string | null
  optionId?: string | null
  travelers: Record<string, number | string | boolean | { name: string; ageGroup: string }[] | undefined>
}

export interface ComboTotals {
  currency: string
  subtotal: number
  saleDiscount: number
  discount: number
  comboDiscount: number
  total: number
}

export interface ComboCalculatedItem {
  tourId: string
  title: string
  slug: string | null
  coverPhoto: string | null
  location: string
  travelDate: string
  selectedTime: string | null
  optionId: string | null
  optionTitle: string | null
  travelers: Record<string, unknown>
  requiresPickup: boolean
  pricing: {
    currency: string
    subtotal: number
    saleDiscount: number
    discount: number
    afterOffer: number
    comboDiscount: number
    total: number
  }
}

export interface ComboCalculateResult {
  tier: ComboTier
  items: ComboCalculatedItem[]
  totals: ComboTotals
}

export interface ComboPickupInput {
  /** Deferred choice: the customer will add their pickup location after booking. */
  pickupLater?: boolean
  address?: { name: string; address: string; lat: number; lng: number }
  areaName?: string
  skipValidation?: boolean
}

export interface ComboConfirmInput {
  items: ComboCheckoutItemInput[]
  pickup?: ComboPickupInput
  paymentProvider?: 'stripe' | 'paypal'
  leadTraveler: { name: string; email: string; phone: string }
  specialRequests?: string
  gaClientId?: string
  gaSessionId?: string
  analyticsConsent?: boolean
}

export interface ComboConfirmResult {
  tier: ComboTier
  totals: ComboTotals
  payment: {
    provider: 'stripe' | 'paypal'
    groupId: string
    draftIds?: string[]
    paymentIntentId?: string | null
    clientSecret?: string | null
    orderId?: string
    approvalUrl?: string
    amount: number
    currency: string
    expiresAt: string
    guestToken?: string
  }
}

export function useCalculateCombo() {
  return useMutation({
    mutationFn: async (items: ComboCheckoutItemInput[]): Promise<ComboCalculateResult> => {
      const res = await fetchWithAuth('/travioghana/checkout/combo/calculate', {
        method: 'POST',
        body: JSON.stringify({ items }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return (payload.data ?? payload) as ComboCalculateResult
    },
  })
}

/** Live server quote for the combo checkout form (auto-refetches on selection change). */
export function useComboQuote(items: ComboCheckoutItemInput[], enabled: boolean) {
  return useQuery<ComboCalculateResult>({
    queryKey: ['december-deals', 'combo-quote', JSON.stringify(items)],
    enabled,
    staleTime: 15_000,
    retry: 0,
    queryFn: async () => {
      const res = await fetchWithAuth('/travioghana/checkout/combo/calculate', {
        method: 'POST',
        body: JSON.stringify({ items }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return (payload.data ?? payload) as ComboCalculateResult
    },
  })
}

export function useConfirmCombo() {
  return useMutation({
    mutationFn: async (input: ComboConfirmInput): Promise<ComboConfirmResult> => {
      const res = await fetchWithAuth('/travioghana/checkout/combo/confirm', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return (payload.data ?? payload) as ComboConfirmResult
    },
  })
}

export interface ComboPaymentIntentResult {
  provider: 'stripe'
  groupId: string
  paymentIntentId: string
  clientSecret: string
  amount?: number
  currency?: string
}

/**
 * Create or reuse the single Stripe PaymentIntent for a HOLDING combo group.
 * Called only when the customer clicks the final Pay button so merely reaching
 * the payment step (or clicking "Continue to payment") never hits Stripe.
 */
export function useCreateComboPaymentIntent() {
  return useMutation({
    mutationFn: async (groupId: string): Promise<ComboPaymentIntentResult> => {
      const res = await fetchWithAuth(
        `/travioghana/checkout/combo/${encodeURIComponent(groupId)}/payment-intent`,
        {
          method: 'POST',
          body: JSON.stringify({}),
        },
      )
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return (payload.data ?? payload) as ComboPaymentIntentResult
    },
  })
}

export interface ComboGroupItem {
  tourId: string
  title: string | null
  slug: string | null
  coverPhoto: string | null
  location: string
  travelDate: string
  selectedTime: string | null
  optionId: string | null
  optionTitle: string | null
  travelers: Record<string, unknown>
  pricing: {
    currency: string
    subtotal: number | null
    saleDiscount: number
    comboDiscount: number
    total: number | null
  }
}

export interface ComboGroupBooking {
  id: string
  bookingNumber: string
  tourId: string
  title: string | null
  slug: string | null
  coverPhoto: string | null
  travelDate: string
  selectedTime: string | null
  status: string
  total: number
  currency: string
  travelers: Record<string, unknown>
}

export interface ComboGroup {
  id: string
  status: 'HOLDING' | 'PAID' | 'EXPIRED' | 'REFUNDED' | string
  tier: string | null
  paymentProvider?: 'STRIPE' | 'PAYPAL' | string
  /** True when the Stripe PaymentIntent will attach the saved customer. */
  savePaymentMethod?: boolean
  pickup: ComboPickupInput | null
  currency: string
  pricing: { subtotal: number; discounts: number; comboDiscount: number; total: number }
  leadTraveler: { name?: string | null; email?: string | null; phone?: string | null } | null
  expiresAt: string
  createdAt: string
  items: ComboGroupItem[]
  bookings: ComboGroupBooking[]
  payment: {
    provider: 'stripe' | 'paypal' | string
    paymentIntentId?: string | null
    clientSecret?: string | null
    paypalOrderId?: string | null
  } | null
}

export function useComboGroup(groupId: string | null | undefined, opts: { poll?: boolean } = {}) {
  const poll = opts.poll === true
  return useQuery<ComboGroup>({
    queryKey: ['december-deals', 'group', groupId],
    enabled: !!groupId,
    staleTime: 0,
    retry: 1,
    refetchInterval: (query) => {
      const group = query.state.data
      return poll && group?.status === 'HOLDING' ? 1500 : false
    },
    queryFn: async () => {
      const res = await fetchWithAuth(`/travioghana/checkout/combo/${encodeURIComponent(groupId as string)}`)
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return ((payload.data ?? payload).group ?? null) as ComboGroup
    },
  })
}

export interface ComboPaypalApprovalResult {
  status: 'HOLDING' | 'PAID' | 'EXPIRED' | 'REFUNDED'
  orderStatus: string | null
  approvalUrl: string | null
  groupId: string
  summary?: { tier: string | null; amount: number; currency: string; expiresAt: string | null } | null
}

export function useComboPaypalApproval(groupId: string | null | undefined) {
  return useQuery<ComboPaypalApprovalResult>({
    queryKey: ['december-deals', 'combo-paypal-approval', groupId],
    enabled: !!groupId,
    staleTime: 0,
    retry: 1,
    queryFn: async () => {
      const res = await fetchWithAuth(
        `/travioghana/checkout/combo/paypal/approval/${encodeURIComponent(groupId!)}`,
      )
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return (payload.data ?? payload) as ComboPaypalApprovalResult
    },
  })
}

export interface ComboPaypalCaptureResult {
  status: 'PAID' | 'PROCESSING'
  groupId?: string
  orderId?: string
  message?: string
}

export function useCaptureComboPaypal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { orderId: string; groupId?: string }): Promise<ComboPaypalCaptureResult> => {
      const res = await fetchWithAuth('/travioghana/checkout/combo/paypal/capture', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return (payload.data ?? payload) as ComboPaypalCaptureResult
    },
    onSuccess: (_data, input) => {
      if (!input.groupId) return
      queryClient.invalidateQueries({ queryKey: ['december-deals', 'group', input.groupId] })
      queryClient.invalidateQueries({ queryKey: ['december-deals', 'combo-paypal-approval', input.groupId] })
    },
  })
}

export function useReleaseComboGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (groupId: string) => {
      const res = await fetchWithAuth(`/travioghana/checkout/combo/${encodeURIComponent(groupId)}/release`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.message || `Request failed (${res.status})`)
      return payload.data
    },
    onSuccess: (_data, groupId) => {
      queryClient.invalidateQueries({ queryKey: ['december-deals', 'group', groupId] })
    },
  })
}
