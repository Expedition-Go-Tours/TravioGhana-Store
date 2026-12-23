import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter, createMemoryRouter, RouterProvider } from 'react-router-dom'

/**
 * The navbar's supplier CTA changes meaning with approval status: it opens the
 * marketing "List an Experience" page for everyone else, and the supplier's own
 * portal for an approved supplier. It used to keep the same megaphone icon in
 * both states, which made "Supplier dashboard" look like the marketing link —
 * these tests pin the icon to the state (desktop and mobile drawer), and pin
 * where each state sends you: the portal in a new tab, the marketing page
 * in-app.
 */

const state = vi.hoisted(() => ({
  approved: false,
  profile: null as { status: string } | null,
  hasActiveSearch: false,
  setLocation: vi.fn(),
  resetLocation: vi.fn(),
  clearContinuePlanning: vi.fn(),
  restaurantPlaces: [] as Array<Record<string, unknown>>,
  tourWishlistCount: 0,
  restaurantWishlistCount: 0,
  placeWishlistCount: 0,
  savedStayItems: [] as Array<{ id: string }>,
  stayBookings: [] as Array<Record<string, unknown>>,
  tourBookingsCount: 0,
  navigate: vi.fn(),
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string | { defaultValue?: string }) => {
      const strings: Record<string, string> = {
        'nav.supplierDashboard': 'Supplier dashboard',
        'nav.listAnExperience': 'List an Experience',
        'nav.supplierDashboardSub': 'Manage your listings',
        'nav.listAnExperienceSub': 'Become a supplier and start earning',
        'nav.resetToDefault': 'Reset to default',
      }
      if (strings[key]) return strings[key]
      if (typeof fallback === 'string') return fallback
      return fallback?.defaultValue ?? key
    },
  }),
}))

vi.mock('../hooks/useSupplierStatus', () => ({
  useSupplierStatus: () => ({ profile: state.profile, isApproved: state.approved }),
}))

vi.mock('../lib/auth', () => ({
  getStoredAuthUser: () => ({
    uid: 'test-user',
    email: 'supplier@example.com',
    displayName: 'Test Supplier',
    photoURL: null,
  }),
  // Read by lib/supplier when it builds the SSO hand-off URL.
  getStoredAuthTokens: () => ({ accessToken: 'access-123', refreshToken: 'refresh-456' }),
  subscribeToAuthState: () => Promise.resolve(() => {}),
  signOutUser: () => Promise.resolve(),
}))

vi.mock('../hooks/useExpeditionBookings', () => ({
  useMyBookingsCount: () => ({ data: state.tourBookingsCount }),
}))

vi.mock('../hooks/useSavedStays', () => ({
  useSavedStays: () => ({
    saved: state.savedStayItems.map((item) => item.id),
    items: state.savedStayItems,
    stays: state.savedStayItems,
    isSaved: () => false,
    toggle: () => true,
  }),
  hydrateSavedStay: vi.fn(),
}))

vi.mock('../hooks/useMyStayBookings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useMyStayBookings')>()
  return {
    ...actual,
    useMyStayBookings: () => ({ data: state.stayBookings }),
  }
})

vi.mock('../contexts/CurrencyContext', () => ({
  useCurrency: () => ({ currency: { code: 'USD', symbol: '$' } }),
  availableCurrencies: [
    { code: 'USD', symbol: '$', label: 'US Dollar' },
    { code: 'GHS', symbol: '₵', label: 'Ghanaian Cedi' },
  ],
}))

// Capture navigation targets without losing the real router (route-derived
// classes and useLocation must keep working).
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => state.navigate }
})

vi.mock('../context/WishlistContext', () => ({
  useWishlist: () => ({
    wishlistCount: state.tourWishlistCount + state.restaurantWishlistCount + state.placeWishlistCount,
    tourWishlistCount: state.tourWishlistCount,
    restaurantWishlistCount: state.restaurantWishlistCount,
    placeWishlistCount: state.placeWishlistCount,
  }),
}))


