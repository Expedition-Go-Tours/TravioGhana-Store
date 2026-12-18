import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import PlaceCard from './PlaceCard'
import type { PlaceSummary } from '../hooks/usePlaces'

const wishlistMock = vi.hoisted(() => ({
  isInWishlist: vi.fn(() => false),
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
}))

vi.mock('../context/WishlistContext', () => ({
  useOptionalWishlist: () => wishlistMock,
  toPlaceWishlistItem: (place: unknown) => place,
}))
vi.mock('../lib/analytics', () => ({
  trackPlaceClick: () => {},
  trackPlaceSaved: () => {},
}))
vi.mock('./shared/OptimizedImage', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}))
// The signature map is hand-written editorial copy; keep these tests on fixed
// phrases instead of depending on which slugs have been written yet.
vi.mock('../data/placeSignatures', () => ({
  placeSignature: (slug: string | null | undefined) =>
    slug === 'kakum-national-park' ? 'Rainforest canopy walk' : null,
}))

const base: PlaceSummary = {
  id: 'p1',
  name: 'Kakum National Park',
  type: 'attraction',
  placeKind: 'attraction',
  placeType: 'National park',
  listingGroup: 'Nature & Outdoor Attractions',
  primaryCategory: 'National Parks',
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

describe('PlaceCard content', () => {
  it('leads with the place name as the card link, with where it is', () => {
    renderCard()

    const link = screen.getByRole('link', { name: 'Kakum National Park' })
    expect(link).toHaveAttribute('href', '/places/kakum-national-park')
    expect(screen.getByText('Cape Coast, Central')).toBeInTheDocument()
    expect(document.querySelector('.place-card')).not.toBeNull()
  })

  it('renders the signature line for a place that has one', () => {
    renderCard()

    const signature = document.querySelector('.place-card__signature')
    expect(signature).not.toBeNull()
    expect(signature?.textContent).toBe('Rainforest canopy walk')
    // One icon, from the place's category.
    expect(signature?.querySelector('svg')).not.toBeNull()
  })

  it('hides the signature line for a place with no entry, keeping the card complete', () => {
    renderCard({ slug: 'accra-mall', name: 'Accra Mall' })

    expect(document.querySelector('.place-card__signature')).toBeNull()
    expect(screen.getByRole('link', { name: 'Accra Mall' })).toBeInTheDocument()
  })

  it('shows a designed placeholder instead of a stock photo when the place has no photo', () => {
    renderCard({ image: null, photos: [] })

    expect(screen.getByText('Photo coming soon')).toBeInTheDocument()
    expect(document.querySelector('.place-card__shot img')).toBeNull()
    expect(screen.queryByRole('button', { name: /Photo 1 of/ })).toBeNull()
  })

  it('renders the specific catalogue badge on the photo top-left instead of generic Attraction', () => {
    render(
      <MemoryRouter>
        <PlaceCard place={base} variant="results" />
      </MemoryRouter>,
    )

    const overlay = document.querySelector('.place-card__shot .place-card__type-badge')
    expect(overlay?.textContent?.trim()).toBe('National park')
    expect(document.querySelector('.place-card__facts')?.textContent).not.toContain('Attraction')
    const labels = Array.from(
      document.querySelectorAll('.place-card__result-badges .xp-card__badge'),
    ).map((badge) => badge.textContent?.trim())
    expect(labels).toEqual(['Nature', '2 tours'])
    expect(labels).not.toContain('Attraction')
    expect(labels).not.toContain('National park')
  })

  it('keeps the desktop result facts to category and tour count without duplicating the type badge', () => {
    render(
      <MemoryRouter>
        <PlaceCard place={base} variant="results" />
      </MemoryRouter>,
    )

    const facts = document.querySelector('.place-card__facts')?.textContent?.replace(/\s+/g, ' ').trim()
    expect(facts).not.toContain('Attraction')
    expect(facts).toContain('National park')
    expect(facts).toContain('2 tours')
  })

  it('never labels a non-attraction as Attraction and puts its kind badge on the photo', () => {
    render(
      <MemoryRouter>
        <PlaceCard
          place={{
            ...base,
            name: 'Accra Mall',
            slug: 'accra-mall',
            category: 'Family & Recreation',
            placeKind: 'shopping',
            placeType: 'Shopping mall and retail centre',
            listingGroup: 'Shopping',
            primaryCategory: 'Markets, Shopping & Fashion',
          }}
          variant="results"
        />
      </MemoryRouter>,
    )

    const facts = document.querySelector('.place-card__facts')?.textContent ?? ''
    const overlay = document.querySelector('.place-card__shot .place-card__type-badge')
    const badges = Array.from(
      document.querySelectorAll('.place-card__result-badges .xp-card__badge'),
    ).map((badge) => badge.textContent?.trim())
    expect(overlay?.textContent?.trim()).toBe('Shopping')
    expect(facts).not.toContain('Shopping')
    expect(facts).not.toContain('Attraction')
    expect(badges).not.toContain('Attraction')
    expect(badges).not.toContain('Shopping')
  })

  it('shows the type badge on the photo for default place cards too', () => {
    renderCard()

    const overlay = document.querySelector('.place-card__shot .place-card__type-badge')
    expect(overlay?.textContent?.trim()).toBe('National park')
    expect(document.querySelector('.place-card__type-row')).toBeNull()
  })
})

describe('PlaceCard rating', () => {
  it('shows the Tripadvisor rating and review count when the catalogue has them', () => {
    renderCard({ tripadvisorRating: 4.5, tripadvisorReviewCount: 637 })

    const score = document.querySelector('.place-card__score')
    expect(score?.textContent).toBe('4.5(637)')
    expect(score?.querySelector('.place-card__star--tripadvisor')).not.toBeNull()
    expect(score).toHaveAttribute('aria-label', '4.5 out of 5, 637 reviews on Tripadvisor')
    // Name and rating share the top row; the rating is not a footer line.
    expect(document.querySelector('.place-card__head > .place-card__name')).not.toBeNull()
    expect(document.querySelector('.place-card__head > .place-card__score')).not.toBeNull()
  })

  it('prefers the Tripadvisor score over the Travio review mean instead of blending them', () => {
    renderCard({
      tripadvisorRating: 4.2,
      tripadvisorReviewCount: 751,
      reviewAvgRating: 5,
      reviewCount: 2,
    })

    const score = document.querySelector('.place-card__score')
    expect(score?.textContent).toBe('4.2(751)')
    expect(score?.getAttribute('aria-label')).toContain('Tripadvisor')
  })

  it('falls back to the Travio review mean when there is no Tripadvisor rating', () => {
    renderCard({ reviewAvgRating: 4.9, reviewCount: 12 })

    const score = document.querySelector('.place-card__score')
    expect(score?.textContent).toBe('4.9(12)')
    expect(score?.querySelector('svg')).not.toBeNull()
    // Gold, not green: only the Tripadvisor score wears the green star.
    expect(score?.querySelector('.place-card__star--tripadvisor')).toBeNull()
    expect(score).toHaveAttribute('aria-label', '4.9 out of 5, 12 reviews on Travio')
  })

  it('renders no rating and no call to action when the place has no rating at all', () => {
    renderCard({ avgRating: null })

    expect(document.querySelector('.place-card__score')).toBeNull()
    expect(screen.queryByText('Explore place')).toBeNull()
  })
})

describe('PlaceCard carousel', () => {
  it('shows no dots or arrows for a single photo', () => {
    renderCard({ image: 'a.jpg', photos: ['a.jpg'] })

    expect(document.querySelector('.place-card__dots')).toBeNull()
    expect(document.querySelector('.place-card__arrow')).toBeNull()
  })

  it('steps through photos with the dots and wraps the dot window at five', () => {
    const { container } = renderCard({
      image: 'a.jpg',
      photos: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg', 'f.jpg', 'g.jpg'],
    })
    const track = container.querySelector('.place-card__slides') as HTMLElement
    expect(track.style.transform).toBe('translateX(-0%)')

    const dots = screen.getAllByRole('button', { name: /Photo \d of \d/ })
    expect(dots.length).toBeLessThanOrEqual(5)

    fireEvent.click(screen.getByRole('button', { name: 'Photo 2 of 7' }))
    expect(track.style.transform).toBe('translateX(-100%)')
  })

  it('keeps the dot strip to one tab stop', () => {
    renderCard({ image: 'a.jpg', photos: ['a.jpg', 'b.jpg', 'c.jpg'] })

    const dots = screen.getAllByRole('button', { name: /Photo \d of \d/ })
    expect(dots.filter((dot) => dot.getAttribute('tabindex') === '0')).toHaveLength(1)
  })

  it('steps through photos with the arrow buttons', () => {
    const { container } = renderCard({
      image: 'a.jpg',
      photos: ['a.jpg', 'b.jpg', 'c.jpg'],
    })
    const track = container.querySelector('.place-card__slides') as HTMLElement

    fireEvent.click(container.querySelector('.place-card__arrow--next') as Element)
    expect(track.style.transform).toBe('translateX(-100%)')

    fireEvent.click(container.querySelector('.place-card__arrow--prev') as Element)
    expect(track.style.transform).toBe('translateX(-0%)')

    // Wraps at the ends, like the swipe does.
    fireEvent.click(container.querySelector('.place-card__arrow--prev') as Element)
    expect(track.style.transform).toBe('translateX(-200%)')
  })

  it('keeps the arrows out of the tab order — the dot strip is the photo control', () => {
    renderCard({ image: 'a.jpg', photos: ['a.jpg', 'b.jpg'] })

    const arrows = document.querySelectorAll('.place-card__arrow')
    expect(arrows.length).toBe(2)
    arrows.forEach((arrow) => {
      expect(arrow.getAttribute('tabindex')).toBe('-1')
      expect(arrow.getAttribute('aria-hidden')).toBe('true')
    })
  })

  it('steps through photos from the dot strip with the arrow keys', () => {
    const { container } = renderCard({
      image: 'a.jpg',
      photos: ['a.jpg', 'b.jpg', 'c.jpg'],
    })
    const track = container.querySelector('.place-card__slides') as HTMLElement
    const strip = container.querySelector('.place-card__dots') as HTMLElement

    fireEvent.keyDown(strip, { key: 'ArrowRight' })
    expect(track.style.transform).toBe('translateX(-100%)')

    fireEvent.keyDown(strip, { key: 'ArrowLeft' })
    expect(track.style.transform).toBe('translateX(-0%)')

    fireEvent.keyDown(strip, { key: 'End' })
    expect(track.style.transform).toBe('translateX(-200%)')

    fireEvent.keyDown(strip, { key: 'Home' })
    expect(track.style.transform).toBe('translateX(-0%)')
  })

  it('carries focus with the roving dot when stepping by keyboard', () => {
    const { container } = renderCard({
      image: 'a.jpg',
      photos: ['a.jpg', 'b.jpg', 'c.jpg'],
    })
    const strip = container.querySelector('.place-card__dots') as HTMLElement

    fireEvent.keyDown(strip, { key: 'ArrowRight' })

    const active = strip.querySelector('[data-index="1"]') as HTMLElement
    expect(document.activeElement).toBe(active)
    expect(active.getAttribute('tabindex')).toBe('0')
  })

  it('navigates only through the visible title link, never the photo or footer cue', () => {
    renderCard({ image: 'a.jpg', photos: ['a.jpg', 'b.jpg'] }, true)

    expect(screen.getAllByRole('link')).toHaveLength(1)
    fireEvent.click(screen.getByRole('link', { name: 'Kakum National Park' }))
    expect(screen.getByTestId('navigated')).toBeInTheDocument()
  })
})

describe('PlaceCard wishlist', () => {
  it('saves and unsaves from the photo control', () => {
    wishlistMock.isInWishlist.mockReturnValue(false)
    renderCard()

    const heart = screen.getByRole('button', { name: 'Save Kakum National Park to your wishlist' })
    expect(heart).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(heart)
    expect(wishlistMock.addToWishlist).toHaveBeenCalledTimes(1)
  })

  it('shows the saved state and removes on a second press', () => {
    wishlistMock.isInWishlist.mockReturnValue(true)
    renderCard()

    const heart = screen.getByRole('button', { name: 'Remove Kakum National Park from your wishlist' })
    expect(heart).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(heart)
    expect(wishlistMock.removeFromWishlist).toHaveBeenCalledTimes(1)
  })
})
