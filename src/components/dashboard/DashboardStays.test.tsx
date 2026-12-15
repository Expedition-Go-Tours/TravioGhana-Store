import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ToursStaysFilter from './ToursStaysFilter'
import StaysEmptyState from './StaysEmptyState'

describe('ToursStaysFilter', () => {
  it('renders Tours and Stays with counts and switches on click', () => {
    const onChange = vi.fn()
    render(
      <ToursStaysFilter
        active="tours"
        tourCount={3}
        stayCount={2}
        onChange={onChange}
      />,
    )

    expect(screen.getByRole('button', { name: /Tours/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Stays/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /Stays/ })).toHaveTextContent('2')

    fireEvent.click(screen.getByRole('button', { name: /Stays/ }))
    expect(onChange).toHaveBeenCalledWith('stays')
  })
})

describe('StaysEmptyState', () => {
  it.each([
    ['bookings', 'No stay bookings yet', 'Browse stays', '/stays'],
    ['wishlist', 'No saved stays yet', 'Browse stays', '/stays'],
    ['reviews', 'No stay reviews yet', 'Browse stays', '/stays'],
    ['notifications', 'No stay updates yet', 'Browse stays', '/stays'],
    ['chat', 'No stay conversations yet', 'My stay bookings', '/stays/bookings'],
  ] as const)('renders distinct Stays empty state for %s', (context, title, cta, href) => {
    render(
      <MemoryRouter>
        <StaysEmptyState context={context} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: cta })).toHaveAttribute('href', href)
  })
})
