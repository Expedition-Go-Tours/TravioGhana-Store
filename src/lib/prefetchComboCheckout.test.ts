import { describe, it, expect, vi } from 'vitest'
import { prefetchComboCheckout } from './prefetchComboCheckout'

vi.mock('../pages/december-deals/ComboCheckoutPage', () => ({
  default: () => null,
}))

describe('prefetchComboCheckout', () => {
  it('prefetches each selected tour with the shared checkout query key, deduped and trimmed', async () => {
    const prefetchQuery = vi.fn().mockResolvedValue(undefined)
    await prefetchComboCheckout({ prefetchQuery } as never, ['tour-a', ' tour-a ', '', 'tour-b'])

    expect(prefetchQuery).toHaveBeenCalledTimes(2)
    expect(prefetchQuery.mock.calls.map((call) => call[0].queryKey)).toEqual([
      ['expedition', 'tour', 'tour-a'],
      ['expedition', 'tour', 'tour-b'],
    ])
    // Same freshness contract as useExpeditionTour so checkout mounts from cache.
    expect(prefetchQuery.mock.calls[0][0].staleTime).toBe(60_000)
    expect(typeof prefetchQuery.mock.calls[0][0].queryFn).toBe('function')
  })

  it('swallows prefetch failures so warmup can never break navigation', async () => {
    const prefetchQuery = vi.fn().mockRejectedValue(new Error('offline'))
    await expect(prefetchComboCheckout({ prefetchQuery } as never, ['tour-a'])).resolves.toBeUndefined()
  })
})
