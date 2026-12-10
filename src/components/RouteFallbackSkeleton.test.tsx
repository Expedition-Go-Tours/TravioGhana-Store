import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import RouteFallbackSkeleton, { fallbackVariantFor } from './RouteFallbackSkeleton'

/**
 * The single storefront Suspense boundary used to paint the home page's hero
 * and search tabs over every lazy route, including detail pages and checkout.
 * These cases pin the shape each destination gets.
 */
describe('fallbackVariantFor', () => {
  it.each([
    // Listings and marketing pages keep the catalogue shell.
    ['/', 'listing'],
    ['/tours', 'listing'],
    ['/places', 'listing'],
    ['/restaurants', 'listing'],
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
})

describe('RouteFallbackSkeleton', () => {
  const renderAt = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <RouteFallbackSkeleton />
      </MemoryRouter>,
    )

  it('keeps the catalogue shell on listing pages', () => {
    const { container } = renderAt('/places')
    expect(container.querySelector('.route-skeleton__hero')).toBeTruthy()
    expect(container.querySelector('.route-skeleton__cards')).toBeTruthy()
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

  it('announces itself as busy', () => {
    const { container } = renderAt('/places/elmina-castle')
    const status = container.querySelector('[role="status"]')
    expect(status?.getAttribute('aria-busy')).toBe('true')
  })
})

describe('RouteFallbackSkeleton — Stays shells', () => {
  // Stays solves two shapes independently of the generic variants: its home
  // (search + rails) and the property detail (gallery + booking card). Both
  // must keep working now that this component also switches on pathname.
  const renderStayAt = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <RouteFallbackSkeleton />
      </MemoryRouter>,
    )

  it('keeps the dedicated Stays home skeleton for the Stays home', () => {
    renderStayAt('/stays')
    expect(screen.getByRole('status', { name: 'Loading stays' })).toBeInTheDocument()
  })

  it('uses a property-shaped skeleton for a Stays detail route', () => {
    const { container } = renderStayAt('/stays/the-excellent-suite-apartment')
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
    renderStayAt(path)
    expect(screen.getByRole('status', { name: 'Loading page' })).toBeInTheDocument()
  })
})
