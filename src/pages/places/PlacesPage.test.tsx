import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import VerticalShell from '../../components/VerticalShell'
import { fireEvent, render, screen } from '@testing-library/react'
import PlacesPage from './PlacesPage'
import type { PlaceHomeCard, PlacesHomeData } from '../../hooks/usePlaces'

function card(name: string, slug: string, region = 'Central'): PlaceHomeCard {
  return {
    name, slug, type: 'attraction', city: 'Cape Coast', region,
    lat: 5.1, lng: -1.2, image: null, about: null, category: 'Nature & Wildlife',
    tourCount: 2, avgRating: 4.8, startingPrice: 110, distanceKm: 12, tags: ['featured'],
    chips: ['Nature & wildlife', 'Top rated'],
  }
}

const home: PlacesHomeData = {
  moods: [
    { key: 'heritage', label: 'Heritage & History', count: 2, image: null },
    { key: 'nature', label: 'Nature & Wildlife', count: 3, image: null },
  ],
  rails: [
    { key: 'topAttractions', title: 'Top Attractions in Ghana', places: [card('Top Attraction', 'top-attraction')] },
    { key: 'popular', title: 'Popular Places to Visit', places: [card('Popular Place', 'popular-place')] },
    { key: 'hiddenGems', title: 'Discover Hidden Gems', places: [card('Hidden Place', 'hidden-place')] },
    { key: 'history', title: 'Historical & Cultural Landmarks', places: [card('Historical Place', 'historical-place')] },
    { key: 'nature', title: 'Explore Nature & Wildlife', places: [card('Nature Place', 'nature-place')] },
    { key: 'nearby', title: 'Places Nearby', places: [card('Nearby Place', 'nearby-place')] },
    { key: 'trending', title: 'Trending Places', places: [card('Trending Place', 'trending-place')] },
    { key: 'free', title: 'Free Places to Explore', places: [card('Free Place', 'free-place')] },
    { key: 'mostLoved', title: 'Most Loved by Travellers', places: [card('Loved Place', 'loved-place')] },
    { key: 'newlyAdded', title: 'Newly Added Places', places: [card('New Place', 'new-place')] },
    { key: 'family', title: 'Perfect for Families', places: [card('Family Place', 'family-place')] },
    { key: 'photography', title: 'Beautiful Places for Photography', places: [card('Scenic Place', 'scenic-place')] },
    { key: 'localFavourites', title: 'Recommended by Locals', places: [card('Local Place', 'local-place')] },
    { key: 'explore', title: 'Places Worth Exploring', places: [card('Explore Place', 'explore-place')] },
    { key: 'different', title: 'Discover Something Different', places: [card('Different Place', 'different-place')] },
  ],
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

let mockHomeState: { data: PlacesHomeData | undefined; isLoading: boolean; isError: boolean } = {
  data: home,
  isLoading: false,
  isError: false,
}
const refetchHome = vi.fn()

let mockDirectoryState: {
  data: { rows: PlaceHomeCard[]; total: number; page: number; pages: number } | undefined
  isLoading: boolean
  isFetching: boolean
  isError: boolean
} = {
  data: { rows: directory, total: directory.length, page: 1, pages: 2 },
  isLoading: false,
  isFetching: false,
  isError: false,
}
const refetchDirectory = vi.fn()

vi.mock('../../hooks/usePlaces', () => ({
  usePlacesHome: () => ({ ...mockHomeState, refetch: refetchHome }),
  usePlacesDirectory: () => ({ ...mockDirectoryState, refetch: refetchDirectory }),
}))

function renderPage(path = '/places') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<VerticalShell />}>
          <Route path="/places" element={<PlacesPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('PlacesPage', () => {
  beforeEach(() => {
    mockHomeState = { data: home, isLoading: false, isError: false }
    mockDirectoryState = {
      data: { rows: directory, total: directory.length, page: 1, pages: 2 },
      isLoading: false,
      isFetching: false,
      isError: false,
    }
    refetchHome.mockReset()
    refetchDirectory.mockReset()
  })

  it('renders the sixteen sections in order', () => {
    renderPage()

    const titles = [
      'Top Attractions in Ghana',
      'Popular Places to Visit',
      'Discover Hidden Gems',
      'Historical & Cultural Landmarks',
      'Explore Nature & Wildlife',
      'Places Nearby',
      'Trending Places',
      'Free Places to Explore',
      'Most Loved by Travellers',
      'Newly Added Places',
      'Perfect for Families',
      'Explore Ghana by Region',
      'Beautiful Places for Photography',
      'Recommended by Locals',
      'Places Worth Exploring',
      'Discover Something Different',
    ]
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    for (const title of titles) {
      expect(headings).toContain(title)
    }
    // Explore Ghana by Region leads the page; the discovery rails follow.
    expect(headings[0]).toBe('Explore Ghana by Region')
    expect(headings.indexOf('Top Attractions in Ghana')).toBe(1)
  })

  it('hides the hero on filtered results and keeps a compact search', () => {
    renderPage('/places?region=Central&minRating=4.5')

    expect(screen.queryByTestId('hero')).toBeNull()
    expect(screen.getByRole('search')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Search places' })).toBeInTheDocument()
  })

  it('keeps the hero on the unfiltered places home', () => {
    renderPage()
    expect(screen.getByTestId('hero')).toBeInTheDocument()
  })

  it('shows a results skeleton while the search loads, not the empty state', () => {
    mockDirectoryState = { data: undefined, isLoading: true, isFetching: true, isError: false }
    renderPage('/places?q=kakum')

    expect(document.querySelector('.places-results__skeleton')).not.toBeNull()
    expect(screen.queryByText(/No places match/)).toBeNull()
    expect(screen.getByText('Searching…')).toBeInTheDocument()
  })

  it('shows an error state with retry when the directory request fails', () => {
    mockDirectoryState = { data: undefined, isLoading: false, isFetching: false, isError: true }
    renderPage('/places?q=kakum')

    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetchDirectory).toHaveBeenCalled()
  })

  it('keeps the previous results visible (dimmed) while the next page loads', () => {
    mockDirectoryState = { ...mockDirectoryState, isFetching: true }
    renderPage('/places?q=cape')

    expect(document.querySelector('.places-grid--stale')).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Cape Coast Castle' })).toBeInTheDocument()
  })

  it('shows a home skeleton while the index loads', () => {
    mockHomeState = { data: undefined, isLoading: true, isError: false }
    renderPage()

    expect(document.querySelector('.places-home__skeleton')).not.toBeNull()
  })

  it('renders every rail with the places card, linking to the place page', () => {
    renderPage()

    const link = screen.getByRole('link', { name: /Top Attraction/ })
    expect(link).toHaveAttribute('href', '/places/top-attraction')
    expect(link.closest('.place-card')).not.toBeNull()
    expect(link.closest('.place-rail')).not.toBeNull()
    // Chips are gone from the card; the derived labels were unreliable.
    expect(screen.queryByText('Nature & wildlife')).toBeNull()
    expect(screen.queryByText('Top rated')).toBeNull()
  })

  it('uses the places heading treatment for every rail', () => {
    renderPage()

    const heading = screen.getByRole('heading', { name: 'Top Attractions in Ghana' })
    expect(heading.closest('.section-heading--places')).not.toBeNull()
  })

  it('shows a Tripadvisor score in the card footer when the API supplies one', () => {
    mockHomeState = {
      data: {
        ...home,
        rails: [{
          key: 'topAttractions',
          title: 'Top Attractions in Ghana',
          places: [{
            ...card('Top Attraction', 'top-attraction'),
            tripadvisorRating: 4.5,
            tripadvisorReviewCount: 637,
          }],
        }],
      },
      isLoading: false,
      isError: false,
    }
    renderPage()

    const score = document.querySelector('.place-card__score')
    expect(score?.textContent).toBe('4.5(637)')
    expect(score?.getAttribute('aria-label')).toContain('Tripadvisor')
  })

  it('renders the Nearby rail with the same place card as every other rail', () => {
    renderPage()

    const nearby = screen.getByRole('link', { name: /Nearby Place/ })
    expect(nearby).toHaveAttribute('href', '/places/nearby-place')
    expect(nearby.closest('.place-card')).not.toBeNull()
  })

  it('links region tiles to their filtered views', () => {
    renderPage()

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
    expect(screen.getByRole('heading', { name: 'Top Attractions in Ghana' })).toBeInTheDocument()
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
    expect(screen.getByRole('heading', { name: 'Top Attractions in Ghana' })).toBeInTheDocument()
  })
})