vi.mock('../context/SearchInputContext', async () => {
  const React = await import('react')
  return {
    useSearchInput: () => {
      const [searchValue, setSearchValue] = React.useState('')
      return { searchValue, setSearchValue }
    },
  }
})

vi.mock('../context/LocationSearchContext', () => ({
  useLocationSearch: () => ({
    hasActiveSearch: state.hasActiveSearch,
    setLocation: state.setLocation,
    resetLocation: state.resetLocation,
  }),
}))

vi.mock('../context/ContinuePlanningContext', () => ({
  useContinuePlanning: () => ({ clearContinuePlanning: state.clearContinuePlanning }),
}))

vi.mock('../hooks/useSearchAutocomplete', () => ({
  useSearchAutocomplete: () => ({ suggestions: [], isSearching: false }),
}))

vi.mock('../hooks/useRestaurantSearch', () => ({
  useRestaurantSearch: () => ({
    restaurants: [],
    places: state.restaurantPlaces,
    isSearching: false,
    hasQuery: false,
  }),
}))

vi.mock('../hooks/useRecentSearches', () => ({
  useRecentSearches: () => ({ recentSearches: [], addSearch: vi.fn(), removeSearch: vi.fn(), clearAll: vi.fn() }),
}))

import Navbar from './Navbar'

function renderNavbar(): HTMLElement {
  return render(
    <MemoryRouter>
      <Navbar onOpenAuth={() => {}} />
    </MemoryRouter>,
  ).container
}

/** Renders the navbar at a specific route so route-derived classes can be asserted. */
function renderNavbarAt(path: string): HTMLElement {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Navbar onOpenAuth={() => {}} />
    </MemoryRouter>,
  ).container
}

/** The icon inside the CTA's icon box (classes come from lucide: `lucide-<name>`). */
function ctaIconClass(container: HTMLElement, boxSelector: string): string {
  return container.querySelector(`${boxSelector} svg`)?.getAttribute('class') ?? ''
}

function openMobileMenu(container: HTMLElement) {
  fireEvent.click(container.querySelector('.nav-hamburger') as Element)
}

describe('Navbar supplier CTA', () => {
  beforeEach(() => {
    state.approved = false
    window.localStorage.clear()
    cleanup()
  })

  it('shows the marketing megaphone and label to a non-supplier', () => {
    const container = renderNavbar()
    const iconClass = ctaIconClass(container, '.nav-list-experience-icon')

    expect(iconClass).toContain('lucide-megaphone')
    expect(iconClass).not.toContain('lucide-layout-dashboard')
    expect(screen.getAllByText('List an Experience').length).toBeGreaterThan(0)
  })

  it('swaps to a dashboard icon and label for an approved supplier', () => {
    state.approved = true
    const container = renderNavbar()
    const iconClass = ctaIconClass(container, '.nav-list-experience-icon')

    expect(iconClass).toContain('lucide-layout-dashboard')
    expect(iconClass).not.toContain('lucide-megaphone')
    expect(screen.getAllByText('Supplier dashboard').length).toBeGreaterThan(0)
  })

  it('uses the megaphone in the mobile drawer when the user is not a supplier', () => {
    const container = renderNavbar()
    openMobileMenu(container)

    expect(ctaIconClass(container, '.nav-mobile-list-experience-icon')).toContain('lucide-megaphone')
  })

  it('uses the dashboard icon in the mobile drawer for an approved supplier', () => {
    state.approved = true
    const container = renderNavbar()
    openMobileMenu(container)

    expect(ctaIconClass(container, '.nav-mobile-list-experience-icon')).toContain('lucide-layout-dashboard')
  })
})

/**
 * Where the CTA sends you. An approved supplier is leaving the storefront to do
 * work in their own dashboard, so the portal opens in a new tab and the store
 * stays put behind it — a same-tab load left them with no way back but the
 * browser's back button. The marketing page is a page *of this site*, so it
 * keeps routing in-app.
 */
