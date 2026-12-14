import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { DateRange } from 'react-day-picker'
import StayDateRangePicker from './StayDateRangePicker'
import type { ApiCalendarDay } from '../lib/staysApi'

function day(date: string, overrides: Partial<ApiCalendarDay> = {}): ApiCalendarDay {
  return {
    date,
    status: 'available',
    availableRooms: 3,
    totalRooms: 4,
    ...overrides,
  }
}

const availability: Record<string, ApiCalendarDay> = {
  '2026-12-20': day('2026-12-20', { availableRooms: 3 }),
  '2026-12-21': day('2026-12-21', { status: 'limited', availableRooms: 1 }),
  '2026-12-22': day('2026-12-22', { status: 'sold_out', availableRooms: 0 }),
  '2026-12-23': day('2026-12-23', { availableRooms: 2 }),
}

function Harness({ onVisibleRangeChange = vi.fn() }: { onVisibleRangeChange?: (range: { from: string; to: string }) => void }) {
  const [range, setRange] = useState<DateRange | undefined>(undefined)
  return (
    <StayDateRangePicker
      variant="booking"
      range={range}
      onChange={setRange}
      minDate={new Date(2026, 11, 1)}
      availability={availability}
      onVisibleRangeChange={onVisibleRangeChange}
    />
  )
}

describe('StayDateRangePicker availability calendar', () => {
  it('shows room counts and statuses in day cells when opened', async () => {
    const onVisibleRangeChange = vi.fn()
    render(<Harness onVisibleRangeChange={onVisibleRangeChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Select dates' }))

    const day20 = await screen.findByRole('button', { name: /December 20.*3 rooms available/i })
    expect(within(day20).getByText('3 rooms left')).toBeInTheDocument()
    expect(day20.closest('[data-day]')).toHaveAttribute('data-day', '2026-12-20')
    const day21 = screen.getByRole('button', { name: /December 21.*1 room available/i })
    expect(within(day21).getByText('1 room left')).toBeInTheDocument()
    const day22 = screen.getByRole('button', { name: /December 22.*Sold out/i })
    expect(within(day22).getByText('Sold out')).toBeInTheDocument()
    expect(onVisibleRangeChange).toHaveBeenCalledWith({
      from: '2026-12-01',
      to: '2027-01-31',
    })
  })

  it('shows an inline error instead of selecting a sold-out check-in date', async () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Select dates' }))

    const soldOut = await screen.findByRole('button', {
      name: /December 22.*Sold out/i,
    })
    fireEvent.click(soldOut)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('No rooms are available on Dec 22.')
    })
  })

  it('allows choosing a sold-out date as checkout when the stay nights are open', async () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Select dates' }))

    fireEvent.click(await screen.findByRole('button', { name: /December 20.*3 rooms available/i }))
    fireEvent.click(screen.getByRole('button', { name: /December 22.*Sold out/i }))

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
    // Closing the popover updates the trigger label with the accepted range.
    expect(await screen.findByRole('button', { name: 'Select dates' }))
      .toHaveTextContent('Sun, Dec 20 — Tue, Dec 22')
  })
})
