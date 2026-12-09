import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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

  it('opens a stay suggestion with the selected dates and guests', () => {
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

    expect(navigate).toHaveBeenCalledWith(
      '/stays/the-pelican-hotel?checkIn=2027-01-10&checkOut=2027-01-12&guests=2+rooms+%C2%B7+3+guests',
    )
  })
})
