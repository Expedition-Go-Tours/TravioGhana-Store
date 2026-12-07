import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import PlaceCard from './PlaceCard'
import type { PlaceSummary } from '../hooks/usePlaces'

vi.mock('../context/WishlistContext', () => ({
  useOptionalWishlist: () => null,
  toPlaceWishlistItem: (place: unknown) => place,
}))
vi.mock('../lib/analytics', () => ({
  trackPlaceClick: () => {},
  trackPlaceSaved: () => {},
}))
vi.mock('./shared/OptimizedImage', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}))

const base: PlaceSummary = {
  id: 'p1',
  name: 'Kakum National Park',
  type: 'attraction',
  city: 'Cape Coast',
  region: 'Central',
  lat: null,
  lng: null,
  slug: 'kakum-national-park',
  image: 'a.jpg',
  about: null,
  category: 'National park',
  tourCount: 2,
  avgRating: 4.8,
  startingPrice: null,
}

function renderCard(place: Partial<PlaceSummary> = {}, withRouter = false) {
  const summary = { ...base, ...place }
  if (!withRouter) {
    return render(
      <MemoryRouter>
        <PlaceCard place={summary} />
      </MemoryRouter>,
    )
  }
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/places/:slug" element={<span data-testid="navigated" />} />
        <Route path="/" element={<PlaceCard place={summary} />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PlaceCard badges', () => {
  it('renders the prototype chip row when chips are provided', () => {
    renderCard({ chips: ['Nature & wildlife', 'Canopy walkway', 'Top rated'] })

    expect(screen.getByText('Nature & wildlife')).toBeInTheDocument()
    expect(screen.getByText('Canopy walkway')).toBeInTheDocument()
    expect(screen.getByText('Top rated')).toBeInTheDocument()
    expect(document.querySelectorAll('.place-card__chips span')).toHaveLength(3)
  })

  it('renders no chip row when the place has none', () => {
    renderCard()
    expect(document.querySelector('.place-card__chips')).toBeNull()
  })

  it('shows a designed placeholder instead of a stock photo when the place has no photo', () => {
    renderCard({ image: null, photos: [] })

    expect(screen.getByText('Photo coming soon')).toBeInTheDocument()
    expect(document.querySelector('.place-card__image img')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Next photo' })).toBeNull()
  })
})

describe('PlaceCard carousel', () => {
  it('shows no arrows or dots for a single photo', () => {
    renderCard({ image: 'a.jpg', photos: ['a.jpg'] })

    expect(screen.queryByRole('button', { name: 'Next photo' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Previous photo' })).toBeNull()
    expect(document.querySelector('.tour-card-dots')).toBeNull()
  })

  it('browses photos with next/prev and wraps around', () => {
    const { container } = renderCard({ image: 'a.jpg', photos: ['a.jpg', 'b.jpg', 'c.jpg'] })
    const track = container.querySelector('.tour-card-slides') as HTMLElement
    expect(track.style.transform).toBe('translateX(-0%)')

    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(track.style.transform).toBe('translateX(-100%)')

    fireEvent.click(screen.getByRole('button', { name: 'Previous photo' }))
    expect(track.style.transform).toBe('translateX(-0%)')

    fireEvent.click(screen.getByRole('button', { name: 'Previous photo' }))
    expect(track.style.transform).toBe('translateX(-200%)')
  })

  it('caps the dot window at five indicators', () => {
    renderCard({
      image: 'a.jpg',
      photos: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg', 'f.jpg', 'g.jpg'],
    })

    const dots = screen.getAllByRole('button', { name: /Go to photo/ })
    expect(dots.length).toBeLessThanOrEqual(5)
  })

  it('arrow clicks never navigate the card link', () => {
    renderCard({ image: 'a.jpg', photos: ['a.jpg', 'b.jpg'] }, true)

    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(screen.queryByTestId('navigated')).toBeNull()

    fireEvent.click(screen.getByRole('link', { name: /View|Kakum National Park/ }))
    expect(screen.getByTestId('navigated')).toBeInTheDocument()
  })
})
