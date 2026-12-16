import type { QueryClient } from '@tanstack/react-query'
import { expeditionTourQueryOptions } from '../hooks/useExpeditionTours'

/**
 * Warm the December combo checkout route + its selected tour data while the
 * Santa transition animation is playing, so the checkout page renders on the
 * very first frame after the overlay unmounts (and falls back to its matched
 * skeleton only if the network is genuinely slow).
 *
 * Every warmup is best-effort: failures are swallowed and the checkout page's
 * own queries/error states take over when navigation happens.
 */

let routePromise: Promise<unknown> | null = null

/** Fetch the lazy combo checkout route chunk (JS + CSS) once. */
export function prefetchComboCheckoutRoute(): Promise<unknown> {
  if (!routePromise) {
    routePromise = import('../pages/december-deals/ComboCheckoutPage').catch((error) => {
      // Let a later attempt retry after a transient chunk-load failure.
      routePromise = null
      throw error
    })
  }
  return routePromise
}

/**
 * Prefetch the checkout chunk and every selected tour's shared detail query.
 * Matches `useExpeditionTour`'s query key/options so the checkout mounts from
 * cache instead of issuing duplicate requests.
 */
export function prefetchComboCheckout(
  queryClient: QueryClient,
  tourIds: readonly string[],
): Promise<void> {
  const ids = Array.from(new Set(tourIds.map((id) => id.trim()).filter(Boolean)))
  const route = prefetchComboCheckoutRoute().catch(() => {
    /* best-effort warmup */
  })
  const tours = ids.map((id) =>
    queryClient.prefetchQuery(expeditionTourQueryOptions(id)).catch(() => {
      /* best-effort warmup */
    }),
  )
  return Promise.all([route, ...tours]).then(() => undefined)
}
