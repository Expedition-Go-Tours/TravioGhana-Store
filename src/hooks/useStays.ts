import { useMemo } from 'react'
import { STAYS, STAYS_BY_SLUG, type Stay } from '../data/stays'
import { filterStays, type StayFilters } from '../lib/staysScope'

/**
 * Catalogue hook for the Stays vertical.
 *
 * The reference ships a fixed catalogue, so this resolves synchronously. The
 * signature (filters in, stays out) is deliberately the same shape a live
 * catalogue query will have, keeping the page and cards independent of where
 * the inventory comes from.
 */
export function useStays(filters: StayFilters = {}): Stay[] {
  return useMemo(() => filterStays(filters), [filters])
}

export function useStay(slug: string | undefined): Stay | undefined {
  return slug ? STAYS_BY_SLUG.get(slug) : undefined
}

export { STAYS }