describe('Navbar supplier CTA hand-off', () => {
  const realLocation = window.location
  let assign: ReturnType<typeof vi.fn>

  beforeEach(() => {
    state.approved = false
    state.profile = null
    window.localStorage.clear()
    cleanup()
    assign = vi.fn()
    // jsdom refuses real navigation; nothing else in Navbar reads window.location.
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { ...realLocation, assign },
    })
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, writable: true, value: realLocation })
    vi.restoreAllMocks()
  })

  /** Clicks the desktop CTA and lets the async hand-off settle. */
  async function clickCta() {
    const container = renderNavbar()
    fireEvent.click(container.querySelector('.nav-list-experience') as Element)
    await vi.waitFor(() => expect(window.open).toHaveBeenCalled())
  }

  it('opens the portal in a new tab instead of replacing the storefront', async () => {
    state.approved = true
    state.profile = { status: 'APPROVED' }
    vi.spyOn(window, 'open').mockImplementation(() => ({}) as Window)

    await clickCta()

    expect(window.open).toHaveBeenCalledTimes(1)
    const [url, target] = (window.open as ReturnType<typeof vi.spyOn>).mock.calls[0]
    expect(target).toBe('_blank')
    expect(url).toContain('/auth/callback?')
    expect(url).toContain('accessToken=access-123')
    expect(assign).not.toHaveBeenCalled()
  })

  it('cuts the new tab off from window.opener', async () => {
    state.approved = true
    state.profile = { status: 'APPROVED' }
    const tab = { opener: window } as unknown as Window
    vi.spyOn(window, 'open').mockImplementation(() => tab)

    await clickCta()

    expect(tab.opener).toBeNull()
  })

  it('still reaches the portal when a popup blocker refuses the new tab', async () => {
    state.approved = true
    state.profile = { status: 'APPROVED' }
    // A blocked popup is the one case where window.open returns null.
    vi.spyOn(window, 'open').mockImplementation(() => null)

    const container = renderNavbar()
    fireEvent.click(container.querySelector('.nav-list-experience') as Element)
    await vi.waitFor(() => expect(assign).toHaveBeenCalledTimes(1))

    // Same SSO URL, just loaded in this tab rather than dropped on the floor.
    expect(assign.mock.calls[0][0]).toContain('/auth/callback?')
  })

  it('keeps the marketing page in-app for everyone else', async () => {
    state.approved = false
    const open = vi.spyOn(window, 'open').mockImplementation(() => ({}) as Window)

    const container = renderNavbar()
    fireEvent.click(container.querySelector('.nav-list-experience') as Element)
    await Promise.resolve()

    expect(open).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('Navbar route classes', () => {
  beforeEach(() => {
    state.approved = false
    window.localStorage.clear()
    cleanup()
  })

  it('does not apply the tour-detail column class on the All Tours listing', () => {
    const container = renderNavbarAt('/tours')

    expect(container.querySelector('.navbar')?.classList.contains('navbar--tour-detail')).toBe(false)
  })

  it('applies the tour-detail column class on a tour detail route', () => {
    const container = renderNavbarAt('/tour/abc123/accra-city-tour')

    const navbar = container.querySelector('.navbar')
    expect(navbar?.classList.contains('navbar--tour-detail')).toBe(true)
    expect(navbar?.classList.contains('navbar--detail-column')).toBe(true)
  })

  it('applies the detail column class on place and restaurant detail routes', () => {
    for (const path of ['/places/aburi-botanical-gardens', '/restaurants/vixie-s-delicacies-accra']) {
      cleanup()
      const container = renderNavbarAt(path)
      expect(container.querySelector('.navbar')?.classList.contains('navbar--detail-column')).toBe(true)
    }
  })

  it('does not apply the detail column class on listing, review or owner routes', () => {
    for (const path of [
      '/places',
      '/restaurants',
      '/restaurants/manage',
      '/restaurants/own',
      '/places/aburi-botanical-gardens/review',
    ]) {
      cleanup()
      const container = renderNavbarAt(path)
      expect(container.querySelector('.navbar')?.classList.contains('navbar--detail-column')).toBe(false)
    }
  })

  it('uses the tinted navbar over the tours and restaurants heroes', () => {
    expect(renderNavbarAt('/').querySelector('.navbar')?.classList.contains('navbar--over-hero')).toBe(true)
    cleanup()
    expect(renderNavbarAt('/restaurants').querySelector('.navbar')?.classList.contains('navbar--over-hero')).toBe(true)
  })

  it('uses the solid navbar on restaurant results, which have no hero', () => {
    const container = renderNavbarAt('/restaurants?q=Accra')

    expect(container.querySelector('.navbar')?.classList.contains('navbar--over-hero')).toBe(false)
  })
})

describe('Navbar sticky search by vertical', () => {
  const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia')
  const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')
  let heroSearch: HTMLDivElement

  function mockMatchMedia(mobile: boolean) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: mobile && /max-width:\s*1024px/.test(query),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
  }

  function setScrollY(value: number) {
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value })
  }

  function scrollPastSearch() {
    setScrollY(240)
    window.dispatchEvent(new Event('scroll'))
  }

  beforeEach(() => {
    state.approved = false
    state.navigate.mockClear()
    window.localStorage.clear()
    cleanup()
    document.body.classList.remove('hero--search-sticky')
    setScrollY(0)

    heroSearch = document.createElement('div')
    heroSearch.id = 'hero-search-bar'
    heroSearch.getBoundingClientRect = () => ({
      top: -20,
      bottom: 52,
      height: 72,
      width: 300,
      left: 0,
      right: 300,
      x: 0,
      y: -20,
      toJSON: () => ({}),
    })
    document.body.appendChild(heroSearch)
  })

  afterEach(() => {
    cleanup()
    heroSearch.remove()
    document.body.classList.remove('hero--search-sticky')
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia)
    } else {
      Reflect.deleteProperty(window, 'matchMedia')
    }
    if (originalScrollY) {
      Object.defineProperty(window, 'scrollY', originalScrollY)
    } else {
      setScrollY(0)
    }
  })

  it('does not stick the search bar in the navbar on mobile Stays pages', () => {
    mockMatchMedia(true)
    renderNavbarAt('/stays')

    scrollPastSearch()

    expect(document.body).not.toHaveClass('hero--search-sticky')
  })

  it('still sticks the search bar on the mobile Tours homepage', () => {
    mockMatchMedia(true)
    renderNavbarAt('/')

    scrollPastSearch()

    expect(document.body).toHaveClass('hero--search-sticky')
  })

  it('keeps the existing desktop Stays sticky search behavior', () => {
    mockMatchMedia(false)
    renderNavbarAt('/stays')

    scrollPastSearch()

    expect(document.body).toHaveClass('hero--search-sticky')
  })

  it('drops the hero tint once a mobile Stays homepage is scrolled', async () => {
    mockMatchMedia(true)
    const container = renderNavbarAt('/stays')
    const navbar = container.querySelector('.navbar')

    expect(navbar).toHaveClass('navbar--over-hero')
    scrollPastSearch()

    await waitFor(() => expect(navbar).not.toHaveClass('navbar--over-hero'))
  })

  it('clears a sticky Tours search when navigating to Stays on mobile', async () => {
    mockMatchMedia(true)
    const router = createMemoryRouter(
      [{ path: '*', element: <Navbar onOpenAuth={() => {}} /> }],
      { initialEntries: ['/'] },
    )
    render(<RouterProvider router={router} />)

    scrollPastSearch()
    await waitFor(() => expect(document.body).toHaveClass('hero--search-sticky'))

    await act(async () => {
      await router.navigate('/stays')
    })

    await waitFor(() => expect(document.body).not.toHaveClass('hero--search-sticky'))
  })
})

