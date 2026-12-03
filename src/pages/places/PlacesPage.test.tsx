import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import PlacesPage from './PlacesPage'
import type { PlaceHomeCard, PlacesHomeData } from '../../hooks/usePlaces'

function card(name: string, slug: string, region = 'Central'): PlaceHomeCard {
  return {
    name, slug, type: 'attraction', city: 'Cape Coast', region,
    lat: 5.1, lng: -1.2, image: null, about: null, category: 'Nature & Wildlife',
    tourCount: 2, avgRating: 4.8, startingPrice: 110, distanceKm: 12, tags: ['featured'],
  }
}

const home: PlacesHomeData = {
  moods: [
    { key: 'heritage', label: 'Heritage & History', count: 2, image: null },
    { key: 'nature', label: 'Nature & Wildlife', count: 3, image: null },
  ],
  recommended: [card('Recommended Place', 'recommended-place')],
  popular: [card('Popular Place', 'popular-place')],
  hiddenGems: [card('Hidden Place', 'hidden-place')],
  family: [card('Family Place', 'family-place')],
  scenic: [card('Scenic Place', 'scenic-place')],
  nearby: [card('Nearby Place', 'nearby-place')],
  cities: [{
    name: 'Accra', slug: 'accra', type: 'city', city: 'Accra', region: 'Greater Accra',
    lat: 5.6, lng: -0.2, image: null, about: null, category: 'City / Town',
    tourCount: 3, avgRating: null, startingPrice: null, distanceKm: null,
  }],
  regions: [{ name: 'Central', count: 4, tourCount: 3, image: null, slug: 'cape-coast-castle', topPlace: 'Cape Coast Castle', topPlaces: ['Cape Coast Castle', 'Kakum National Park'] }],
}

const directory = [
  card('Cape Coast Castle', 'cape-coast-castle'),
  card('Kakum National Park', 'kakum-national-park'),
]

vi.mock('../../components/Hero', () => ({ default: () => <div data-testid="hero" /> }))
vi.mock('../../components/VerticalPageTransition', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('../../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../../components/SEO', () => ({
  default: () => null,
  SITE_URL: 'https://www.travioghana.com',
  buildBreadcrumbSchema: () => ({}),
}))
vi.mock('../../components/FormattedPrice', () => ({
  default: ({ usdPrice }: { usdPrice: number }) => <span>${Math.round(usdPrice)}</span>,
}))

vi.mock('../../hooks/usePlaces', () => ({
  usePlacesHome: () => ({ data: home, isLoading: false, isError: false }),
  usePlacesDirectory: () => ({
    data: { rows: directory, total: directory.length, page: 1, pages: 2 },
    isLoading: false,
  }),
}))

function renderPage(path = '/places') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PlacesPage />
    </MemoryRouter>,
  )
}

describe('PlacesPage', () => {
  it('renders the eight scored sections in order', () => {
    renderPage()

    const titles = [
      'What do you want to explore?',
      'Recommended Places to Visit',
      'Popular Places in Ghana',
      'Hidden Gems Across Ghana',
      'Family-Friendly Places',
      'Scenic Places in Ghana',
      'Places Nearby',
      'Explore by City or Town',
    ]
    for (const title of titles) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    }
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('What do you want to explore?')
    // The region tiles live under that title; there is no separate region rail.
    expect(screen.queryByRole('heading', { name: 'Explore by Region' })).toBeNull()
    const h2s = screen.getAllByRole('heading', { level: 2 })
    expect(h2s[h2s.length - 1]).toHaveTextContent('Places Nearby')
  })

  it('uses the tour-style card for rails and links to the place page', () => {
    renderPage()

    const link = screen.getByRole('link', { name: /Recommended Place/ })
    expect(link).toHaveAttribute('href', '/places/recommended-place')
    expect(link).toHaveClass('tour-card')
    expect(screen.getAllByText('Featured').length).toBeGreaterThan(0)
  })

  it('keeps the Top Attractions overlay card for the Nearby rail and links it', () => {
    renderPage()

    const nearby = screen.getByRole('link', { name: /Nearby Place/ })
    expect(nearby).toHaveClass('attraction-card')
    expect(nearby).toHaveAttribute('href', '/places/nearby-place')
    expect(nearby.querySelector('.attraction-card-price')).toBeNull()
  })

  it('links city and region tiles to their filtered views', () => {
    renderPage()

    expect(screen.getByRole('link', { name: /Accra/ })).toHaveAttribute('href', '/places/accra')
    expect(screen.getByRole('link', { name: /Central.*places/ })).toHaveAttribute('href', '/places?region=Central')
  })

  it('renders region tiles with a count pill and place names, not a "Top:" label', () => {
    renderPage()

    const tile = screen.getByRole('link', { name: /Central.*places/ })
    expect(tile.textContent).toContain('4 places')
    expect(tile.textContent).toContain('Cape Coast Castle · Kakum National Park')
    expect(tile.textContent).not.toContain('Top:')
  })

  it('shows the mood-section filtered results with the mood label', () => {
    renderPage('/places?category=heritage')

    expect(screen.getByRole('heading', { name: 'Heritage & History places' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Cape Coast Castle/ })).toHaveAttribute('href', '/places/cape-coast-castle')
  })

  it('shows the full ranked list when a rail links its View All', () => {
    renderPage('/places?section=hidden-gems')

    expect(screen.getByRole('heading', { name: 'Hidden gems' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Cape Coast Castle/ })).toHaveAttribute('href', '/places/cape-coast-castle')

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('heading', { name: 'Recommended Places to Visit' })).toBeInTheDocument()
  })

  it('shows the filter bar and pagination on the results view', () => {
    renderPage('/places?section=popular')

    expect(screen.getByRole('combobox', { name: 'Region' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Type' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Sort' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Rating' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Places pages' })).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })

  it('shows the filtered results view and clears back to the sections', () => {
    renderPage('/places?q=castle')

    expect(screen.getByRole('heading', { name: 'Places matching “castle”' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Cape Coast Castle/ })).toHaveAttribute('href', '/places/cape-coast-castle')

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('heading', { name: 'Recommended Places to Visit' })).toBeInTheDocument()
  })
})
