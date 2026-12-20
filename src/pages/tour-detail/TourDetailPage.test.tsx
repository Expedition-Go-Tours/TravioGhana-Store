import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { ReactNode } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TourDetailPage from './TourDetailPage'
import { TOUR_TAB_IDS } from './tourTabs'
import { useExpeditionTour } from '../../hooks/useExpeditionTours'

vi.mock('framer-motion', () => {
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  return {
    motion: new Proxy({}, { get: () => Box }),
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  }
})

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: string | { defaultValue?: string }) =>
      typeof options === 'string' ? options : (options?.defaultValue ?? key),
    i18n: { language: 'en' },
  }),
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock('../../components/Footer', () => ({ default: () => <footer>FOOTER</footer> }))
vi.mock('../../components/SEO', () => ({
  SITE_URL: 'https://www.travioghana.com',
  default: () => null,
  buildProductSchema: () => ({}),
  buildBreadcrumbSchema: () => ({}),
}))
vi.mock('./Breadcrumb', () => ({ default: () => null }))
vi.mock('./TourImageGallery', () => ({ default: () => <div data-testid="gallery" /> }))
vi.mock('./TourHeader', () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}))
vi.mock('./TourQuickFacts', () => ({ default: () => null }))
vi.mock('./BookingWidget', () => ({ default: () => <div data-testid="booking-widget" /> }))
vi.mock('./RelatedTours', () => ({ default: () => null }))
vi.mock('./StickyNavHeader', () => ({ default: () => null }))
vi.mock('./TourItineraryPreview', () => ({ default: () => null }))
vi.mock('./OverviewSection', () => ({ default: () => <div>OVERVIEW PANEL</div> }))
vi.mock('./DetailsSection', () => ({
  default: ({ sections }: { sections: Array<{ key: string; title: string }> }) => (
    <div>
      ADDITIONAL PANEL
      {sections.map((section) => (
        <div key={section.key} data-testid={`details-row-${section.key}`}>{section.title}</div>
      ))}
    </div>
  ),
  buildIncludedExcludedContent: () => null,
  buildAboutContent: () => null,
  buildMeetingPickupContent: () => null,
  buildAccessibilityContent: () => null,
  buildCancellationContent: () => null,
  buildNotSuitableContent: () => null,
  buildNotAllowedContent: () => null,
  buildKnowBeforeContent: () => null,
}))
vi.mock('./ReviewsSection', () => ({ default: () => <div>REVIEWS PANEL</div> }))
vi.mock('./SupplierSection', () => ({ default: () => <div>SUPPLIER PANEL</div> }))

vi.mock('../../lib/ga4Ecommerce', () => ({ trackViewItem: vi.fn() }))
vi.mock('../../context/ContinuePlanningContext', () => ({
  useContinuePlanning: () => ({ addToContinuePlanning: vi.fn() }),
  toContinuePlanningItem: (item: unknown) => item,
}))
vi.mock('../../context/WishlistContext', () => ({
  useWishlist: () => ({
    isInWishlist: () => false,
    addToWishlist: vi.fn(),
    removeFromWishlist: vi.fn(),
  }),
}))
vi.mock('../../hooks/useBackNavigation', () => ({ useBackNavigation: () => vi.fn() }))
vi.mock('../../hooks/useTourTrust', () => ({ useTourTrust: () => ({ data: null }) }))
vi.mock('../../hooks/useSupplierTourCount', () => ({ useSupplierTourCount: () => ({ data: 4 }) }))
vi.mock('../../hooks/useSupplierTours', () => ({ useSupplierTours: () => ({ data: [] }) }))
vi.mock('../../hooks/useExpeditionReviews', () => ({
  useExpeditionTourReviews: () => ({ data: { reviews: [] } }),
  useCreateReview: () => ({ mutate: vi.fn() }),
}))
vi.mock('../../hooks/useExpeditionBookings', () => ({
  useTourAvailability: () => ({ data: [], isFetching: false }),
  useReviewableBookingForTour: () => ({ data: null }),
}))
vi.mock('../../hooks/useExpeditionTours', () => ({
  useExpeditionTour: vi.fn(),
  useSimilarTours: () => ({ data: [] }),
}))
vi.mock('../../hooks/useExternalReviews', () => ({
  useTourExternalReviews: () => ({ reviews: [] }),
  useTourExternalProducts: () => ({ products: [] }),
  useTourExternalFeaturedReviews: () => ({ reviews: [] }),
  useExternalReviewStats: () => ({ data: null }),
  combineReviewStats: () => ({ rating: 4.8, reviewCount: 10 }),
  aggregateProducts: () => ({}),
  aggregateResolvedDistribution: () => null,
  scaleDistribution: (distribution: unknown) => distribution,
  operatorProofForTour: () => null,
  COUNTED_SOURCES: [],
}))

const mockTour = {
  id: 'tour-1',
  title: 'Cape Coast Castle Tour',
  slug: 'cape-coast-castle-tour',
  price: 90,
  rating: 4.8,
  reviewCount: 10,
  duration: '8 hours',
  location: 'Cape Coast, Central Region',
  supplierName: 'Expedition-Go Tours Ltd',
  category: 'Cultural',
  images: [],
  description: 'A day at the castles.',
  shortDescription: 'A day at the castles.',
  highlights: ['Walk through Cape Coast Castle'],
  included: [],
  excluded: [],
  itinerary: [],
  specialOffers: [],
  bookingFlow: 'INTERNAL',
}