/**
 * The wishlist entry point is contextual to the storefront: on tours pages it
 * counts (and opens) saved tours, on restaurant pages saved restaurants. The
 * page's own toggle can still switch halves.
 */
describe('Navbar wishlist entry', () => {
  beforeEach(() => {
    state.approved = false
    state.tourWishlistCount = 3
    state.restaurantWishlistCount = 7
    state.placeWishlistCount = 0
    state.savedStayItems = []
    state.navigate.mockClear()
    window.localStorage.clear()
    cleanup()
  })

  const wishlistLink = (container: HTMLElement) =>
    container.querySelector('a[aria-label="nav.wishlist"]') as HTMLAnchorElement

  it('shows the tour count and opens the tours tab from tour pages', () => {
    const container = renderNavbarAt('/tours')
    const link = wishlistLink(container)

    expect(link.querySelector('.nav-icon-badge')?.textContent).toBe('3')
    fireEvent.click(link)
    expect(state.navigate).toHaveBeenCalledWith('/dashboard/wishlist?tab=tours')
  })

  it('shows the restaurant count and opens the restaurants tab from restaurant pages', () => {
    const container = renderNavbarAt('/restaurants')
    const link = wishlistLink(container)

    expect(link.querySelector('.nav-icon-badge')?.textContent).toBe('7')
    fireEvent.click(link)
    expect(state.navigate).toHaveBeenCalledWith('/dashboard/wishlist?tab=restaurants')
  })

  it('keeps the stay date and guest context when searching from the navbar', () => {
    state.navigate.mockClear()
    const container = renderNavbarAt('/stays')
    const input = screen.getByPlaceholderText('Search stays, cities or regions')

    fireEvent.change(input, { target: { value: 'Kumasi' } })
    fireEvent.submit(input.closest('form') as HTMLFormElement)

    expect(state.navigate).toHaveBeenCalledTimes(1)
    const url = new URL(state.navigate.mock.calls[0][0] as string, 'https://www.travioghana.com')
    expect(url.pathname).toBe('/stays')
    expect(url.searchParams.get('place')).toBe('Kumasi')
    expect(url.searchParams.get('checkIn')).toBeTruthy()
    expect(url.searchParams.get('checkOut')).toBeTruthy()
    expect(url.searchParams.get('guests')).toBe('1 room · 2 guests')
    expect(container.querySelector('.navbar')).not.toBeNull()
  })

  it('sends a Stays property suggestion to the results list rather than property detail', async () => {
    state.navigate.mockClear()
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderNavbarAt('/stays?checkIn=2027-01-10&checkOut=2027-01-12&guests=2%20rooms%20%C2%B7%203%20guests')
    const input = screen.getByPlaceholderText('Search stays, cities or regions')

    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Kempinski' } })
    const option = await screen.findByText('Kempinski Hotel Gold Coast City')
    fireEvent.mouseDown(option.closest('.search-suggestion') as Element)

    expect(open).not.toHaveBeenCalled()
    expect(state.navigate).toHaveBeenCalledTimes(1)
    const url = new URL(state.navigate.mock.calls[0][0] as string, 'https://www.travioghana.com')
    expect(url.pathname).toBe('/stays')
    expect(url.searchParams.get('q')).toBe('Kempinski Hotel Gold Coast City')
    expect(url.searchParams.get('place')).toBeNull()
    expect(url.searchParams.get('checkIn')).toBe('2027-01-10')
    expect(url.searchParams.get('checkOut')).toBe('2027-01-12')
    expect(url.searchParams.get('guests')).toBe('2 rooms · 3 guests')
    open.mockRestore()
  })

  it('hides the badge when the contextual half is empty', () => {
    state.tourWishlistCount = 0
    const container = renderNavbarAt('/tours')

    expect(wishlistLink(container).querySelector('.nav-icon-badge')).toBeNull()
  })

  it('shows the saved stays count and opens the stays tab from Stays pages', () => {
    state.savedStayItems = [{ id: 'stay-1' }, { id: 'stay-2' }]
    const container = renderNavbarAt('/stays/some-lodge')
    const link = wishlistLink(container)

    expect(link.querySelector('.nav-icon-badge')?.textContent).toBe('2')
    fireEvent.click(link)
    expect(state.navigate).toHaveBeenCalledWith('/dashboard/wishlist?tab=stays')
  })
})

