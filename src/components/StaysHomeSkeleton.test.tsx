import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import StaysHomeSkeleton from './StaysHomeSkeleton'

describe('StaysHomeSkeleton', () => {
  it('mirrors the homepage search, rails and card shapes', () => {
    const { container } = render(<StaysHomeSkeleton />)

    expect(screen.getByRole('status', { name: 'Loading stays' })).toBeInTheDocument()
    expect(container.querySelectorAll('.stays-home-skeleton__field')).toHaveLength(3)
    expect(container.querySelectorAll('.stays-home-skeleton__category')).toHaveLength(5)
    expect(container.querySelectorAll('.stays-home-skeleton__stay')).toHaveLength(15)
    expect(container.querySelectorAll('.stays-home-skeleton__review')).toHaveLength(3)
  })
})
