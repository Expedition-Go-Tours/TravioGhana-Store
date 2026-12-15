import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { ReactNode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import HomePage from './HomePage'

const fetchMock = vi.fn()

vi.mock('../lib/api', () => ({
  fetchWithAuth: (...args: unknown[]) => fetchMock(...args),
}))

// An active region search: the listing and history rails use it, but the
// homepage itself must stay Ghana-wide.
vi.mock('../context/LocationSearchContext', () => ({
  useLocationSearch: () => ({
    currentLocation: 'Greater Accra Region',
    previousLocations: ['Ashanti Region'],
    hasActiveSearch: true,
    setLocation: vi.fn(),
    resetLocation: vi.fn(),
  }),
}))

vi.mock('../components/SEO', () => ({
  default: () => null,
  buildWebSiteSchema: () => ({}),
  buildHomepageItemListSchema: () => ({}),
}))

vi.mock('../hooks/useExternalReviews', () => ({
  useExternalReviewStatsData: () => ({ data: undefined }),
  enrichToursWithCombinedStats: (tours: unknown[]) => tours,
}))

vi.mock('../components/Hero', () => ({ default: () => <div data-testid="hero" /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer data-testid="footer" /> }))
vi.mock('../components/GoogleOneTapPrompt', () => ({ default: () => null }))
vi.mock('../components/ContinuePlanningSection', () => ({ default: () => null }))
vi.mock('../components/ExternalReviewsSection', () => ({ default: () => null }))
vi.mock('../components/NewsletterSection', () => ({ default: () => null }))
vi.mock('../components/HomeSectionSkeleton', () => ({ default: () => null }))
vi.mock('../components/DestinationsModal', () => ({ default: () => null }))
vi.mock('../components/TourCardSkeleton', () => ({ default: () => null }))
vi.mock('../components/TourCard', () => ({
  default: ({ title }: { title: string }) => <div>{title}</div>,
}))

// The rails still mount; only their cards are stubbed so the test does not
// fetch a city-scoped recommended slice.
vi.mock('../components/PreviousSearchRail', () => ({
  default: ({ title }: { title: string }) => <h2>{title}</h2>,
}))

vi.mock('../components/VerticalPageTransition', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('../components/MountOnView', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

// Below-fold homepage sections are mounted on scroll and irrelevant here.
vi.mock('../components/TopRatedSection', () => ({ default: () => null }))
vi.mock('../components/SellOutSection', () => ({ default: () => null }))
vi.mock('../components/LastMinuteDealsSection', () => ({ default: () => null }))
vi.mock('../components/NewExperiencesSection', () => ({ default: () => null }))
vi.mock('../components/TopAttractionsNearbySection', () => ({ default: () => null }))
vi.mock('../components/TopRecommendationsSection', () => ({ default: () => null }))
vi.mock('../components/ToursNearYouSection', () => ({ default: () => <h2>Experiences Near You</h2> }))

const tour = {
  id: 'tour-1',
  title: 'Accra City Tour',
  slug: 'accra-city-tour',
  coverPhoto: null,
  photos: [],
  category: 'Tour',
  city: 'Accra',
  country: 'Ghana',
  averageRating: 4.8,
  reviewCount: 10,
  totalBookings: 20,
  startingPrice: 100,
  currency: 'USD',
  durationMinutes: 120,
  difficulty: 'easy',
  tags: [],
  supplier: { id: 'supplier-1', name: 'Supplier', photo: null, rating: 4.8 },
}

const homepagePayload = {
  recommended: [tour],
  topRated: [],
  sellOut: [],
  trending: [],
  new: [],
  offers: [],
  attractions: [],
  mood: [
    { keyword: 'Culture', image: null, tourCount: 3, category: 'Culture', city: 'Accra' },
  ],
  destinations: [
    {
      city: 'Accra',
      country: 'Ghana',
      tourCount: 10,
      totalBookings: 50,
      avgRating: 4.8,
      heroImage: null,
    },
  ],
  recommendedBackfill: null,
}

const ok = (payload: unknown) => ({ ok: true, status: 200, json: async () => payload })

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string) => {
    const u = String(url)
    if (u.includes('/tours/badges')) return ok({ data: { tours: [] } })
    if (u.endsWith('/homepage')) return ok({ data: homepagePayload })
    if (u.includes('/homepage/offers')) return ok({ data: { tours: [] } })
    return ok({ data: {} })
  })
})

describe('HomePage — active region search', () => {
  it('keeps every section Ghana-wide and still fetches the national homepage', async () => {
    renderPage()

    // National defaults, not "… in Greater Accra Region" overrides.
    expect(
      await screen.findByRole('heading', { name: 'Recommended For You' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'What do you want to explore?' }),
    ).toBeInTheDocument()

    // Nearby tours lead the explore/recommended sections, matching the Places
    // and Restaurants home pages.
    const headings = screen.getAllByRole('heading').map((heading) => heading.textContent)
    expect(headings.indexOf('Experiences Near You')).toBeLessThan(
      headings.indexOf('What do you want to explore?'),
    )
    expect(
      screen.getByRole('heading', { name: 'Popular Destinations' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Recommended in/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Greater Accra Region/)).not.toBeInTheDocument()

    // The search-history rails are unaffected by the homepage change.
    expect(
      screen.getByRole('heading', { name: 'Continue your search in Ashanti Region' }),
    ).toBeInTheDocument()

    // With a region active the homepage must still request the national
    // payload — never the removed city-scoped fetch.
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const urls = fetchMock.mock.calls.map((call) => String(call[0]))
    expect(urls.filter((url) => url.endsWith('/homepage'))).toHaveLength(1)
    expect(urls.some((url) => url.includes('city='))).toBe(false)
  })
})
