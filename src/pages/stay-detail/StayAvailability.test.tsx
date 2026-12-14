import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { DateRange } from 'react-day-picker'
import StayAvailability from './StayAvailability'
import type { StayRoom } from '../../data/stays'
import type { StayAvailabilityState } from '../../hooks/useStayAvailability'
import type { ApiAvailability } from '../../lib/staysApi'
import type { GuestSelection } from '../../components/StayGuestPicker'

vi.mock('../../components/FormattedPrice', () => ({
  default: ({ usdPrice }: { usdPrice: number }) => <span>${usdPrice}</span>,
}))

const rooms: StayRoom[] = [
  {
    id: 'room-1',
    name: 'Standard Room',
    kind: 'Standard Room',
    adults: 5,
    children: 0,
    beds: '1 Queen Size Bed',
    priceUsd: 250,
    meal: 'Room only',
    ratePlans: [{
      id: 'plan-1',
      name: 'Standard rate',
      priceUsd: 250,
    }],
  },
  {
    id: 'room-2',
    name: 'Master Private Room',
    kind: 'Private Room',
    adults: 3,
    children: 0,
    beds: '1 King Bed',
    priceUsd: 450,
    ratePlans: [{
      id: 'plan-2',
      name: 'Standard rate',
      priceUsd: 450,
    }],
  },
]

const data: ApiAvailability = {
  propertyId: 'prop-1',
  slug: 'live-property',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  travellers: { adults: 2, childAges: [], totalGuests: 2 },
  currency: 'USD',
  rooms: [
    {
      id: 'room-1',
      name: 'Standard Room',
      kind: 'Standard Room',
      adults: 5,
      children: 0,
      available: true,
      ratePlans: [{
        ratePlanId: 'plan-1',
        ratePlanName: 'Standard rate',
        available: true,
        amount: 500,
        cancellationPolicy: { cancellation: 'Free cancellation', freeCancellationHours: 24 },
      }],
    },
    {
      id: 'room-2',
      name: 'Master Private Room',
      kind: 'Private Room',
      adults: 3,
      children: 0,
      available: false,
      ratePlans: [{
        ratePlanId: 'plan-2',
        ratePlanName: 'Standard rate',
        available: false,
        reason: 'No rooms are available for 2026-12-20',
      }],
    },
  ],
}

const dateRange: DateRange = {
  from: new Date(2026, 11, 20),
  to: new Date(2026, 11, 22),
}

const guests: GuestSelection = { adults: 2, children: 0, childAges: [], rooms: 1 }

function state(overrides: Partial<StayAvailabilityState> = {}): StayAvailabilityState {
  return {
    data: null,
    rooms: [],
    availableRooms: [],
    hasAvailability: false,
    isChecking: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  }
}

function renderSection(overrides: Partial<Parameters<typeof StayAvailability>[0]> = {}) {
  const onSelectRoom = vi.fn()
  render(
    <StayAvailability
      rooms={rooms}
      availability={state()}
      dateRange={undefined}
      onDateChange={vi.fn()}
      guestSelection={null}
      onGuestChange={vi.fn()}
      minDate={new Date(2026, 11, 1)}
      guestSummary="Select guests"
      selectedRoomId=""
      selectedPlanId=""
      onSelectRoom={onSelectRoom}
      checkoutEnabled
      {...overrides}
    />,
  )
  return { onSelectRoom }
}

describe('StayAvailability — live Travio properties', () => {
  it('shows the room directory before dates are selected', () => {
    renderSection()

    expect(screen.getByRole('heading', { name: 'Availability' })).toBeInTheDocument()
    expect(screen.getByText('Select your stay dates')).toBeInTheDocument()
    expect(screen.getByText('Standard Room')).toBeInTheDocument()
    expect(screen.getByText('Master Private Room')).toBeInTheDocument()
    expect(screen.getAllByText('$250').length).toBeGreaterThan(0)
    expect(screen.getByText('1 Queen Size Bed')).toBeInTheDocument()
  })

  it('lists available rooms and rate plans with stay totals for the selected dates', () => {
    const { onSelectRoom } = renderSection({
      availability: state({
        data,
        rooms: data.rooms,
        availableRooms: [data.rooms[0]],
        hasAvailability: true,
      }),
      dateRange,
      guestSelection: guests,
      guestSummary: '1 room · 2 guests',
      selectedRoomId: 'room-1',
      selectedPlanId: 'plan-1',
    })

    expect(screen.getByText(/1 of 2 room types available for 2 nights/)).toBeInTheDocument()
    expect(screen.getByText('Standard Room')).toBeInTheDocument()
    expect(screen.getByText('Master Private Room')).toBeInTheDocument()
    expect(screen.getByText('Standard rate')).toBeInTheDocument()
    expect(screen.getByText('$500')).toBeInTheDocument()
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
    expect(screen.getByText(/No rooms are available for 2026-12-20/)).toBeInTheDocument()

    const plan = screen.getByRole('button', { name: /Standard rate/ })
    expect(plan).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(plan)
    expect(onSelectRoom).toHaveBeenCalledWith('room-1', 'plan-1')
  })

  it('shows the sold-out state when no rooms are available', () => {
    renderSection({
      availability: state({
        data: { ...data, rooms: data.rooms.map((room) => ({
          ...room,
          available: false,
          ratePlans: room.ratePlans.map((plan) => ({ ...plan, available: false })),
        })) },
        rooms: data.rooms,
        availableRooms: [],
        hasAvailability: false,
      }),
      dateRange,
      guestSelection: guests,
      guestSummary: '1 room · 2 guests',
    })

    expect(screen.getByText('No rooms available for these dates')).toBeInTheDocument()
    expect(screen.getByText(/No rooms are available for 2 nights/)).toBeInTheDocument()
  })

  it('shows a retry state when availability fails to load', () => {
    const refetch = vi.fn()
    renderSection({
      availability: state({ isError: true, refetch }),
      dateRange,
      guestSelection: guests,
      guestSummary: '1 room · 2 guests',
    })

    expect(screen.getByText('Live availability is temporarily unavailable')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})
