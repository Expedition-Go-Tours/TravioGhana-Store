import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import PlaceContinuePlanningCard from './PlaceContinuePlanningCard'
import type { PlaceSummary } from '../../hooks/usePlaces'

vi.mock('../../context/WishlistContext', () => ({
  useOptionalWishlist: () => null,
  toPlaceWishlistItem: (place: unknown) => place,
}))
vi.mock('../../lib/analytics', () => ({
  trackPlaceClick: () => {},
}))
vi.mock('../shared/OptimizedImage', () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ''} />,
}))

const base: PlaceSummary = {
  id: 'p1',
  name: 'Kakum National Park',
  type: 'attraction',
  placeKind: 'attraction',
  city: 'Cape Coast',
  region: 'Central',
  lat: null,
  lng: null,
  slug: 'kakum-national-park',
  image: 'a.jpg',
  about: null,
  category: 'Nature & Wildlife',
  tourCount: 2,
  avgRating: 4.8,
  startingPrice: null,
}

function renderCard(place: Partial<PlaceSummary> = {}) {
  return render(
    <MemoryRouter>
      <PlaceContinuePlanningCard place={{ ...base, ...place }} viewedAt={Date.now()} />
    </MemoryRouter>,
  )
}

describe('PlaceContinuePlanningCard kind badge', () => {
  it('puts the Attraction badge on the photo and keeps support pills in the body', () => {
    renderCard()

    const overlay = document.querySelector('.cp-card-media .cp-card__type-badge')
    expect(overlay?.textContent?.trim()).toBe('Attraction')
    const bodyBadges = Array.from(
      document.querySelectorAll('.xp-card__badges .xp-card__badge'),
    ).map((badge) => badge.textContent?.trim())
    expect(bodyBadges).not.toContain('Attraction')
    expect(bodyBadges).toContain('Nature')
  })

  it('uses the semantic kind for non-attractions on the photo', () => {
    renderCard({
      name: 'Accra Mall',
      slug: 'accra-mall',
      category: 'Family & Recreation',
      placeKind: 'shopping',
    })

    expect(document.querySelector('.cp-card-media .cp-card__type-badge')?.textContent?.trim())
      .toBe('Shopping')
  })
})
