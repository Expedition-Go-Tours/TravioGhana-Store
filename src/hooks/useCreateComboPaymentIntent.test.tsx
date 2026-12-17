import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fetchWithAuth } from '../lib/api'
import { useCreateComboPaymentIntent } from './useDecemberDeals'

vi.mock('../lib/api', () => ({
  fetchWithAuth: vi.fn(),
}))

const mockFetchWithAuth = vi.mocked(fetchWithAuth)

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('useCreateComboPaymentIntent', () => {
  beforeEach(() => {
    mockFetchWithAuth.mockReset()
  })

  it('posts to the combo payment-intent endpoint only when invoked', async () => {
    mockFetchWithAuth.mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'success',
        data: {
          provider: 'stripe',
          groupId: 'group-1',
          paymentIntentId: 'pi_123',
          clientSecret: 'cs_123',
        },
      }),
    } as never)

    const { result } = renderHook(() => useCreateComboPaymentIntent(), { wrapper })
    // Nothing is requested on mount/render.
    expect(mockFetchWithAuth).not.toHaveBeenCalled()

    let output: unknown
    await act(async () => {
      output = await result.current.mutateAsync('group-1')
    })

    expect(mockFetchWithAuth).toHaveBeenCalledTimes(1)
    expect(mockFetchWithAuth).toHaveBeenCalledWith(
      '/travioghana/checkout/combo/group-1/payment-intent',
      { method: 'POST', body: JSON.stringify({}) },
    )
    await waitFor(() => expect(output).toMatchObject({ clientSecret: 'cs_123' }))
  })

  it('throws the server message when intent creation fails', async () => {
    mockFetchWithAuth.mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ message: 'Your hold has expired.' }),
    } as never)

    const { result } = renderHook(() => useCreateComboPaymentIntent(), { wrapper })
    await expect(result.current.mutateAsync('group-1')).rejects.toThrow('Your hold has expired.')
  })
})
