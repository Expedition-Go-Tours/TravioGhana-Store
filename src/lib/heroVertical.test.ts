import { describe, expect, it } from 'vitest'
import { heroVisibleForRoute, verticalHomeForPath } from './heroVertical'

/**
 * The logo target is the home of the tab being browsed, never a fixed `/`.
 * The destinations mirror what VerticalSwitch declares for each tab.
 */
describe('verticalHomeForPath', () => {
  it('returns each vertical to its own tab home', () => {
    expect(verticalHomeForPath('/places')).toBe('/places')
    expect(verticalHomeForPath('/places/kakum-national-park')).toBe('/places')
    expect(verticalHomeForPath('/places/kakum-national-park/review')).toBe('/places')
    expect(verticalHomeForPath('/places/kakum-national-park/reviews/9/edit')).toBe('/places')
    expect(verticalHomeForPath('/restaurants')).toBe('/restaurants')
    expect(verticalHomeForPath('/restaurants/buka-grill')).toBe('/restaurants')
    expect(verticalHomeForPath('/restaurants/buka-grill/manage')).toBe('/restaurants')
    expect(verticalHomeForPath('/stays')).toBe('/stays')
    expect(verticalHomeForPath('/stays/some-lodge')).toBe('/stays')
    expect(verticalHomeForPath('/stays/some-lodge/book')).toBe('/stays')
    expect(verticalHomeForPath('/stays/bookings')).toBe('/stays')
    expect(verticalHomeForPath('/stays/bookings/booking-1')).toBe('/stays')
    expect(verticalHomeForPath('/stays/bookings/booking-1/review')).toBe('/stays')
    expect(verticalHomeForPath('/stays/payment/token-1')).toBe('/stays')
  })

  it('keeps the tours tab on the homepage', () => {
    // Tours & Activities is the `/` tab, so its pages return there — not to
    // the all-tours listing.
    expect(verticalHomeForPath('/')).toBe('/')
    expect(verticalHomeForPath('/tours')).toBe('/')
    expect(verticalHomeForPath('/tour/42')).toBe('/')
    expect(verticalHomeForPath('/tour/42/kakum-canopy-walk')).toBe('/')
  })

  it('falls back to the homepage for pages outside any vertical', () => {
    expect(verticalHomeForPath('/dashboard/bookings')).toBe('/')
    expect(verticalHomeForPath('/blog')).toBe('/')
    expect(verticalHomeForPath('/search')).toBe('/')
    expect(verticalHomeForPath('/booking/checkout')).toBe('/')
    expect(verticalHomeForPath('/booking/confirmation/42')).toBe('/')
    expect(verticalHomeForPath('/about-us')).toBe('/')
    expect(verticalHomeForPath('/login')).toBe('/')
  })
})

describe('heroVisibleForRoute', () => {
  it('hides the hero for the browse/filter views', () => {
    expect(heroVisibleForRoute('/', '')).toBe(true)
    expect(heroVisibleForRoute('/places', '')).toBe(true)
    expect(heroVisibleForRoute('/places', '?view=all')).toBe(false)
    expect(heroVisibleForRoute('/places', '?region=Central')).toBe(false)
    expect(heroVisibleForRoute('/restaurants', '')).toBe(true)
    expect(heroVisibleForRoute('/restaurants', '?view=all')).toBe(false)
  })
})