type Rect = Pick<DOMRect, 'top' | 'bottom' | 'height'>

function stubRect(el: Element, top: number): void {
  const rect: Rect = { top, bottom: top + 200, height: 200 }
  el.getBoundingClientRect = () => rect as DOMRect
}

function getPanels() {
  return {
    overview: document.getElementById(TOUR_TAB_IDS.overview) as HTMLElement,
    additional: document.getElementById(TOUR_TAB_IDS.additional) as HTMLElement,
    reviews: document.getElementById(TOUR_TAB_IDS.reviews) as HTMLElement,
    supplier: document.getElementById(TOUR_TAB_IDS.supplier) as HTMLElement,
  }
}

function tabButton(name: string) {
  return screen.getByRole('button', { name })
}

async function renderPage(path = '/tour/tour-1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/tour/:tourId" element={<TourDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

  await screen.findByText('OVERVIEW PANEL')
  // The page resets the active tab via a 0ms timer on mount; let it land before
  // tests drive scroll positions.
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })

  const tabs = document.querySelector('.tour-detail-tabs') as HTMLElement
  Object.defineProperty(tabs, 'offsetHeight', { configurable: true, value: 48 })
  stubRect(tabs, 100)
  return result
}

beforeEach(() => {
  vi.mocked(useExpeditionTour).mockReturnValue({
    data: mockTour,
    isLoading: false,
    isError: false,
    isFetching: false,
  } as unknown as ReturnType<typeof useExpeditionTour>)

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
  window.scrollTo = vi.fn()
  window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    cb(0)
    return 0
  }) as typeof window.requestAnimationFrame
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('TourDetailPage tab scroll-spy', () => {
  it('renders every tab panel in one scroll flow', async () => {
    await renderPage()

    expect(screen.getByText('OVERVIEW PANEL')).toBeInTheDocument()
    expect(screen.getByText('ADDITIONAL PANEL')).toBeInTheDocument()
    expect(screen.getByText('REVIEWS PANEL')).toBeInTheDocument()
    expect(screen.getByText('SUPPLIER PANEL')).toBeInTheDocument()
  })

  it('ends the Overview at the itinerary and starts Key info with travellers loved', async () => {
    await renderPage()

    const overview = document.getElementById(TOUR_TAB_IDS.overview) as HTMLElement
    const keyInfo = document.getElementById(TOUR_TAB_IDS.additional) as HTMLElement

    // The travellers carousel is the first block of Key info now.
    expect(keyInfo).toContainElement(screen.getByText('OVERVIEW PANEL'))
    expect(overview).not.toContainElement(screen.getByText('OVERVIEW PANEL'))
  })

  it('starts the Key info rows with the full description, then highlights and inclusions', async () => {
    await renderPage()

    const rows = screen.getAllByTestId(/^details-row-/)
    expect(rows[0]).toHaveAttribute('data-testid', 'details-row-description')
    expect(rows[0]).toHaveTextContent('tourDetail.fullDescription')
    expect(rows[1]).toHaveAttribute('data-testid', 'details-row-highlights')
    expect(rows[1]).toHaveTextContent('tourDetail.highlights')
    expect(rows[2]).toHaveAttribute('data-testid', 'details-row-included')
    expect(rows.some((row) => row.dataset.testid === 'details-row-notSuitable')).toBe(true)
  })

  it('moves the highlight to the next tab as panels cross the sticky line — and back', async () => {
    await renderPage()
    const panels = getPanels()

    stubRect(panels.overview, -500)
    stubRect(panels.additional, 100)
    stubRect(panels.reviews, 2000)
    stubRect(panels.supplier, 3000)

    act(() => { window.dispatchEvent(new Event('scroll')) })
    await waitFor(() =>
      expect(tabButton('tourDetail.additionalInformation')).toHaveAttribute('aria-pressed', 'true'),
    )

    stubRect(panels.additional, -100)
    stubRect(panels.reviews, 100)
    act(() => { window.dispatchEvent(new Event('scroll')) })
    await waitFor(() =>
      expect(tabButton('sections.reviews')).toHaveAttribute('aria-pressed', 'true'),
    )

    stubRect(panels.reviews, 2000)
    stubRect(panels.additional, 100)
    act(() => { window.dispatchEvent(new Event('scroll')) })
    await waitFor(() =>
      expect(tabButton('tourDetail.additionalInformation')).toHaveAttribute('aria-pressed', 'true'),
    )
  })

  it('scrolls to the clicked panel and keeps its highlight during the glide', async () => {
    await renderPage()
    const panels = getPanels()
    stubRect(panels.supplier, 900)

    fireEvent.click(tabButton('tourDetail.supplier'))

    await waitFor(() => expect(window.scrollTo).toHaveBeenCalledTimes(1))
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 900 - 48 - 64,
      behavior: 'smooth',
    })
    expect(tabButton('tourDetail.supplier')).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens on the reviews panel for the #reviews return link', async () => {
    await renderPage('/tour/tour-1#reviews')

    await waitFor(() => expect(window.scrollTo).toHaveBeenCalled())
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }))
    expect(tabButton('sections.reviews')).toHaveAttribute('aria-pressed', 'true')
  })
})
