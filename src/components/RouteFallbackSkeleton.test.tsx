import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import RouteFallbackSkeleton from './RouteFallbackSkeleton'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RouteFallbackSkeleton />
    </MemoryRouter>,
  )
}

describe('RouteFallbackSkeleton', () => {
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
})
