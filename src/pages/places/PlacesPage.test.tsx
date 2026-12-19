import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import VerticalShell from '../../components/VerticalShell'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  buildItemListSchema: () => ({}),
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

// Where the "Nearby" sections measure from: the traveller's shared position
// when there is one, otherwise a city auto-detected from their network. There
// is no location button and no city picker to mock: the row fills itself.
let mockNearby: {
  city: string
  nearMe: boolean
  position: { lat: number; lng: number }
}
vi.mock('../../hooks/useNearbyPlace', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../hooks/useNearbyPlace')>()),
  useNearbyPlace: () => mockNearby,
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
    window.scrollTo = vi.fn()
    mockNearby = {
      city: 'Accra',
      nearMe: false,
      position: { lat: 5.6037, lng: -0.187 },
    }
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

  it('renders the 21 sections in the prototype order', () => {
    renderPage()

    const headings = Array.from(document.querySelectorAll('.places-page__inner h2')).map(
      (heading) => heading.textContent,
    )
    // Region tiles lead, then the 20 discovery rails, exactly as ordered —
    // Nearby included, because the row fills itself from a city or a position.
    expect(headings).toEqual([
      'Places Nearby',
      'Explore Ghana by Region',
      ...rails.filter((rail) => rail.key !== 'nearby').map((rail) => rail.title),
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

    expect(document.querySelector('.cat-skeleton-grid')).not.toBeNull()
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

    expect(document.querySelector('.cat-grid--stale')).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Cape Coast Castle' })).toBeInTheDocument()
  })

  it('shows a home skeleton while the index loads', () => {
    mockHomeState = { data: undefined, isLoading: true, isError: false }
    renderPage()

    expect(document.querySelector('.places-home__skeleton')).not.toBeNull()
  })

  it('stands the skeleton in for the rows it replaces', () => {
    mockHomeState = { data: undefined, isLoading: true, isError: false }
    renderPage()

    // The section rows are rails, in the rails' own column ladder — so nothing
    // moves when the data lands.
    const tracks = document.querySelectorAll('.places-home__skeleton .place-rail__track')
    expect(tracks.length).toBe(3)
    // Each placeholder card carries the real card's rows: two title lines, the
    // place row, the signature row and the ruled footer.
    const card = document.querySelector('.places-skeleton-card')
    expect(card?.querySelectorAll('.places-skeleton-line--title').length).toBe(2)
    expect(card?.querySelector('.places-skeleton-line--place')).not.toBeNull()
    expect(card?.querySelector('.places-skeleton-line--signature')).not.toBeNull()
    expect(card?.querySelectorAll('.places-skeleton-card__foot .places-skeleton-line--pill').length).toBe(2)
    // The region strip is tile-shaped, not a fixed-height block.
    expect(document.querySelector('.places-skeleton-region')).not.toBeNull()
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

  it('shows a Tripadvisor score beside the place name when the API supplies one', () => {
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

  it('fills "Places Nearby" without asking — there is no location button', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Places Nearby' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Nearby Place/ })).toBeInTheDocument()
    // No picker and nothing to click to "allow" anything: the row measures
    // from the position the network address resolved to.
    expect(screen.queryByRole('combobox', { name: 'Showing' })).toBeNull()
    expect(screen.queryByRole('button', { name: /location/i })).toBeNull()
    expect(screen.queryByText(/Turn on location/)).toBeNull()
  })

  it('lists the ranked places when Nearby is opened from the sort menu', () => {
    renderPage('/places?section=nearby')

    expect(screen.getByRole('heading', { name: 'Places Nearby' })).toBeInTheDocument()
    expect(screen.getByText(/Showing 1–2 of 2 places/)).toBeInTheDocument()
    expect(screen.queryByText(/Turn on location/)).toBeNull()
  })

  it('links region tiles to their filtered views', () => {
    renderPage()

    expect(screen.getByRole('link', { name: /Central.*places/ })).toHaveAttribute('href', '/places?region=Central')
  })

  it('opens the full region sidebar from View All, filters and navigates', async () => {
    mockHomeState = {
      data: {
        ...home,
        regions: [
          ...home.regions,
          {
            name: 'Ashanti',
            count: 12,
            tourCount: 5,
            image: null,
            slug: 'kumasi',
            topPlace: 'Manhyia Palace',
            topPlaces: ['Manhyia Palace', 'Kumasi Fort'],
          },
        ],
      },
      isLoading: false,
      isError: false,
    }
    renderPage()

    const regionSection = screen.getByRole('heading', { name: 'Explore Ghana by Region' }).closest('section')
    if (!regionSection) throw new Error('No region rail section')
    fireEvent.click(within(regionSection).getByRole('button', { name: 'View All' }))

    const dialog = screen.getByRole('dialog', { name: 'Explore Ghana by Region' })
    expect(within(dialog).getByRole('button', { name: /Central/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Ashanti/ })).toBeInTheDocument()
    expect(within(dialog).getByText('Cape Coast Castle · Kakum National Park')).toBeInTheDocument()
    expect(within(dialog).getByText('Manhyia Palace · Kumasi Fort')).toBeInTheDocument()

    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Search regions or places...' }), {
      target: { value: 'manhyia' },
    })
    expect(within(dialog).getByRole('button', { name: /Ashanti/ })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Central/ })).not.toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    fireEvent.click(within(regionSection).getByRole('button', { name: 'View All' }))
    const reopened = screen.getByRole('dialog', { name: 'Explore Ghana by Region' })
    fireEvent.click(within(reopened).getByRole('button', { name: /Ashanti/ }))

    expect(screen.getByRole('heading', { name: 'Places in Ashanti' })).toBeInTheDocument()
    const filters = screen.getByRole('complementary', { name: 'Place filters' })
    expect(within(filters).getByRole('button', { name: 'Ashanti' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('renders region tiles with a count pill and place names, not a "Top:" label', () => {
    renderPage()

    const tile = screen.getByRole('link', { name: /Central.*places/ })
    expect(tile.textContent).toContain('4 places')
    expect(tile.textContent).toContain('Cape Coast Castle · Kakum National Park')
    expect(tile.textContent).not.toContain('Top:')
  })

  it('renders the all-places results view with the browse header', () => {
    renderPage('/places?view=all')

    expect(screen.queryByTestId('hero')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Places in Ghana' })).toBeInTheDocument()
    expect(document.querySelector('.cat-results')).not.toBeNull()
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Home/Places')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('href', '/tours')
    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('href', '/places?view=all')
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('href', '/restaurants?view=all')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })

  it('keeps the browse view when filters are applied and then cleared', () => {
    renderPage('/places?view=all')

    const filters = screen.getByRole('complementary', { name: 'Place filters' })
    fireEvent.click(within(filters).getByRole('button', { name: 'Central' }))
    expect(screen.getByRole('heading', { name: 'Places in Central' })).toBeInTheDocument()
    expect(within(filters).getByRole('button', { name: 'Central' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(filters).getByRole('button', { name: 'Central' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(within(filters).getByRole('button', { name: 'Clear all' }))
    expect(screen.getByRole('heading', { name: 'Places in Ghana' })).toBeInTheDocument()
    expect(document.querySelector('.cat-results')).not.toBeNull()
  })

  it('opens the mobile filter drawer, applies filters and closes on Escape', async () => {
    renderPage('/places?view=all')

    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const dialog = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(dialog).getByRole('group', { name: 'Region' })).toBeInTheDocument()
    expect(within(dialog).getByRole('group', { name: 'Type' })).toBeInTheDocument()
    expect(within(dialog).getByRole('group', { name: 'Rating' })).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Central' }))
    expect(screen.getByRole('heading', { name: 'Places in Central' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Show 2 places/ })).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('renders result cards with category and tour count, without the description', () => {
    mockDirectoryState = {
      ...mockDirectoryState,
      data: {
        rows: [
          {
            ...card('Cape Coast Castle', 'cape-coast-castle'),
            about: 'A UNESCO site on the Atlantic coast with a difficult history.',
          },
          card('Kakum National Park', 'kakum-national-park'),
        ],
        total: 2,
        page: 1,
        pages: 1,
      },
    }
    renderPage('/places?view=all')

    expect(screen.getAllByText('Nature & Wildlife').length).toBeGreaterThan(0)
    expect(screen.getAllByText('2 tours').length).toBeGreaterThan(0)
    // The about blurb was dropped from the view-all result cards.
    expect(
      screen.queryByText('A UNESCO site on the Atlantic coast with a difficult history.'),
    ).toBeNull()
  })

  it('shows a Places near heading with a removable near chip for nearby deep links', () => {
    renderPage('/places?view=all&near=Cape%20Coast%20Castle&lat=5.1&lng=-1.2&radiusKm=50')

    expect(screen.getByRole('heading', { name: 'Places near Cape Coast Castle' })).toBeInTheDocument()
  })

  it('navigates numbered pagination pages and returns focus to the heading', () => {
    window.scrollTo = vi.fn()
    renderPage('/places?view=all')

    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))

    expect(screen.getByRole('heading', { name: 'Places in Ghana' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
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

    const filters = screen.getByRole('complementary', { name: 'Place filters' })
    fireEvent.click(within(filters).getByRole('button', { name: 'Clear all' }))
    expect(screen.getByRole('heading', { name: 'Places in Ghana' })).toBeInTheDocument()
  })

  it('resolves a section key whatever case the link was written in', () => {
    renderPage('/places?section=topattractions')

    expect(screen.getByRole('heading', { name: 'Top Attractions in Ghana' })).toBeInTheDocument()
    const collections = screen.getByRole('group', { name: 'Collections' })
    expect(within(collections).getByRole('button', { name: 'Top Attractions in Ghana' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('lists the collections in the catalogue bar', () => {
    renderPage('/places?q=castle')

    const collections = screen.getByRole('group', { name: 'Collections' })
    const options = within(collections)
      .getAllByRole('button')
      .map((button) => button.textContent)
    expect(options[0]).toBe('All places')
    expect(options).toContain('Places Nearby')
    expect(options).toContain('Picture-Perfect Places')
    expect(options).toHaveLength(rails.length + 1)
  })

  it('shows the filter rail, collections and pagination on the results view', () => {
    renderPage('/places?section=popular')

    expect(screen.getByRole('group', { name: 'Region' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Type' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Rating' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Collections' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Places pages' })).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })

  it('shows the filtered results view and clears filters in place', () => {
    renderPage('/places?q=castle')

    expect(screen.getByRole('heading', { name: 'Places matching “castle”' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Cape Coast Castle/ })).toHaveAttribute('href', '/places/cape-coast-castle')

    const filters = screen.getByRole('complementary', { name: 'Place filters' })
    fireEvent.click(within(filters).getByRole('button', { name: 'Clear all' }))
    expect(screen.getByRole('heading', { name: 'Places in Ghana' })).toBeInTheDocument()
  })
})