/**
 * Dashboard icons are contextual to the Stays ecosystem too: tapping Bookings
 * from a Stays page should open the Stays booking list, on both desktop and
 * mobile, while the tours side keeps its existing destination.
 */
describe('Navbar bookings entry context', () => {
  beforeEach(() => {
    state.approved = false
    state.tourBookingsCount = 0
    state.stayBookings = []
    state.navigate.mockClear()
    window.localStorage.clear()
    cleanup()
  })

  const desktopBookings = (container: HTMLElement) =>
    container.querySelector('.nav-icons a[aria-label="nav.bookings"]') as HTMLAnchorElement
  const mobileBookings = (container: HTMLElement) =>
    container.querySelector('.nav-bookings-mobile') as HTMLAnchorElement

  it('opens the Stays bookings tab from desktop and mobile icons on Stays pages', () => {
    const container = renderNavbarAt('/stays/some-lodge')

    fireEvent.click(desktopBookings(container))
    expect(state.navigate).toHaveBeenCalledWith('/dashboard/bookings?tab=stays')
    state.navigate.mockClear()

    fireEvent.click(mobileBookings(container))
    expect(state.navigate).toHaveBeenCalledWith('/dashboard/bookings?tab=stays')
  })

  it('keeps the tours bookings destination outside the Stays ecosystem', () => {
    const container = renderNavbarAt('/tours')
    fireEvent.click(desktopBookings(container))

    expect(state.navigate).toHaveBeenCalledWith('/dashboard/bookings')
  })

  it('uses the active stay bookings count for the Stays badge', () => {
    state.tourBookingsCount = 9
    state.stayBookings = [{ status: 'Confirmed' }, { status: 'Pending' }, { status: 'Cancelled' }]
    const container = renderNavbarAt('/stays')

    expect(desktopBookings(container).querySelector('.nav-icon-badge')?.textContent).toBe('2')
  })
})

