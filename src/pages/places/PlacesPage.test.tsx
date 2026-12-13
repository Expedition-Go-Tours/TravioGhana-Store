import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

/** The 20 discovery rails the API returns, in the prototype's order. */
const rails: PlacesHomeData['rails'] = [
  { key: 'nearby', title: 'Places Nearby', places: [card('Nearby Place', 'nearby-place')] },
  { key: 'topAttractions', title: 'Top Attractions in Ghana', places: [card('Top Attraction', 'top-attraction')] },
  { key: 'trending', title: 'Trending Places Right Now', places: [card('Trending Place', 'trending-place')] },
  { key: 'beaches', title: 'Beaches & Coastal Escapes', places: [card('Beach Place', 'beach-place')] },
  { key: 'heritage', title: 'History, Culture & Heritage', places: [card('Heritage Place', 'heritage-place')] },
  { key: 'nature', title: 'Nature & Wildlife', places: [card('Nature Place', 'nature-place')] },
  { key: 'waterfalls', title: 'Waterfalls, Lakes & Rivers', places: [card('Water Place', 'water-place')] },
  { key: 'hiddenGems', title: 'Discover Hidden Gems', places: [card('Hidden Place', 'hidden-place')] },
  { key: 'adventure', title: 'Adventure & Recreation', places: [card('Adventure Place', 'adventure-place')] },
  { key: 'family', title: 'Family-Friendly Places', places: [card('Family Place', 'family-place')] },
  { key: 'museums', title: 'Museums, Art & Galleries', places: [card('Museum Place', 'museum-place')] },
  { key: 'markets', title: 'Markets & Shopping', places: [card('Market Place', 'market-place')] },
  { key: 'parks', title: 'Parks, Gardens & Outdoor Spaces', places: [card('Park Place', 'park-place')] },
  { key: 'nightlife', title: 'Nightlife & Entertainment', places: [card('Night Place', 'night-place')] },
  { key: 'romantic', title: 'Romantic Places for Couples', places: [card('Romantic Place', 'romantic-place')] },
  { key: 'free', title: 'Free Places to Explore', places: [card('Free Place', 'free-place')] },
  { key: 'picturePerfect', title: 'Picture-Perfect Places', places: [card('Scenic Place', 'scenic-place')] },
  { key: 'localFavourites', title: 'Local Favourites', places: [card('Local Place', 'local-place')] },
  { key: 'travellersFavourites', title: "Travellers' Favourites", places: [card('Loved Place', 'loved-place')] },
  { key: 'newlyAdded', title: 'Newly Added Places', places: [card('New Place', 'new-place')] },
]

const home: PlacesHomeData = {
  moods: [
    { key: 'heritage', label: 'Heritage & History', count: 2, image: null },
    { key: 'nature', label: 'Nature & Wildlife', count: 3, image: null },
  ],
  rails,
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

// The traveller's position: the shared device fix when there is one, otherwise
// the network's city-level guess. `null` means neither is available.
let mockPosition: {
  lat: number
  lng: number
  accuracy: 'exact' | 'approximate'
  city: string | null
} | null = null
vi.mock('../../hooks/usePlacePosition', () => ({
  usePlacePosition: () => mockPosition,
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

/** jsdom ships no geolocation; without one the prompt reports an unsupported
    device and hides its action, so give the page a phone's API to talk to. */
function installGeolocation() {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: vi.fn() },
  })
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query: vi.fn(async () => ({ state: 'prompt' })) },
  })
}

describe('PlacesPage', () => {
  beforeEach(() => {
    installGeolocation()
    mockPosition = null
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

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'geolocation')
    Reflect.deleteProperty(navigator, 'permissions')
  })

  it('renders the 21 sections in the prototype order', () => {
    renderPage()

    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    // Region tiles lead, then the 20 discovery rails, exactly as ordered.
    // Without a position the Nearby slot is the location prompt, which keeps
    // the same heading and therefore the same order.
    expect(headings).toEqual([
      'Explore Ghana by Region',
      ...rails.map((rail) => rail.title),
    ])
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

  it('asks for a position instead of showing a national list under "Nearby"', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Places Nearby' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Nearby Place/ })).toBeNull()
    expect(screen.getByText(/Turn on location to fill this row/)).toBeInTheDocument()
  })

  it('renders the Nearby rail with the shared device position', () => {
    mockPosition = { lat: 5.6037, lng: -0.187, accuracy: 'exact', city: null }
    renderPage()

    const nearby = screen.getByRole('link', { name: /Nearby Place/ })
    expect(nearby).toHaveAttribute('href', '/places/nearby-place')
    expect(nearby.closest('.place-card')).not.toBeNull()
    expect(screen.queryByText(/Turn on location to fill this row/)).toBeNull()
    expect(screen.queryByText(/roughly/)).toBeNull()
  })

  it('fills Nearby from the network without asking, and says the position is approximate', () => {
    mockPosition = { lat: 5.6037, lng: -0.187, accuracy: 'approximate', city: 'Accra' }
    renderPage()

    // No prompt and no button-first row: the rail is already there…
    expect(screen.getByRole('link', { name: /Nearby Place/ })).toBeInTheDocument()
    expect(screen.queryByText(/Turn on location to fill this row/)).toBeNull()
    // …with the caveat and the offer to sharpen it.
    expect(screen.getByText(/places around Accra, roughly/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use my exact location' })).toBeInTheDocument()
  })

  it('asks for a position when Nearby is opened from the sort menu', () => {
    renderPage('/places?section=nearby')

    expect(screen.getByRole('heading', { name: 'Places Nearby' })).toBeInTheDocument()
    expect(screen.getByText(/Turn on location to fill this row/)).toBeInTheDocument()
    expect(screen.getByText('Turn on location to sort by distance')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Cape Coast Castle/ })).toBeNull()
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

    // The old `hidden-gems` link still resolves to the section it named.
    expect(screen.getByRole('heading', { name: 'Discover Hidden Gems' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Cape Coast Castle/ })).toHaveAttribute('href', '/places/cape-coast-castle')

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('heading', { name: 'Top Attractions in Ghana' })).toBeInTheDocument()
  })

  it('resolves a section key whatever case the link was written in', () => {
    renderPage('/places?section=topattractions')

    expect(screen.getByRole('heading', { name: 'Top Attractions in Ghana' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Sort' })).toHaveValue('topAttractions')
  })

  it('lists the sections in the sort menu', () => {
    renderPage('/places?q=castle')

    const sort = screen.getByRole('combobox', { name: 'Sort' })
    const options = Array.from(sort.querySelectorAll('option')).map((option) => option.textContent)
    expect(options[0]).toBe('Recommended')
    expect(options).toContain('Places Nearby')
    expect(options).toContain('Picture-Perfect Places')
    expect(options).toHaveLength(rails.length + 1)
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
