import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { FALLBACK_DECEMBER_CONFIG, HERO_TOUR_IDS } from '../../lib/decemberDeals'

const [capeCoast, accraCity, shaiHills] = HERO_TOUR_IDS
const OTHER = 'other-tour-id'

const mocks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  scrollToSection: vi.fn(),
  navigate: vi.fn(),
  warmTransition: vi.fn(),
  prefetchCheckout: vi.fn(),
  idlePrefetch: false,
  queryClient: { prefetchQuery: vi.fn() },
  transitionProps: null as null | {
    onDone: () => void
    caption?: string
    animationSrc?: string
    durationMs?: number
  },
  configLoading: false,
  heroTours: [] as TourCardData[],
  catalogue: [] as TourCardData[],
  summaryCard: null as TourCardData | null,
}))

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return { ...actual, useNavigate: () => mocks.navigate }
})

vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-query')>('@tanstack/react-query')
  return { ...actual, useQueryClient: () => mocks.queryClient }
})

vi.mock('../../lib/prefetchComboCheckout', () => ({
  prefetchComboCheckout: (...args: unknown[]) => mocks.prefetchCheckout(...args),
}))

vi.mock('../../lib/perfProfile', () => ({
  shouldIdlePrefetch: () => mocks.idlePrefetch,
}))

vi.mock('../../hooks/useDecemberDeals', () => ({
  useDecemberDealsConfig: () => ({
    config: FALLBACK_DECEMBER_CONFIG,
    isFallback: false,
    isLoading: mocks.configLoading,
  }),
  useDecemberHeroTours: () => ({ tours: mocks.heroTours, isLoading: false }),
  useDecemberCatalogue: () => ({ data: mocks.catalogue }),
  useDecemberTourSummary: (id: string | null) => ({
    card: id ? mocks.summaryCard : null,
    isLoading: false,
  }),
}))

vi.mock('../../hooks/useCountdown', () => ({
  useCountdown: () => ({ days: 1, hours: 2, minutes: 3, seconds: 4, ended: false }),
}))

vi.mock('../../lib/scrollToSection', () => ({
  scrollToSection: (...args: unknown[]) => mocks.scrollToSection(...args),
  getNavbarHeight: () => 72,
  SECTION_SCROLL_GAP: 16,
}))

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}))

vi.mock('../../components/SEO', () => ({
  default: () => null,
  SITE_URL: 'https://www.travioghana.com',
  buildBreadcrumbSchema: () => ({}),
  buildFAQSchema: () => ({}),
  buildItemListSchema: () => ({}),
}))

vi.mock('../../components/Footer', () => ({ default: () => null }))
vi.mock('./DecemberHeroCard', () => ({
  default: ({ tour }: { tour: TourCardData }) => <div>{tour.title}</div>,
}))
vi.mock('../../components/BookingTransition', () => ({
  warmBookingTransition: (...args: unknown[]) => mocks.warmTransition(...args),
  default: (props: {
    onDone: () => void
    caption?: string
    animationSrc?: string
    durationMs?: number
  }) => {
    mocks.transitionProps = props
    return <div data-testid="booking-transition">{props.caption || ''}</div>
  },
}))

import DecemberDealsPage from './DecemberDealsPage'

function makeTour(id: string, title: string): TourCardData {
  return {
    id,
    title,
    category: 'tour',
    duration: '8 hours',
    features: 'Guide',
    price: '$100',
    priceValue: 100,
    rating: '4.8',
    reviews: 10,
    location: 'Accra, Ghana',
    image: '',
    source: 'expedition-go',
    slug: id,
    specialOffers: [],
  }
}

function renderPage() {
  return render(
    <MemoryRouter>
      <DecemberDealsPage />
    </MemoryRouter>,
  )
}

function currentComboParam(): string | null {
  return new URLSearchParams(window.location.search).get('combo')
}

