import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import RouteFallbackSkeleton, { fallbackVariantFor } from './RouteFallbackSkeleton'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <RouteFallbackSkeleton />
    </MemoryRouter>,
  )

describe('fallbackVariantFor', () => {
  it.each([
    // Listings and marketing pages keep the catalogue shell.
    ['/', 'listing'],
    ['/tours', 'results'],
    ['/places', 'listing'],
    ['/restaurants', 'restaurants'],
    ['/stays', 'listing'],
    ['/reviews', 'listing'],
    ['/blog', 'listing'],
    ['/about-us', 'listing'],
    ['/refund-policy', 'listing'],
    // One entity owns the screen.
    ['/places/elmina-castle', 'detail'],
    ['/restaurants/vixie-s-delicacies-accra', 'detail'],
    ['/stays/kempinski-hotel', 'detail'],
    ['/blog/ghana-travel-guide', 'detail'],
    ['/supplier/kojo-tours', 'detail'],
    ['/review/cape-coast-day-tour', 'detail'],
    // Task screens: a card, never a hero with search tabs.
    ['/login', 'form'],
    ['/booking/checkout', 'form'],
    ['/booking/confirmation/abc', 'form'],
    ['/stays/kempinski-hotel/book', 'form'],
    ['/stays/bookings', 'form'],
    ['/places/elmina-castle/review', 'form'],
    ['/places/elmina-castle/reviews/abc/edit', 'form'],
    ['/restaurants/vixie-s-delicacies-accra/review', 'form'],
    ['/restaurants/vixie-s-delicacies-accra/manage', 'form'],
    ['/supplier/register', 'form'],
    ['/dashboard/bookings', 'form'],
  ])('%s → %s', (path, variant) => {
    expect(fallbackVariantFor(path)).toBe(variant)
  })

  it('tolerates a trailing slash', () => {
    expect(fallbackVariantFor('/places/elmina-castle/')).toBe('detail')
  })

  it('uses the results skeleton for filtered catalogue URLs', () => {
    expect(fallbackVariantFor('/places', '?view=all')).toBe('results')
    expect(fallbackVariantFor('/places', '?region=Central')).toBe('results')
    expect(fallbackVariantFor('/restaurants', '?view=all')).toBe('results')
    expect(fallbackVariantFor('/restaurants', '?city=Accra')).toBe('results')
  })
})


describe('RouteFallbackSkeleton', () => {
  it('keeps the catalogue shell on listing pages', () => {
    const { container } = renderAt('/places')
    expect(container.querySelector('.route-skeleton__hero')).toBeTruthy()
    expect(container.querySelector('.route-skeleton__cards')).toBeTruthy()
  })

  it('uses a no-hero results skeleton for the tours filter page', () => {
    const { container } = renderAt('/tours')
    expect(container.querySelector('.route-skeleton__hero')).toBeNull()
    expect(screen.getByRole('status', { name: 'Loading results' })).toBeInTheDocument()
  })

  it('uses a no-hero results skeleton for filtered places and restaurants', () => {
    const places = renderAt('/places?view=all')
    expect(places.container.querySelector('.route-skeleton__hero')).toBeNull()
    expect(screen.getByRole('status', { name: 'Loading results' })).toBeInTheDocument()
    places.unmount()

    const restaurants = renderAt('/restaurants?view=all')
    expect(restaurants.container.querySelector('.route-skeleton__hero')).toBeNull()
    expect(screen.getByRole('status', { name: 'Loading results' })).toBeInTheDocument()
  })

  it('paints a detail shape, not the hero, on a place page', () => {
    const { container } = renderAt('/places/elmina-castle')
    expect(container.querySelector('.route-skeleton__hero')).toBeNull()
    expect(container.querySelector('.route-skeleton__media')).toBeTruthy()
    expect(container.querySelector('.route-skeleton__detail-card')).toBeTruthy()
  })

  it('paints a form shape, not the hero, on checkout', () => {
    const { container } = renderAt('/booking/checkout')
    expect(container.querySelector('.route-skeleton__hero')).toBeNull()
    expect(container.querySelector('.route-skeleton__form-card')).toBeTruthy()
  })

  it('keeps the dedicated Stays home skeleton for the Stays home', () => {
    renderAt('/stays')
    expect(screen.getByRole('status', { name: 'Loading stays' })).toBeInTheDocument()
  })

  it('uses a property-shaped skeleton for a Stays detail route', () => {
    const { container } = renderAt('/stays/the-excellent-suite-apartment')
    expect(screen.getByRole('status', { name: 'Loading property' })).toBeInTheDocument()
    expect(container.querySelector('.route-skeleton__hero')).toBeNull()
    expect(container.querySelector('.stays-home-skeleton')).toBeNull()
  })

  it.each([
    '/stays/bookings',
    '/stays/bookings/abc',
    '/stays/payment/paypal/return',
    '/stays/the-excellent-suite-apartment/book',
  ])('keeps the generic fallback for %s', (path) => {
    renderAt(path)
    expect(screen.getByRole('status', { name: 'Loading page' })).toBeInTheDocument()
  })

  it('uses a rail-first skeleton for the restaurants catalogue', () => {
    const { container } = renderAt('/restaurants')
    expect(screen.getByRole('status', { name: 'Loading restaurants' })).toBeInTheDocument()
    expect(container.querySelector('.route-skeleton__hero')).toBeNull()
    expect(container.querySelector('.route-skeleton__banner')).toBeTruthy()
  })

  it('uses a dashboard-shaped skeleton instead of a form card for dashboard routes', () => {
    const { container } = renderAt('/dashboard/wishlist')
    expect(screen.getByRole('status', { name: 'Loading dashboard' })).toBeInTheDocument()
    expect(container.querySelector('.route-skeleton__form')).toBeNull()
    expect(container.querySelector('.route-skeleton--dashboard')).toBeTruthy()
  })

  it('announces itself as busy', () => {
    const { container } = renderAt('/places/elmina-castle')
    const status = container.querySelector('[role="status"]')
    expect(status?.getAttribute('aria-busy')).toBe('true')
  })
})
