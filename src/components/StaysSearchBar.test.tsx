import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { toast } from 'sonner'
import StaysSearchBar from './StaysSearchBar'

const navigate = vi.hoisted(() => vi.fn())

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigate }
})

const stay = vi.hoisted(() => ({
  id: 'pelican-1',
  slug: 'the-pelican-hotel',
  name: 'The Pelican Hotel Cantonments Accra',
  city: 'Accra',
  area: 'Cantonments',
  region: 'Greater Accra',
}))

vi.mock('../hooks/useStays', () => ({
  useStays: () => [stay],
}))

vi.mock('../hooks/useSearchAutocomplete', () => ({
  useSearchAutocomplete: () => ({ suggestions: [], isSearching: false }),
}))

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}))

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('StaysSearchBar', () => {
  it('suggests matching stay names alongside destinations', () => {
    render(
      <MemoryRouter>
        <StaysSearchBar initialDestination="Pelican" />
      </MemoryRouter>,
    )

    fireEvent.focus(screen.getByRole('combobox', { name: 'Destination' }))

    expect(screen.getByRole('option', { name: /The Pelican Hotel Cantonments Accra/ }))
      .toBeInTheDocument()
  })

  it('updates the destination from a stay suggestion without opening the property detail page', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(
      <MemoryRouter>
        <StaysSearchBar
          initialDestination="Pelican"
          initialCheckIn="2027-01-10"
          initialCheckOut="2027-01-12"
          initialGuests="2 rooms · 3 guests"
        />
      </MemoryRouter>,
    )

    fireEvent.focus(screen.getByRole('combobox', { name: 'Destination' }))
    expect(screen.getByRole('button', { name: 'Search stays' })).toBeEnabled()
    fireEvent.mouseDown(screen.getByRole('option', { name: /The Pelican Hotel Cantonments Accra/ }))

    expect(open).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
    expect(screen.getByRole('combobox', { name: 'Destination' })).toHaveValue(
      'The Pelican Hotel Cantonments Accra',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Search stays' }))
    expect(navigate).toHaveBeenCalledWith(
      '/stays?q=The+Pelican+Hotel+Cantonments+Accra&checkIn=2027-01-10&checkOut=2027-01-12&guests=2+rooms+%C2%B7+3+guests',
    )
    expect(open).not.toHaveBeenCalled()
  })

  it('searches a destination/place suggestion with the place scope', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(
      <MemoryRouter>
        <StaysSearchBar
          initialDestination="Kumasi"
          initialCheckIn="2027-01-10"
          initialCheckOut="2027-01-12"
          initialGuests="2 rooms · 3 guests"
        />
      </MemoryRouter>,
    )

    fireEvent.focus(screen.getByRole('combobox', { name: 'Destination' }))
    fireEvent.mouseDown(screen.getByRole('option', { name: /^Kumasi/ }))
    expect(open).not.toHaveBeenCalled()
    expect(screen.getByRole('combobox', { name: 'Destination' })).toHaveValue('Kumasi')

    fireEvent.click(screen.getByRole('button', { name: 'Search stays' }))
    expect(navigate).toHaveBeenCalledWith(
      '/stays?place=Kumasi&checkIn=2027-01-10&checkOut=2027-01-12&guests=2+rooms+%C2%B7+3+guests',
    )
  })

  it('resets to place scope after editing a selected property destination', () => {
    render(
      <MemoryRouter>
        <StaysSearchBar
          initialDestination="Pelican"
          initialCheckIn="2027-01-10"
          initialCheckOut="2027-01-12"
          initialGuests="2 rooms · 3 guests"
        />
      </MemoryRouter>,
    )

    fireEvent.focus(screen.getByRole('combobox', { name: 'Destination' }))
    fireEvent.mouseDown(screen.getByRole('option', { name: /The Pelican Hotel Cantonments Accra/ }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Destination' }), {
      target: { value: 'East Legon' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Search stays' }))

    expect(navigate).toHaveBeenCalledWith(
      '/stays?place=East+Legon&checkIn=2027-01-10&checkOut=2027-01-12&guests=2+rooms+%C2%B7+3+guests',
    )
  })

  it('marks Search unavailable until a date range and guests are selected', () => {
    render(
      <MemoryRouter>
        <StaysSearchBar initialDestination="Accra" />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Search stays' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Search stays' })).toHaveAttribute(
      'title',
      'Select dates and rooms & guests to search stays.',
    )
  })

  it('shows the validation toast only when Search is submitted', () => {
    render(
      <MemoryRouter>
        <StaysSearchBar initialDestination="Accra" />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Search stays' }))

    expect(toast.error).toHaveBeenCalledWith(
      'Select check-in and check-out dates and rooms & guests to search stays.',
    )
    expect(navigate).not.toHaveBeenCalled()
  })

  it('keeps a stay suggestion selection on the landing page when dates and guests are missing', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(
      <MemoryRouter>
        <StaysSearchBar initialDestination="Pelican" />
      </MemoryRouter>,
    )

    fireEvent.focus(screen.getByRole('combobox', { name: 'Destination' }))
    fireEvent.mouseDown(screen.getByRole('option', { name: /The Pelican Hotel Cantonments Accra/ }))

    expect(open).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
    expect(screen.getByRole('combobox', { name: 'Destination' })).toHaveValue(
      'The Pelican Hotel Cantonments Accra',
    )
  })
})
