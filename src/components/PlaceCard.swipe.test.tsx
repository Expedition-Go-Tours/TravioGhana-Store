import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render } from '@testing-library/react'
import PlaceCard from './PlaceCard'
import type { PlaceSummary } from '../hooks/usePlaces'

vi.mock('../context/WishlistContext', () => ({
  useOptionalWishlist: () => null,
  toPlaceWishlistItem: (place: unknown) => place,
}))
vi.mock('../lib/analytics', () => ({
  trackPlaceClick: vi.fn(),
  trackPlaceSaved: vi.fn(),
}))
vi.mock('./shared/OptimizedImage', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}))

const place: PlaceSummary = {
  id: 'p1',
  name: 'Kakum National Park',
  type: 'attraction',
  city: 'Cape Coast',
  region: 'Central',
  lat: null,
  lng: null,
  slug: 'kakum-national-park',
  image: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg',
  photos: [
    'https://res.cloudinary.com/demo/image/upload/v1/a.jpg',
    'https://res.cloudinary.com/demo/image/upload/v1/b.jpg',
  ],
  about: null,
  category: 'National park',
  tourCount: 2,
  avgRating: 4.8,
  startingPrice: null,
}

function renderCard() {
  return render(
    <MemoryRouter>
      <PlaceCard place={place} />
    </MemoryRouter>,
  )
}

describe('PlaceCard photo swiping', () => {
  it('advances to the next photo on a horizontal swipe', () => {
    const { container } = renderCard()
    const shot = container.querySelector('.place-card__shot') as HTMLElement
    const slides = container.querySelector('.place-card__slides') as HTMLElement
    expect(slides.style.transform).toBe('translateX(-0%)')

    fireEvent.touchStart(shot, { touches: [{ clientX: 300, clientY: 120 }] })
    fireEvent.touchEnd(shot, { changedTouches: [{ clientX: 120, clientY: 120 }] })

    expect(slides.style.transform).toBe('translateX(-100%)')
  })

  it('ignores a tap that barely moves', () => {
    const { container } = renderCard()
    const shot = container.querySelector('.place-card__shot') as HTMLElement
    const slides = container.querySelector('.place-card__slides') as HTMLElement

    fireEvent.touchStart(shot, { touches: [{ clientX: 200, clientY: 120 }] })
    fireEvent.touchEnd(shot, { changedTouches: [{ clientX: 190, clientY: 120 }] })

    expect(slides.style.transform).toBe('translateX(-0%)')
  })

  it('swipes back to the previous photo (wrapping)', () => {
    const { container } = renderCard()
    const shot = container.querySelector('.place-card__shot') as HTMLElement
    const slides = container.querySelector('.place-card__slides') as HTMLElement

    fireEvent.touchStart(shot, { touches: [{ clientX: 100, clientY: 120 }] })
    fireEvent.touchEnd(shot, { changedTouches: [{ clientX: 260, clientY: 120 }] })

    // Two photos, swipe right from the first wraps to the last.
    expect(slides.style.transform).toBe('translateX(-100%)')
  })
})
