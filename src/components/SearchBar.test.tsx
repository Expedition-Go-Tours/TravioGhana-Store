import { describe, expect, it, vi, afterEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LocationSearchProvider } from '../context/LocationSearchContext'
import { SearchInputProvider } from '../context/SearchInputContext'
import SearchBar from './SearchBar'

vi.mock('../hooks/useSearchAutocomplete', () => {
  // Stable references: a fresh array per call would re-trigger SearchBar's
  // suggestions effect and reopen the dropdown after a scroll-close.
  const KAKUM = [
    {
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
    },
  ]
  const NONE: unknown[] = []
  return {
    useSearchAutocomplete: (value: string) => ({
      suggestions: value.trim().toLowerCase().startsWith('kak') ? KAKUM : NONE,
      isSearching: false,
      stats: { places: 0, attractions: 0, regions: 0, tours: 0 },
    }),
  }
})

vi.mock('../hooks/useRestaurantSearch', () => {
  const EMPTY = { restaurants: [], places: [], isSearching: false, hasQuery: false }
  return {
    useRestaurantSearch: () => EMPTY,
  }
})

vi.mock('../hooks/useRecentSearches', () => {
  const NO_RECENTS = {
    recentSearches: [],
    addSearch: () => {},
    removeSearch: () => {},
    clearAll: () => {},
  }
  return {
    useRecentSearches: () => NO_RECENTS,
  }
})

function renderSearchBar() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/places']}>
        <LocationSearchProvider>
          <SearchInputProvider>
            <SearchBar variant="places" />
          </SearchInputProvider>
        </LocationSearchProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function mockRect(rect: Partial<DOMRect>) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
    ...rect,
  } as DOMRect)
}

function dropdown() {
  return document.querySelector('#search-dropdown')
}

async function openDropdownWithQuery() {
  renderSearchBar()
  const input = screen.getByRole('textbox')
  fireEvent.change(input, { target: { value: 'kak' } })
  await waitFor(() => expect(dropdown()).toBeTruthy())
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SearchBar dropdown persistence', () => {
  it('keeps the places dropdown open when the page is swiped slightly', async () => {
    await openDropdownWithQuery()

    // A small swipe: the search bar is still comfortably on screen.
    mockRect({ top: 120, bottom: 180 })
    window.dispatchEvent(new Event('scroll'))

    await waitFor(() => expect(dropdown()).toBeTruthy())
    expect(screen.getByText('Kakum National Park')).toBeInTheDocument()
  })

  it('keeps the dropdown open while the search bar is anywhere in the viewport', async () => {
    await openDropdownWithQuery()

    // Scrolled far but the bar itself is still visible near the bottom edge.
    mockRect({ top: 700, bottom: 760 })
    window.dispatchEvent(new Event('scroll'))

    await waitFor(() => expect(dropdown()).toBeTruthy())
  })

  it('closes the dropdown once the search bar scrolls out of view', async () => {
    await openDropdownWithQuery()

    // The hero (and search bar) scrolled fully above the viewport.
    mockRect({ top: -520, bottom: -460 })
    window.dispatchEvent(new Event('scroll'))

    await waitFor(() => expect(dropdown()).toBeNull())
  })
})