beforeEach(() => {
  mocks.toastSuccess.mockReset()
  mocks.toastError.mockReset()
  mocks.scrollToSection.mockReset()
  mocks.navigate.mockReset()
  mocks.warmTransition.mockReset()
  mocks.prefetchCheckout.mockReset()
  mocks.idlePrefetch = false
  mocks.queryClient.prefetchQuery.mockReset()
  mocks.transitionProps = null
  mocks.configLoading = false
  mocks.heroTours = [
    makeTour(capeCoast, 'Cape Coast Castle'),
    makeTour(accraCity, 'Accra City Tour'),
    makeTour(shaiHills, 'Shai Hills Safari'),
  ]
  mocks.catalogue = [makeTour(OTHER, 'Other Ghana Tour')]
  mocks.summaryCard = makeTour(OTHER, 'Other Ghana Tour')
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0)
    return 0
  })
  window.history.replaceState(null, '', '/december-deals')
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('DecemberDealsPage shareable combo links', () => {
  it('hydrates the builder from a shared link in canonical order and scrolls to it', async () => {
    window.history.replaceState(null, '', `/december-deals?combo=${accraCity},${capeCoast}`)

    const { container } = renderPage()

    await waitFor(() => {
      expect(container.querySelectorAll('.dd-select-card.is-selected')).toHaveLength(2)
    })
    expect(container.querySelector('.dd-summary-title')?.textContent).toBe('Combo Deal')
    expect(currentComboParam()).toBe(`${capeCoast},${accraCity}`)
    expect(mocks.scrollToSection).toHaveBeenCalledWith('combo-builder', {
      updateHash: false,
      immediate: true,
    })
  })

  it('lands immediately on a direct #hash deep link instead of gliding', async () => {
    window.history.replaceState(null, '', '/december-deals#combo-builder')

    renderPage()

    await waitFor(() => {
      expect(mocks.scrollToSection).toHaveBeenCalledWith('combo-builder', {
        updateHash: false,
        immediate: true,
      })
    })
  })

  it('restores the fourth tour for a TravioGhana Special link', async () => {
    window.history.replaceState(
      null,
      '',
      `/december-deals?combo=${OTHER},${shaiHills},${capeCoast},${accraCity}`,
    )

    const { container } = renderPage()

    await waitFor(() => {
      expect(container.querySelectorAll('.dd-select-card.is-selected')).toHaveLength(3)
    })
    expect(container.querySelector('.dd-summary-title')?.textContent).toBe('TravioGhana Special')
    expect(container.querySelector('.dd-extra-selected-title')?.textContent).toBe('Other Ghana Tour')
    expect(currentComboParam()).toBe(`${capeCoast},${accraCity},${shaiHills},${OTHER}`)
  })

  it('allows three hero tours alone to proceed as TravioGhana Special without opening the picker', async () => {
    const { container } = renderPage()

    fireEvent.click(screen.getByRole('button', { name: /Cape Coast & Kakum/ }))
    fireEvent.click(screen.getByRole('button', { name: /Accra City Tour/ }))
    fireEvent.click(screen.getByRole('button', { name: /Shai Hills Safari/ }))

    await waitFor(() => {
      expect(container.querySelector('.dd-summary-title')?.textContent).toBe('TravioGhana Special')
    })
    expect(screen.queryByPlaceholderText('Search tours by name or destination')).toBeNull()
    expect(container.querySelector('.dd-summary-discount')).toBeNull()

    const checkoutButton = screen.getByRole('button', { name: /Continue to combo checkout/i })
    expect(checkoutButton).not.toBeDisabled()
    expect(currentComboParam()).toBe(`${capeCoast},${accraCity},${shaiHills}`)
  })

  it('hydrates a shared 3-hero Special link as checkout-ready', async () => {
    window.history.replaceState(null, '', `/december-deals?combo=${shaiHills},${capeCoast},${accraCity}`)

    const { container } = renderPage()

    await waitFor(() => {
      expect(container.querySelectorAll('.dd-select-card.is-selected')).toHaveLength(3)
    })
    expect(container.querySelector('.dd-summary-title')?.textContent).toBe('TravioGhana Special')
    expect(container.querySelector('.dd-summary-discount')).toBeNull()
    expect(screen.getByRole('button', { name: /Continue to combo checkout/i })).not.toBeDisabled()
    expect(currentComboParam()).toBe(`${capeCoast},${accraCity},${shaiHills}`)
  })

  it('syncs the URL as a combo is built and removes it when the selection becomes incomplete', async () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: /Cape Coast & Kakum/ }))
    fireEvent.click(screen.getByRole('button', { name: /Accra City Tour/ }))

    await waitFor(() => {
      expect(currentComboParam()).toBe(`${capeCoast},${accraCity}`)
    })

    fireEvent.click(screen.getByRole('button', { name: /Accra City Tour/ }))

    await waitFor(() => {
      expect(currentComboParam()).toBeNull()
    })
  })

  it('clears an invalid shared combo link and explains why', async () => {
    window.history.replaceState(null, '', `/december-deals?combo=${capeCoast},does-not-exist`)

    const { container } = renderPage()

    await waitFor(() => {
      expect(currentComboParam()).toBeNull()
    })
    expect(container.querySelectorAll('.dd-select-card.is-selected')).toHaveLength(0)
    expect(mocks.toastError).toHaveBeenCalledWith(expect.stringMatching(/invalid or no longer available/i))
  })

  it('plays the Santa transition before navigating to combo checkout', async () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: /Cape Coast & Kakum/ }))
    fireEvent.click(screen.getByRole('button', { name: /Accra City Tour/ }))

    const checkoutButton = screen.getByRole('button', { name: /Continue to combo checkout/i })
    await waitFor(() => expect(checkoutButton).not.toBeDisabled())
    fireEvent.click(checkoutButton)

    expect(mocks.navigate).not.toHaveBeenCalled()
    const transition = await screen.findByTestId('booking-transition')
    expect(transition).toHaveTextContent('Preparing your combo checkout')
    expect(mocks.transitionProps?.animationSrc).toBe('/animations/santaringsthebell.lottie')
    expect(mocks.transitionProps?.durationMs).toBe(3000)
    await waitFor(() => {
      expect(mocks.warmTransition).toHaveBeenCalledWith('/animations/santaringsthebell.lottie')
    })
    // The checkout chunk + selected tour queries are warmed while the Santa
    // transition plays, so the checkout paints on the first frame after it.
    expect(mocks.prefetchCheckout).toHaveBeenCalledWith(mocks.queryClient, [capeCoast, accraCity])

    act(() => {
      mocks.transitionProps?.onDone()
    })
    expect(mocks.navigate).toHaveBeenCalledTimes(1)
    expect(mocks.navigate).toHaveBeenCalledWith(
      `/december-deals/checkout?tours=${capeCoast},${accraCity}`,
    )
  })

  it('prefetches the checkout route and selected tours on checkout-button hover/focus', async () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: /Cape Coast & Kakum/ }))
    fireEvent.click(screen.getByRole('button', { name: /Accra City Tour/ }))

    const checkoutButton = screen.getByRole('button', { name: /Continue to combo checkout/i })
    await waitFor(() => expect(checkoutButton).not.toBeDisabled())
    fireEvent.pointerEnter(checkoutButton)

    expect(mocks.prefetchCheckout).toHaveBeenCalledWith(mocks.queryClient, [capeCoast, accraCity])
  })

  it('copies a shareable builder link for the selected combo', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    renderPage()

    fireEvent.click(screen.getByRole('button', { name: /Cape Coast & Kakum/ }))
    fireEvent.click(screen.getByRole('button', { name: /Accra City Tour/ }))

    const shareButton = await screen.findByRole('button', { name: 'Share this combo link' })
    await waitFor(() => expect(shareButton).not.toBeDisabled())
    await act(async () => {
      fireEvent.click(shareButton)
    })

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const sharedUrl = new URL(writeText.mock.calls[0][0] as string)
    expect(sharedUrl.origin).toBe(window.location.origin)
    expect(sharedUrl.pathname).toBe('/december-deals')
    expect(sharedUrl.searchParams.get('combo')).toBe(`${capeCoast},${accraCity}`)
    expect(mocks.toastSuccess).toHaveBeenCalledWith(expect.stringMatching(/link copied/i))
  })
})
