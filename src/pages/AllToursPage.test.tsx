import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import type { ReactNode } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AllToursPage from './AllToursPage'
import { useAllExpeditionTours, type TourCardData } from '../hooks/useExpeditionTours'
import { useSectionTourIds } from '../hooks/useHomepageSections'

vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children?: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useReducedMotion: () => false,
}))

vi.mock('../components/TourCard', () => ({
  default: ({ title, supplierName }: { title: string; supplierName?: string | null }) => (
    <div className="tour-card" data-supplier={supplierName ?? ''}>{title}</div>
  ),
}))

vi.mock('../components/TourCardSkeleton', () => ({
  default: () => <div className="tour-card-skeleton" />,
}))

vi.mock('../components/NoToursEmptyState', () => ({
  default: () => <div data-testid="empty-state" />,
}))

vi.mock('../components/Footer', () => ({
  default: () => <footer data-testid="footer" />,
}))

const seoCapture = vi.hoisted(() => ({ robots: undefined as string | undefined }))

vi.mock('../components/SEO', () => ({
  default: ({ robots }: { robots?: string }) => {
    seoCapture.robots = robots
    return null
  },
  buildItemListSchema: () => ({}),
  buildBreadcrumbSchema: () => ({}),
}))

vi.mock('@/components/shared/OptimizedImage', () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt} />,
}))

vi.mock('../context/LocationSearchContext', () => ({
  useLocationSearch: () => ({ currentLocation: null, setLocation: vi.fn() }),
}))

vi.mock('../hooks/useExpeditionTours', () => ({
  useAllExpeditionTours: vi.fn(),
  useTourFilterOptions: () => ({ data: { destinations: [], categories: [] } }),
}))

vi.mock('../hooks/useHomepageSections', () => ({
  useSectionTourIds: vi.fn(),
  useHomepageOffers: () => ({ data: [] }),
  useAttractionTours: () => ({ data: undefined, isLoading: false }),
  useLikelySellOut: () => ({ data: [] }),
}))

vi.mock('../hooks/useTourDescriptions', () => ({
  useTourDescriptionsByIds: () => new Map(),
}))

const mockAllTours = vi.mocked(useAllExpeditionTours)
const mockSectionIds = vi.mocked(useSectionTourIds)

const tourCard = (id: string, title: string): TourCardData => ({
  id,
  title,
  category: 'Tour',
  duration: '2 hours',
  features: '',
  price: '$100',
  rating: '4.8',
  reviews: 10,
  location: 'Accra, Ghana',
  image: `https://img/${id}.jpg`,
  source: 'expedition-go',
  slug: id,
  supplierName: 'Expedition-Go Tours LTD',
  durationMinutes: 120,
  priceValue: 100,
  ratingValue: 4.8,
})

function renderPage(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AllToursPage />
    </MemoryRouter>,
  )
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  mockAllTours.mockReset()
  mockSectionIds.mockReset()
  seoCapture.robots = undefined

  mockAllTours.mockReturnValue({
    data: { tours: [tourCard('t1', 'Recommended Tour'), tourCard('t2', 'Other Tour')] },
    isPending: false,
    isError: false,
    error: null,
  } as unknown as ReturnType<typeof useAllExpeditionTours>)

  // The real hook is disabled (no data) without a section; only section views
  // are filtered through the curated id list.
  mockSectionIds.mockImplementation(
    (section) =>
      ({ data: section ? ['t1'] : undefined }) as unknown as ReturnType<typeof useSectionTourIds>,
  )
})

describe('AllToursPage — browse header', () => {
  it('renders the breadcrumb and browse-mode vertical tabs', () => {
    renderPage('/tours')

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Home/Tours & Activities')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('href', '/tours')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('href', '/places?view=all')
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('href', '/restaurants?view=all')
  })
})