/**
 * The language/currency picker must be one surface everywhere. The mobile menu
 * used to open MobileSubDrawer — a second, full-screen implementation of the
 * same two lists — while the desktop globe and the footer opened
 * LanguageCurrencyModal.
 */
describe('Navbar language and currency picker', () => {
  beforeEach(() => {
    state.approved = false
    window.localStorage.clear()
    cleanup()
  })

  it('opens the shared centred picker from the mobile menu, with no second drawer', () => {
    const container = renderNavbar()
    openMobileMenu(container)

    fireEvent.click(screen.getByText('nav.language'))

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('aria-label', 'nav.language')
    // the duplicated language/currency drawer must not be reachable any more
    expect(container.querySelector('.nav-subdrawer')).toBeNull()
    expect(screen.getByText('English (United States)')).toBeInTheDocument()
  })

  it('opens the picker on the currency tab from the mobile menu', () => {
    const container = renderNavbar()
    openMobileMenu(container)

    fireEvent.click(screen.getByText('nav.currency'))

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-label', 'nav.currency')
    expect(screen.getByRole('button', { name: /US Dollar \(USD\) \$/ })).toBeInTheDocument()
  })
})

/**
 * The desktop avatar dropdown has always offered "Reset to default" for an
 * active region search, but its container (.nav-icons) is hidden below
 * 1024px and the hamburger drawer had no equivalent — a phone user who
 * searched a region had no way back to the unpersonalised homepage.
 */
describe('Navbar mobile reset to default', () => {
  beforeEach(() => {
    state.approved = false
    state.hasActiveSearch = false
    state.resetLocation.mockReset()
    state.clearContinuePlanning.mockReset()
    window.localStorage.clear()
    cleanup()
  })

  it('offers no reset row while no region search is active', () => {
    const container = renderNavbar()
    openMobileMenu(container)

    expect(screen.queryByText('Reset to default')).toBeNull()
  })

  it('shows the reset row directly after List an Experience', () => {
    state.hasActiveSearch = true
    const container = renderNavbar()
    openMobileMenu(container)

    const row = screen.getByText('Reset to default')
    expect(container.querySelector('.nav-mobile-list-experience')?.nextElementSibling).toBe(row)
  })

  it('clears the active region and closes the drawer when tapped', async () => {
    state.hasActiveSearch = true
    const container = renderNavbar()
    openMobileMenu(container)

    fireEvent.click(screen.getByText('Reset to default'))

    expect(state.resetLocation).toHaveBeenCalledTimes(1)
    expect(state.clearContinuePlanning).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(container.querySelector('.nav-mobile-menu')).toBeNull())
  })
})

