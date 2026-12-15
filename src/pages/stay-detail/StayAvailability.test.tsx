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
    size: 28,
    bathroom: 'Private',
    priceUsd: 250,
    meal: 'Room only',
    amenities: ['Air conditioning', 'Flat-screen TV'],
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
    size: '32',
    bathroom: 'Shared',
    priceUsd: 450,
    meal: 'Breakfast included',
    amenities: ['Balcony'],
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
  const onBookRoom = vi.fn()
  const { container } = render(
    <StayAvailability
      rooms={rooms}
      propertyFeatures={['Free WiFi', 'Pool']}
      availability={state()}
      dateRange={undefined}
      guestSelection={null}
      guestSummary="Select guests"
      selectedRoomId=""
      selectedPlanId=""
      onSelectRoom={onSelectRoom}
      onBookRoom={onBookRoom}
      checkoutEnabled
      {...overrides}
    />,
  )
  return { onSelectRoom, onBookRoom, container }
}

describe('StayAvailability — live Travio properties', () => {
  it('shows the room directory before dates are selected', () => {
    renderSection()

    expect(screen.getByRole('heading', { name: 'Availability' })).toBeInTheDocument()
    expect(screen.getByText('Choose dates and guests in the booking panel')).toBeInTheDocument()
    expect(screen.getByText('Standard Room')).toBeInTheDocument()
    expect(screen.getByText('Master Private Room')).toBeInTheDocument()
    expect(screen.getAllByText('$250').length).toBeGreaterThan(0)
    expect(screen.getByText('1 Queen Size Bed')).toBeInTheDocument()
    expect(screen.getByText('28 m²')).toBeInTheDocument()
    expect(screen.getAllByText('Private bathroom').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Room only').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Air conditioning').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Flat-screen TV').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Free WiFi').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Pool').length).toBeGreaterThan(0)
    const iconClass = (label: string) => screen
      .getAllByText(label)[0]
      .closest('.sd-room-feature')
      ?.querySelector('svg')
      ?.getAttribute('class') || ''
    expect(iconClass('Private bathroom')).toContain('lucide-bath')
    expect(iconClass('1 Queen Size Bed')).toContain('lucide-bed-double')
    expect(iconClass('28 m²')).toContain('lucide-ruler')
    expect(iconClass('Room only')).toContain('lucide-utensils')
    expect(iconClass('Air conditioning')).toContain('lucide-snowflake')
    expect(iconClass('Flat-screen TV')).toContain('lucide-tv')
    expect(iconClass('Free WiFi')).toContain('lucide-wifi')
    expect(iconClass('Pool')).toContain('lucide-waves-ladder')
    // Only the booking widget owns the date/guest controls.
    expect(screen.queryByRole('button', { name: 'Select dates' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rooms & guests' })).not.toBeInTheDocument()
  })

  it('sends the guest to the booking panel without rendering another picker', () => {
    const onOpenBooking = vi.fn()
    renderSection({ onOpenBooking })
    fireEvent.click(screen.getByRole('button', { name: 'Go to booking panel' }))
    expect(onOpenBooking).toHaveBeenCalledTimes(1)
  })

  it('lists available rooms and rate plans with stay totals for the selected dates', () => {
    const { onSelectRoom, onBookRoom } = renderSection({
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
    expect(screen.getByText('Air conditioning')).toBeInTheDocument()
    expect(screen.getByText('Private bathroom')).toBeInTheDocument()
    expect(screen.getAllByText('Free WiFi').length).toBeGreaterThan(0)
    expect(screen.getByText('Balcony')).toBeInTheDocument()
    expect(screen.getByText('Shared bathroom')).toBeInTheDocument()
    expect(screen.getByText('Breakfast included')).toBeInTheDocument()

    const plan = screen.getByRole('button', { name: /Standard rate/ })
    expect(plan).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(plan)
    expect(onSelectRoom).toHaveBeenCalledWith('room-1', 'plan-1')

    const book = screen.getByRole('button', { name: 'Continue to booking' })
    fireEvent.click(book)
    expect(onBookRoom).toHaveBeenCalledWith('room-1', 'plan-1')
  })

  it('offers direct booking only on available rooms', () => {
    const { onBookRoom } = renderSection({
      availability: state({
        data,
        rooms: data.rooms,
        availableRooms: [data.rooms[0]],
        hasAvailability: true,
      }),
      dateRange,
      guestSelection: guests,
      guestSummary: '1 room · 2 guests',
    })

    const bookButtons = screen.getAllByRole('button', { name: 'Book this room' })
    expect(bookButtons).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Continue to booking' })).not.toBeInTheDocument()

    fireEvent.click(bookButtons[0])
    expect(onBookRoom).toHaveBeenCalledWith('room-1', 'plan-1')
  })

  it('hides direct booking when checkout is disabled', () => {
    renderSection({
      availability: state({
        data,
        rooms: data.rooms,
        availableRooms: [data.rooms[0]],
        hasAvailability: true,
      }),
      dateRange,
      guestSelection: guests,
      guestSummary: '1 room · 2 guests',
      checkoutEnabled: false,
    })

    expect(screen.queryByRole('button', { name: /book this room|continue to booking/i }))
      .not.toBeInTheDocument()
  })

  it('shows room card skeletons while availability is being checked', () => {
    const { container } = renderSection({
      availability: state({ isChecking: true }),
      dateRange,
      guestSelection: guests,
      guestSummary: '1 room · 2 guests',
    })

    expect(screen.getByText('Checking live room availability…')).toBeInTheDocument()
    expect(screen.getByText('Checking live availability for your dates…')).toBeInTheDocument()
    expect(container.querySelectorAll('.sd-room-skeleton')).toHaveLength(2)
    expect(container.querySelector('.sd-room-skeletons')).toHaveAttribute('role', 'status')
    expect(container.querySelector('.sd-availability')).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('button', { name: /Standard rate/ })).not.toBeInTheDocument()
    expect(screen.queryByText('No rooms available for these dates')).not.toBeInTheDocument()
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
