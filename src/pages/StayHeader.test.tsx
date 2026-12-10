import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { STAYS } from '../data/stays'
import StayHeader from './StayHeader'

const stay = STAYS[0]

describe('StayHeader', () => {
  it('renders the tour-style title and property facts', () => {
    render(
      <StayHeader
        stay={stay}
        isSaved={false}
        onToggleSave={vi.fn()}
        onShare={vi.fn()}
      />,
    )

    expect(screen.getByRole('heading', { level: 1, name: stay.name })).toBeInTheDocument()
    expect(screen.getByText('Reviews')).toBeInTheDocument()
    expect(screen.getByText('Destination')).toBeInTheDocument()
    expect(screen.getByText('Property type')).toBeInTheDocument()
    expect(screen.getByText(stay.type)).toBeInTheDocument()
  })

  it('shows the live address and score without the source label', () => {
    const onShowMap = vi.fn()
    render(
      <StayHeader
        stay={stay}
        isSaved={false}
        onToggleSave={vi.fn()}
        onShare={vi.fn()}
        rating={{ value: 8.1, scale: 10, count: 512, source: 'Booking.com' }}
        address="10 Boundary Road, Accra, Ghana"
        onShowMap={onShowMap}
      />,
    )

    expect(screen.getByText('10 Boundary Road, Accra, Ghana')).toBeInTheDocument()
    expect(screen.getByText('8.1/10')).toBeInTheDocument()
    expect(screen.queryByText('Booking.com')).not.toBeInTheDocument()
    expect(screen.queryByText('Travio Ghana')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show map' }))
    expect(onShowMap).toHaveBeenCalledTimes(1)
  })

  it('toggles save and fires share', () => {
    const onToggleSave = vi.fn()
    const onShare = vi.fn()
    render(
      <StayHeader
        stay={stay}
        isSaved
        onToggleSave={onToggleSave}
        onShare={onShare}
      />,
    )

    const save = screen.getByRole('button', { name: `Remove ${stay.name} from saved stays` })
    expect(save).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(save)
    expect(onToggleSave).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(onShare).toHaveBeenCalledTimes(1)
  })
})
