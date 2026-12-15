import { describe, expect, it } from 'vitest'
import { dashboardHomeForContext, dashboardTabTarget } from './dashboardTabs'

describe('dashboardTabTarget', () => {
  it('preserves the Stays tab across vertical dashboard tabs', () => {
    expect(dashboardTabTarget('/dashboard/bookings', '?tab=stays')).toBe('/dashboard/bookings?tab=stays')
    expect(dashboardTabTarget('/dashboard/wishlist', '?tab=stays')).toBe('/dashboard/wishlist?tab=stays')
    expect(dashboardTabTarget('/dashboard/reviews', '?tab=stays')).toBe('/dashboard/reviews?tab=stays')
    expect(dashboardTabTarget('/dashboard/chat', '?tab=stays')).toBe('/dashboard/chat?tab=stays')
    expect(dashboardTabTarget('/dashboard/notifications', '?tab=stays')).toBe('/dashboard/notifications?tab=stays')
    expect(dashboardTabTarget('/dashboard/settings', '?tab=stays')).toBe('/dashboard/settings?tab=stays')
  })

  it('keeps clean paths for tours and non-vertical destinations', () => {
    expect(dashboardTabTarget('/dashboard/bookings', '')).toBe('/dashboard/bookings')
    expect(dashboardTabTarget('/dashboard/wishlist', '?tab=tours')).toBe('/dashboard/wishlist')
    expect(dashboardTabTarget('/dashboard/bookings/123/modify', '?tab=stays')).toBe('/dashboard/bookings/123/modify')
  })
})

describe('dashboardHomeForContext', () => {
  it('sends each vertical tab back to its storefront home', () => {
    expect(dashboardHomeForContext('?tab=stays')).toBe('/stays')
    expect(dashboardHomeForContext('?tab=places')).toBe('/places')
    expect(dashboardHomeForContext('?tab=restaurants')).toBe('/restaurants')
  })

  it('falls back to the tours homepage for tours/default context', () => {
    expect(dashboardHomeForContext('')).toBe('/')
    expect(dashboardHomeForContext('?tab=tours')).toBe('/')
    expect(dashboardHomeForContext('?tab=unknown')).toBe('/')
  })
})
