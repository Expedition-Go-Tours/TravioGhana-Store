import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { LocationSearchProvider } from '../context/LocationSearchContext'
import { SearchInputProvider } from '../context/SearchInputContext'
import Hero from './Hero'

vi.mock('../hooks/useSearchAutocomplete', () => ({
  useSearchAutocomplete: (value: string) => {
    const needle = value.trim().toLowerCase()
    const suggestions = needle.startsWith('kak')
      ? [{
          id: 'attraction-Kakum National Park',
          kind: 'attraction',
          name: 'Kakum National Park',
          subtitle: 'Central Region, Ghana',
          meta: '1 tour',
          icon: '',
          badge: 'Attraction',
          score: 10,
          slug: 'kakum-national-park',
          region: 'Central',
          image: 'https://images.example.com/kakum.jpg',
        }]
      : needle.startsWith('ash')
        ? [{
            id: 'region-Ashanti Region',
            kind: 'region',
            name: 'Ashanti Region',
            subtitle: 'Ghana',
            meta: '',
            icon: '',
            badge: 'Region',
            score: 8,
            region: 'Ashanti',
          }]
        : []
    return {
      suggestions,
      isSearching: false,
      stats: { places: 0, attractions: 0, regions: 0, tours: 0 },
    }
  },
}))

vi.mock('../hooks/useRestaurantSearch', () => ({
  useRestaurantSearch: (value: string) => ({
    restaurants: value.trim().length >= 2
      ? [{
          id: 'v1',
          slug: 'the-place',
          name: 'The Place',
          neighbourhood: 'Osu',
          city: 'Accra',
          cuisines: ['Ghanaian'],
          coverPhoto: null,
          rating: 4.6,
          reviewCount: 12,
          external: null,
        }]
      : [],
    places: value.trim().toLowerCase().startsWith('acc')
      ? [{
          name: 'Accra',
          subtitle: 'Ghana',
          region: 'Greater Accra',
          latitude: 5.6,
          longitude: -0.19,
          restaurantCount: 12,
          radiusKm: 10,
          source: 'directory' as const,
        }]
      : [],
    isSearching: false,
    hasQuery: value.trim().length >= 2,
  }),
}))

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

function renderHero(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <LocationSearchProvider>
          <SearchInputProvider>
            <LocationProbe />
            <Hero />
          </SearchInputProvider>
        </LocationSearchProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function headingText() {
  return screen.getByRole('heading', { level: 1 }).textContent?.replace(/\s+/g, ' ').trim()
}

describe('shared Hero', () => {
  it('keeps the tours copy and active switch on the homepage', () => {
    renderHero('/')

    expect(headingText()).toBe('Discover the Best Things to Do in Ghana')
    expect(screen.getByPlaceholderText('Search tours by city, region or activity')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Hotels & Stays' })).toHaveAttribute('href', '/stays')
  })

  it('keeps one headline and changes the search text and active switch for restaurants', () => {
    renderHero('/restaurants')

    expect(headingText()).toBe('Discover the Best Things to Do in Ghana')
    expect(
      screen.getByText('Book tours, explore attractions and find restaurants.'),
    ).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Search by restaurant, city or cuisine')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).not.toHaveAttribute('aria-current')
  })

  it('keeps one headline and changes the search text and active switch for places', () => {
    renderHero('/places')

    expect(headingText()).toBe('Discover the Best Things to Do in Ghana')
    expect(screen.getByText('Book tours, explore attractions and find restaurants.')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Search landmarks, attractions or cities')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).not.toHaveAttribute('aria-current')
  })

  it('opens a place detail page from a places suggestion and shows its thumbnail', async () => {
    renderHero('/places')
    const input = screen.getByRole('textbox', { name: 'Where do you want to explore?' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Kakum' } })
    const option = await screen.findByRole('option', { name: /Kakum National Park/ })
    expect(option.querySelector('img')).toHaveAttribute('src', 'https://images.example.com/kakum.jpg')

    fireEvent.mouseDown(option)
    expect(screen.getByTestId('location')).toHaveTextContent('/places/kakum-national-park')
  })

  it('opens the place page when Enter names an exact place', () => {
    renderHero('/places')
    const input = screen.getByRole('textbox', { name: 'Where do you want to explore?' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Kakum National Park' } })
    fireEvent.submit(input.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/places/kakum-national-park')
  })

  it('opens the region filter when Enter names a region', () => {
    renderHero('/places')
    const input = screen.getByRole('textbox', { name: 'Where do you want to explore?' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Ashanti Region' } })
    fireEvent.submit(input.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/places?region=Ashanti')
  })

  it('falls back to a text search when Enter matches nothing', () => {
    renderHero('/places')
    const input = screen.getByRole('textbox', { name: 'Where do you want to explore?' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'waterfalls' } })
    fireEvent.submit(input.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/places?q=waterfalls')
  })

  it('reopens a saved place from the recent searches panel', async () => {
    renderHero('/places')
    const input = screen.getByRole('textbox', { name: 'Where do you want to explore?' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Kakum' } })
    fireEvent.mouseDown(await screen.findByRole('option', { name: /Kakum National Park/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/places/kakum-national-park')

    // Back on the index, open the recent panel and pick the saved place.
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.focus(input)
    fireEvent.mouseDown(screen.getByText('Kakum National Park'))

    expect(screen.getByTestId('location')).toHaveTextContent('/places/kakum-national-park')
  })

  it('routes restaurant suggestions and the submit button to restaurant URLs', () => {
    renderHero('/restaurants')
    const input = screen.getByRole('combobox', { name: 'Search restaurants by name or place' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Accra' } })
    fireEvent.mouseDown(screen.getByRole('option', { name: /The Place/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants/the-place')

    fireEvent.change(input, { target: { value: 'jollof' } })
    fireEvent.submit(input.closest('form')!)
    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?q=jollof')
  })

  it('resolves a typed city to the city facet like the tours search resolves a place', () => {
    renderHero('/restaurants')
    const input = screen.getByRole('combobox', { name: 'Search restaurants by name or place' })

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Accra' } })
    fireEvent.submit(input.closest('form')!)

    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?city=Accra')
  })

  it('shows the shared fashionable headline, stays subtitle and four-field search on /stays', () => {
    renderHero('/stays')

    expect(headingText()).toBe('Discover the Best Things to Do in Ghana')
    expect(document.querySelector('.hero-headline-emphasis')?.textContent).toBe('Ghana')
    expect(
      screen.getByText('Find hotels, apartments and unique stays in Ghana.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Destination')).toHaveValue('')
    expect(screen.getByLabelText('Destination')).toHaveAttribute(
      'placeholder',
      'Where do you want to stay?',
    )
    expect(screen.getByRole('button', { name: 'Select dates' })).toBeInTheDocument()
    expect(screen.getByLabelText('Rooms & guests')).toBeInTheDocument()
    expect(screen.getByText('Select guests')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search stays' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Hotels & Stays' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('href', '/')
  })

  it('does not submit the stays search until dates and guests are selected', () => {
    renderHero('/stays')
    const input = screen.getByLabelText('Destination')
    const search = screen.getByRole('button', { name: 'Search stays' })

    fireEvent.change(input, { target: { value: 'Accra' } })
    expect(search).toHaveAttribute('aria-disabled', 'true')
    fireEvent.submit(screen.getByRole('search'))

    expect(screen.getByTestId('location')).not.toHaveTextContent('place=Accra')
  })
})
