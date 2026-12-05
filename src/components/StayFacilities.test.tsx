import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import StayFacilities from './StayFacilities'

describe('StayFacilities', () => {
  it('renders the most-popular summary and fires See all', () => {
    const onSeeAll = vi.fn()
    render(
      <StayFacilities
        features={['Outdoor pool', 'Spa', 'Free Wi-Fi']}
        onSeeAll={onSeeAll}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Most popular facilities' })).toBeInTheDocument()
    expect(screen.getByText('Outdoor pool')).toBeInTheDocument()
    expect(screen.getByText('Spa')).toBeInTheDocument()
    expect(screen.getByText('Free Wi-Fi')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'See all facilities' }))
    expect(onSeeAll).toHaveBeenCalledTimes(1)
  })

  it('renders the compact list without the summary heading', () => {
    render(<StayFacilities features={['Pool', 'Restaurant']} variant="list" />)

    expect(screen.queryByRole('heading', { name: 'Most popular facilities' })).toBeNull()
    expect(screen.getByRole('list', { name: 'Property facilities' })).toBeInTheDocument()
    expect(screen.getByText('Restaurant')).toBeInTheDocument()
  })

  it('renders nothing when the property has no features', () => {
    const { container } = render(<StayFacilities features={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
