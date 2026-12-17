import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  getAuthToken: vi.fn<() => Promise<string | null>>(async () => null),
  refreshAuthToken: vi.fn<() => Promise<string | null>>(async () => null),
  getApiBaseUrl: vi.fn(() => 'https://api.travioghana.com/api'),
}))

vi.mock('./auth', () => auth)

import { joinWaitlist, leaveWaitlist } from './storefrontExtras'

const fetchMock = vi.fn()

function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 201 : 400,
    json: async () => body,
  } as unknown as Response
}

describe('waitlist requests', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    auth.getAuthToken.mockReset()
    auth.getAuthToken.mockResolvedValue(null)
    vi.stubGlobal('fetch', fetchMock)
  })

  it('posts to the configured API base, never the storefront origin', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ status: 'success', data: { alreadyJoined: false, email: 'ada@example.com' } })
    )

    const result = await joinWaitlist({
      tourId: 'tour-1',
      travelDate: '2026-12-25',
      email: 'ada@example.com',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.travioghana.com/api/travioghana/waitlist',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          tourId: 'tour-1',
          travelDate: '2026-12-25',
          email: 'ada@example.com',
        }),
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Accept: 'application/json',
        }),
      })
    )
    expect(result).toEqual({ ok: true, alreadyJoined: false, email: 'ada@example.com' })
  })

  it('deletes from the configured API base', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ status: 'success', data: { left: true } }, true))

    await expect(leaveWaitlist('ada@example.com')).resolves.toBe(true)

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.travioghana.com/api/travioghana/waitlist',
      expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ email: 'ada@example.com' }),
      })
    )
  })

  it('surfaces the backend message when joining fails', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'That date is not full' }, false)
    )

    const result = await joinWaitlist({
      tourId: 'tour-1',
      travelDate: '2026-12-25',
      email: 'ada@example.com',
    })

    expect(result).toEqual({ ok: false, reason: 'That date is not full' })
  })
})
