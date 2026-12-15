import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchWithAuth } from '../lib/api'
import {
  getConversations,
  getOrCreateConversation,
  getMessages,
  sendMessageRest,
  markConversationAsRead,
  hideMessageForMe,
  getUnreadCount,
  getSupportUserId,
  uploadChatImage,
} from './chatApi'

vi.mock('../lib/api', () => ({
  fetchWithAuth: vi.fn(),
}))

const mockFetchWithAuth = vi.mocked(fetchWithAuth)

function jsonResponse(data: unknown): Response {
  return { ok: true, json: async () => ({ status: 'success', data }) } as unknown as Response
}

const conversation = {
  id: 'conv-1',
  type: 'SUPPLIER_CUSTOMER',
  createdAt: '2026-08-27T10:00:00.000Z',
  updatedAt: '2026-08-27T10:00:00.000Z',
  participants: [],
  unreadCount: 2,
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('chatApi', () => {
  it('getConversations returns the conversation list', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ conversations: [conversation] }))
    const result = await getConversations()
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations')
    expect(result).toEqual([conversation])
  })

  it('getConversations scopes to the requested product domain', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ conversations: [] }))
    await getConversations('STAYS')
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations?domain=STAYS')
  })

  it('getOrCreateConversation includes Stays context fields', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ conversation }))
    await getOrCreateConversation('supplier-1', 'SUPPLIER_CUSTOMER', {
      domain: 'STAYS',
      stayBookingId: 'stay-booking-1',
      propertyId: 'prop-1',
      tourTitle: 'Test Stay',
    })
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({
        recipientId: 'supplier-1',
        type: 'SUPPLIER_CUSTOMER',
        domain: 'STAYS',
        tourTitle: 'Test Stay',
        stayBookingId: 'stay-booking-1',
        propertyId: 'prop-1',
      }),
    })
  })

  it('getOrCreateConversation posts recipient + type and returns the conversation', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ conversation }))
    const result = await getOrCreateConversation('supplier-1', 'SUPPLIER_CUSTOMER')
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ recipientId: 'supplier-1', type: 'SUPPLIER_CUSTOMER' }),
    })
    expect(result).toEqual(conversation)
  })

  it('getMessages sends the cursor and returns the page', async () => {
    const page = { messages: [{ id: 'm1', conversationId: 'conv-1', senderId: 'u1', content: 'hi', createdAt: '2026-08-27T09:00:00.000Z' }], nextCursor: null, hasMore: false }
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse(page))
    const result = await getMessages('conv-1', '2026-08-27T08:00:00.000Z', 30)
    expect(mockFetchWithAuth).toHaveBeenCalledWith(
      '/travioghana/chat/conversations/conv-1/messages?limit=30&cursor=2026-08-27T08%3A00%3A00.000Z',
    )
    expect(result).toEqual(page)
  })

  it('sendMessageRest posts content and attachment', async () => {
    const message = { id: 'm2', conversationId: 'conv-1', senderId: 'u1', content: 'hello', createdAt: '2026-08-27T10:00:00.000Z' }
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ message }))
    const result = await sendMessageRest('conv-1', 'hello', { url: 'https://img', type: 'image' })
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations/conv-1/messages', {
      method: 'POST',
      body: JSON.stringify({ content: 'hello', attachmentUrl: 'https://img', attachmentType: 'image' }),
    })
    expect(result).toEqual(message)
  })

  it('markConversationAsRead patches the read endpoint', async () => {
    mockFetchWithAuth.mockResolvedValueOnce({ ok: true } as Response)
    await markConversationAsRead('conv-1')
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations/conv-1/read', { method: 'PATCH' })
  })

  it('hideMessageForMe posts to the hide-for-me endpoint', async () => {
    mockFetchWithAuth.mockResolvedValueOnce({ ok: true, json: async () => ({ status: 'success', data: null }) } as unknown as Response)
    await hideMessageForMe('conv-1', 'm1')
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations/conv-1/messages/m1/hide-for-me', {
      method: 'POST',
    })
  })

  it('getUnreadCount returns the count', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ unreadCount: 3 }))
    expect(await getUnreadCount()).toBe(3)
  })

  it('getUnreadCount scopes to the requested product domain', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ unreadCount: 2 }))
    expect(await getUnreadCount('STAYS')).toBe(2)
    expect(mockFetchWithAuth).toHaveBeenCalledWith('/travioghana/chat/conversations/unread-count?domain=STAYS')
  })

  it('getSupportUserId returns the expedition identity (falls back from admin support)', async () => {
    mockFetchWithAuth
      .mockResolvedValueOnce({ ok: false, status: 404 } as Response)
      .mockResolvedValueOnce(jsonResponse({ expeditionId: 'exp-1' }))
    expect(await getSupportUserId()).toBe('exp-1')
    expect(mockFetchWithAuth).toHaveBeenNthCalledWith(1, '/travioghana/chat/admin-support')
    expect(mockFetchWithAuth).toHaveBeenNthCalledWith(2, '/travioghana/chat/expedition-support')
  })

  it('getSupportUserId returns the admin support identity when available', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ adminId: 'admin-1' }))
    expect(await getSupportUserId()).toBe('admin-1')
  })

  it('getSupportUserId returns null when unavailable', async () => {
    mockFetchWithAuth
      .mockResolvedValueOnce({ ok: false, status: 404 } as Response)
      .mockResolvedValueOnce({ ok: false, status: 404 } as Response)
    expect(await getSupportUserId()).toBeNull()
  })

  it('uploadChatImage posts a multipart form', async () => {
    mockFetchWithAuth.mockResolvedValueOnce(jsonResponse({ url: 'https://cdn/x.jpg', type: 'image' }))
    const file = new File(['x'], 'x.jpg', { type: 'image/jpeg' })
    const result = await uploadChatImage(file)
    expect(result).toEqual({ url: 'https://cdn/x.jpg', type: 'image' })
    const [path, options] = mockFetchWithAuth.mock.calls[0]
    expect(path).toBe('/travioghana/chat/upload')
    expect(options?.method).toBe('POST')
    expect(options?.body).toBeInstanceOf(FormData)
  })
})
