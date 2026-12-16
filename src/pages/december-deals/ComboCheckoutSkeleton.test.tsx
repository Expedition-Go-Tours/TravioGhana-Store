import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import ComboCheckoutSkeleton, { comboCheckoutTourCountFromSearch } from './ComboCheckoutSkeleton'

describe('ComboCheckoutSkeleton', () => {
  it('renders an accessible loading status with layout-matched skeleton cards', () => {
    const { container } = render(<ComboCheckoutSkeleton tourCount={3} />)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Loading your December combo…')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(container.querySelectorAll('.dc-skel-tour')).toHaveLength(3)
    expect(container.querySelectorAll('.dc-skel-sum-item')).toHaveLength(3)
    expect(container.querySelector('.spinner')).toBeNull()
  })

  it('clamps the card count to the 2–4 hero combo range', () => {
    const { container, rerender } = render(<ComboCheckoutSkeleton tourCount={1} />)
    expect(container.querySelectorAll('.dc-skel-tour')).toHaveLength(2)

    rerender(<ComboCheckoutSkeleton tourCount={9} />)
    expect(container.querySelectorAll('.dc-skel-tour')).toHaveLength(4)
  })
})

describe('comboCheckoutTourCountFromSearch', () => {
  it('reads the selected combo size and falls back/clamps safely', () => {
    expect(comboCheckoutTourCountFromSearch('?tours=a,b,c')).toBe(3)
    expect(comboCheckoutTourCountFromSearch('?tours=a,b,c,d,e')).toBe(4)
    expect(comboCheckoutTourCountFromSearch('?tours=a')).toBe(2)
    expect(comboCheckoutTourCountFromSearch('')).toBe(2)
  })
})