describe('Navbar restaurant search', () => {
  const kumasi = {
    name: 'Kumasi',
    subtitle: 'Ashanti',
    region: 'Ashanti',
    latitude: 6.69,
    longitude: -1.62,
    restaurantCount: 8,
    radiusKm: 10,
    source: 'directory',
  }

  beforeEach(() => {
    state.approved = false
    state.hasActiveSearch = false
    state.restaurantPlaces = []
    state.setLocation.mockReset()
    state.resetLocation.mockReset()
    window.localStorage.clear()
    cleanup()
  })

  it('records a resolved place when the compact search is submitted', () => {
    state.restaurantPlaces = [kumasi]
    renderNavbarAt('/restaurants')

    const input = screen.getByPlaceholderText('Search restaurants, cities or cuisines')
    fireEvent.change(input, { target: { value: 'Kumasi' } })
    fireEvent.submit(input.closest('form')!)

    expect(state.setLocation).toHaveBeenCalledWith('Kumasi')
  })

  it('records the place when a place row is chosen', () => {
    state.restaurantPlaces = [kumasi]
    renderNavbarAt('/restaurants')

    const input = screen.getByPlaceholderText('Search restaurants, cities or cuisines')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Kumasi' } })

    const row = screen.getByText('Kumasi').closest('.search-suggestion')
    fireEvent.mouseDown(row!)

    expect(state.setLocation).toHaveBeenCalledWith('Kumasi')
  })
})

/**
 * The logo is the home button of the vertical being browsed: a restaurant
 * detail page returns to the restaurants tab, a place page to the places tab.
 * Only tours' home is `/`, because that is where its tab points.
 */
describe('Navbar logo home', () => {
  // jsdom has no scroll position; spy so the "already home" case can assert the
  // top-of-page jump without the virtual console shouting about it.
  let scrollTo: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    state.navigate.mockClear()
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    cleanup()
  })

  afterEach(() => {
    scrollTo.mockRestore()
  })

  const cases: Array<[string, string]> = [
    ['/restaurants/buka-grill', '/restaurants'],
    ['/restaurants/buka-grill/review', '/restaurants'],
    ['/places/kakum-national-park', '/places'],
    ['/places/kakum-national-park/reviews/9/edit', '/places'],
    ['/stays/some-lodge', '/stays'],
    ['/stays/some-lodge/book', '/stays'],
    ['/stays/bookings/booking-1', '/stays'],
    ['/stays/bookings/booking-1/review', '/stays'],
    ['/tour/42', '/'],
    ['/tour/42/kakum-canopy-walk', '/'],
    ['/tours', '/'],
    ['/dashboard/bookings', '/'],
    ['/blog', '/'],
  ]

  const logoOf = (container: HTMLElement) =>
    container.querySelector('.nav-logo a') as HTMLAnchorElement

  it.each(cases)('takes %s home to %s', (path, home) => {
    const container = renderNavbarAt(path)
    const logo = logoOf(container)

    // The href is the real destination, so new-tab and modified clicks work.
    expect(logo).toHaveAttribute('href', home)
    fireEvent.click(logo)
    expect(state.navigate).toHaveBeenCalledWith(home, { viewTransition: true })
  })

  it('leaves modified clicks to the browser', () => {
    const container = renderNavbarAt('/places/kakum-national-park')
    const logo = logoOf(container)

    fireEvent.click(logo, { ctrlKey: true })
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('rises to the top instead of re-navigating when the tab home is already the page', () => {
    const container = renderNavbarAt('/places')
    const logo = logoOf(container)

    fireEvent.click(logo)
    expect(state.navigate).not.toHaveBeenCalled()
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })
})