describe('AllToursPage — Top Recommendations section', () => {
  it('shows the section as a highlighted sidebar filter and renders the homepage cards variant', () => {
    const { container } = renderPage('/tours?section=Top%20Recommendations')

    // The section is part of the sidebar collection filter, not a horizontal chip.
    const collection = screen.getByRole('group', { name: 'Collection' })
    expect(within(collection).getByRole('button', { name: 'Top Recommendations' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // The curated ids come from the backend cache that knows this content as
    // "Recommended" — the chip and URL keep the user-facing name.
    expect(mockSectionIds).toHaveBeenCalledWith('Recommended')

    // Cards use the shared grid in its cards layout (stacked mobile design on
    // desktop), not the standard All Tours card grid.
    expect(container.querySelector('.top-recs-grid--cards')).not.toBeNull()
    expect(container.querySelector('.all-tours-grid')).toBeNull()
    expect(screen.getByText('Recommended Tour')).toBeInTheDocument()
    // The section filter narrowed the list to the curated tour.
    expect(screen.queryByText('Other Tour')).not.toBeInTheDocument()
  })

  it('keeps the standard tour card grid (and no section chip) for plain All Tours', () => {
    const { container } = renderPage('/tours')

    expect(container.querySelector('.all-tours-grid')).not.toBeNull()
    expect(container.querySelector('.top-recs-grid--cards')).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Top Recommendations', pressed: true }),
    ).toBeNull()
    expect(screen.getByText('Recommended Tour')).toBeInTheDocument()
    expect(screen.getByText('Other Tour')).toBeInTheDocument()
    expect(mockSectionIds).toHaveBeenCalledWith('')
  })

  it('passes supplierName to section cards so combined review stats can match', () => {
    const { container } = renderPage('/tours?section=Recommended')

    expect(container.querySelector('.tour-card')?.getAttribute('data-supplier')).toBe('Expedition-Go Tours LTD')
  })
})

describe('AllToursPage — sidebar filters', () => {
  it('uses the sidebar instead of a horizontal filter bar and filters with the price range', () => {
    const { container } = renderPage('/tours')

    const filters = screen.getByRole('complementary', { name: 'Tour filters' })
    expect(within(filters).getByRole('group', { name: 'Sort' })).toBeInTheDocument()
    expect(within(filters).getByRole('group', { name: 'Price' })).toBeInTheDocument()
    expect(container.querySelector('.cat-chips')).toBeNull()

    expect(within(filters).getByRole('slider', { name: 'Minimum price' })).toBeInTheDocument()
    expect(within(filters).getByRole('slider', { name: 'Maximum price' })).toBeInTheDocument()
    fireEvent.change(within(filters).getByRole('spinbutton', { name: 'Maximum price amount' }), {
      target: { value: '50' },
    })

    // Both fixture tours cost $100, so the $0-$50 range removes them.
    expect(screen.getByTestId('empty-state')).toBeInTheDocument()
    expect(screen.queryByText('Recommended Tour')).toBeNull()
    expect(screen.queryByText('Other Tour')).toBeNull()
  })
})

describe('AllToursPage — pagination', () => {
  beforeEach(() => {
    // 13 tours → 2 pages, so both pagination buttons are meaningful.
    mockAllTours.mockReturnValue({
      data: { tours: Array.from({ length: 13 }, (_, i) => tourCard(`t${i}`, `Tour ${i}`)) },
      isPending: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useAllExpeditionTours>)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns to the top of the page (and the heading) when the page changes', async () => {
    // jsdom has no scroll implementation: spy on scrollTo so the assertion can
    // verify the target, and so nothing trips the "Not implemented" path.
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

    const { container } = renderPage('/tours')
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
    // Focus travels with the page: keyboard users aren't stranded on the
    // off-screen button at the bottom of the list.
    expect(document.activeElement).toBe(container.querySelector('h1.all-tours-title'))

    scrollSpy.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))

    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })
})

describe('AllToursPage — nearby coordinate context', () => {
  it('passes nearLat/nearLng through and sorts Closest by true distance', () => {
    const farTour = { ...tourCard('far', 'Far Tour'), distanceKm: 180, ratingValue: 5 }
    const nearTour = { ...tourCard('near', 'Near Tour'), distanceKm: 12, ratingValue: 4 }
    mockAllTours.mockReturnValue({
      data: { tours: [farTour, nearTour] },
      isPending: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useAllExpeditionTours>)

    const { container } = renderPage('/tours?nearLat=5.6037&nearLng=-0.187')

    expect(mockAllTours).toHaveBeenCalledWith(expect.objectContaining({
      near: '',
      nearLat: 5.6037,
      nearLng: -0.187,
    }))
    const titles = [...container.querySelectorAll('.tour-card')].map((el) => el.textContent)
    expect(titles).toEqual(['Near Tour', 'Far Tour'])
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('near you')
  })
})

describe('AllToursPage — place query robots', () => {
  function withPlaceScope(mode: 'place' | 'region-fallback' | 'text', tours = [tourCard('t1', 'Tour')]) {
    mockAllTours.mockReturnValue({
      data: {
        tours,
        placeScope: { requested: 'Accra', mode, fallbackRegion: mode === 'region-fallback' ? 'Greater Accra' : null },
      },
      isPending: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useAllExpeditionTours>)
  }

  it('remains indexable when the place resolves and has tours', () => {
    withPlaceScope('place')
    renderPage('/tours?place=Accra')
    expect(seoCapture.robots).toBeUndefined()
  })

  it('does not emit noindex for unresolved place fallback queries', () => {
    withPlaceScope('text')
    renderPage('/tours?place=Atlantis')
    expect(seoCapture.robots).toBeUndefined()
  })

  it('emits noindex, follow for a destination query with zero tours', () => {
    withPlaceScope('place', [])
    renderPage('/tours?place=Accra')
    expect(seoCapture.robots).toBe('noindex, follow')
  })
})
