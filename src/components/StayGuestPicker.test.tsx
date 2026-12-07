import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import StayGuestPicker, { guestSummaryLabel, type GuestSelection } from './StayGuestPicker'

const base: GuestSelection = { adults: 2, children: 0, childAges: [], rooms: 1 }

describe('StayGuestPicker', () => {
  it('adds a default age when a child is added', () => {
    const onChange = vi.fn()
    render(<StayGuestPicker value={base} onChange={onChange} summary="1 room · 2 guests" />)

    fireEvent.click(screen.getByRole('button', { name: 'Rooms & guests' }))
    fireEvent.click(screen.getByRole('button', { name: 'Increase Children' }))

    expect(onChange).toHaveBeenCalledWith({
      adults: 2,
      children: 1,
      childAges: [8],
      rooms: 1,
    })
  })

  it('lets the guest choose each child age', () => {
    const onChange = vi.fn()
    render(
      <StayGuestPicker
        value={{ adults: 2, children: 1, childAges: [8], rooms: 1 }}
        onChange={onChange}
        summary="1 room · 3 guests"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Rooms & guests' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Age of child 1 at check-out' }), {
      target: { value: '5' },
    })

    expect(onChange).toHaveBeenCalledWith({
      adults: 2,
      children: 1,
      childAges: [5],
      rooms: 1,
    })
  })

  it('clamps rooms when the adult count drops', () => {
    const onChange = vi.fn()
    render(
      <StayGuestPicker
        value={{ adults: 2, children: 0, childAges: [], rooms: 2 }}
        onChange={onChange}
        summary="2 rooms · 2 guests"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Rooms & guests' }))
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Adults' }))

    expect(onChange).toHaveBeenCalledWith({
      adults: 1,
      children: 0,
      childAges: [],
      rooms: 1,
    })
  })

  it('commits the current values when Done is clicked', () => {
    const onChange = vi.fn()
    render(<StayGuestPicker value={base} onChange={onChange} summary="1 room · 2 guests" />)

    fireEvent.click(screen.getByRole('button', { name: 'Rooms & guests' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))

    expect(onChange).toHaveBeenCalledWith(base)
  })

  it('formats the guest summary without losing the room count', () => {
    expect(guestSummaryLabel({ adults: 2, children: 1, childAges: [5], rooms: 1 }))
      .toBe('1 room · 3 guests')
    expect(guestSummaryLabel({ adults: 2, children: 0, childAges: [], rooms: 2 }))
      .toBe('2 rooms · 2 guests')
  })
})
