import { describe, it, expect, vi, beforeEach, beforeAll, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import type { WishlistItem } from '../context/WishlistContext'
import type { PlaceSummary } from '../hooks/usePlaces'
import type { SpecialOfferData } from '../hooks/useExpeditionTours'
import { toggleSavedStay } from '../hooks/useSavedStays'
import { STAYS } from '../data/stays'

/**
 * The wishlist page renders the very same TourCard the home page does, so a
 * saved tour looks identical to how it looked when it was saved — features,
 * badges and promo state included. The previous bespoke card had its own
 * layout and a Book now button.
 */

const state = vi.hoisted(() => ({
  items: [] as WishlistItem[],
  restaurantItems: [] as any[],
  placeItems: [] as any[],
  tab: '' as string,
  liveOffers: [] as { id: string; specialOffers: SpecialOfferData[] }[],
  catalogue: [] as Array<{
    id: string
    title: string
    location: string
    rating: string
    reviews: number
    supplierName: string | null
    slug: string
  }>,
  removeFromWishlist: vi.fn(),
  addToWishlist: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const React = await import('react')
  return {
    useNavigate: () => vi.fn(),
    Link: ({ to, children, ...rest }: { to: string; children?: React.ReactNode }) =>
      React.createElement('a', { href: to, ...rest }, children),
    // Real tab state so clicking the toggle re-renders the page, exactly as
    // the router would on ?tab= change.
    useSearchParams: () => {
      const [tab, setTab] = React.useState(state.tab)
      return [
        new URLSearchParams(tab ? `tab=${tab}` : ''),
        (next: Record<string, string>) => {
          state.tab = next.tab ?? ''
          setTab(next.tab ?? '')
        },
      ] as const
    },
  }
})

vi.mock('../context/WishlistContext', () => ({
  useWishlist: () => ({
    wishlist: [...state.items, ...state.restaurantItems, ...state.placeItems],
    tourItems: state.items,
    restaurantItems: state.restaurantItems,
    placeItems: state.placeItems,
    addToWishlist: state.addToWishlist,
    removeFromWishlist: state.removeFromWishlist,
    isInWishlist: (id: string) => [...state.items, ...state.restaurantItems, ...state.placeItems].some((i: { id: string }) => i.id === id),
    wishlistCount: state.items.length + state.restaurantItems.length + state.placeItems.length,
    tourWishlistCount: state.items.length,
    restaurantWishlistCount: state.restaurantItems.length,
    placeWishlistCount: state.placeItems.length,
    isSyncing: false,
  }),
  useOptionalWishlist: () => ({
    wishlist: [...state.items, ...state.restaurantItems, ...state.placeItems],
    tourItems: state.items,
    restaurantItems: state.restaurantItems,
    placeItems: state.placeItems,
    addToWishlist: state.addToWishlist,
    removeFromWishlist: state.removeFromWishlist,
    isInWishlist: (id: string) => [...state.items, ...state.restaurantItems, ...state.placeItems].some((i: { id: string }) => i.id === id),
    isSyncing: false,
  }),
  toWishlistItem: () => ({ id: 'wishlist-test' }),
  toRestaurantWishlistItem: (venue: { id: string }) => ({
    kind: 'restaurant',
    id: venue.id,
    venueId: venue.id,
    venue,
    addedDate: '2026-01-01T00:00:00.000Z',
  }),
  isRestaurantWishlistItem: (item: { kind?: string }) => item?.kind === 'restaurant',
  isPlaceWishlistItem: (item: { kind?: string }) => item?.kind === 'place',
  toPlaceWishlistItem: (place: { id?: string; slug?: string; name: string }) => ({
    kind: 'place',
    id: place.id || place.slug || place.name,
    placeId: place.id || place.slug || place.name,
    place,
    addedDate: '2026-01-01T00:00:00.000Z',
  }),
}))

vi.mock('../context/SellOutContext', () => ({
  useSellOutContext: () => ({ isLikelyToSellOut: () => false }),
}))

vi.mock('../hooks/useExternalReviews', () => ({
  useCombinedTourStats: (
    tour: { supplierName?: string | null; rating?: number; reviewCount?: number } | null | undefined,
  ) => (
    tour?.supplierName
      ? { rating: 4.8, reviewCount: 807, externalCount: 807 }
      : { rating: Number(tour?.rating) || 0, reviewCount: Number(tour?.reviewCount) || 0, externalCount: 0 }
  ),
}))

// The live offers refresh — tests drive it through state.liveOffers.
vi.mock('../hooks/useHomepageSections', () => ({
  useHomepageOffers: () => ({ data: state.liveOffers }),
}))

// Catalogue hydration for legacy saved items.
vi.mock('../hooks/useExpeditionTours', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useExpeditionTours')>()
  return {
    ...actual,
    useAllExpeditionTours: () => ({
      data: { tours: state.catalogue, placeScope: null },
      isLoading: false,
    }),
  }
})

vi.mock('../components/FormattedPrice', () => ({
  // Renders the numeric USD value the card received, which is what proves the
  // item's stored number mapped onto priceValue.
  default: ({ usdPrice }: { usdPrice?: number }) => <span data-testid="price">{usdPrice}</span>,
}))

vi.mock('@lottiefiles/dotlottie-react', () => ({
  DotLottieReact: () => <div data-testid="wishlist-lottie" />,
}))

import Wishlist from './Wishlist'

function savedPlace(): { kind: 'place'; id: string; placeId: string; addedDate: string; place: PlaceSummary } {
  return {
    kind: 'place',
    id: 'p1',
    placeId: 'p1',
    addedDate: '2026-01-01T00:00:00.000Z',
    place: {
      id: 'p1',
      name: 'Kakum National Park',
      slug: 'kakum-national-park',
      type: 'attraction',
      city: 'Cape Coast',
      region: 'Central',
      lat: 5.35,
      lng: -1.38,
      image: null,
      about: 'A coastal rainforest reserve.',
      category: 'Nature & Wildlife',
      tourCount: 2,
      avgRating: 4.8,
      startingPrice: 110,
      tags: ['hidden-gem'] as const,
    },
  }
}

const offer = (over: Partial<SpecialOfferData> = {}): SpecialOfferData => ({
  id: 'offer-1',
  name: 'Summer Sale',
  offerType: 'LIMITED_TIME',
  discountType: 'PERCENTAGE',
  discountPercentage: 30,
  fixedDiscountValue: null,
  startDate: null,
  endDate: null,
  promoCode: null,
  timeSlotMode: 'ALL_DAYS',
  specificWeekdays: [],
  capacityType: 'UNLIMITED',
  maxSpots: null,
  spotsSold: null,
  minQuantity: null,
  minSpendAmount: null,
  maxRedemptionsPerCustomer: null,
  stackable: false,
  earlyBirdAdvanceDays: null,
  lastMinuteWindowHours: null,
  targets: [],
  ...over,
})

const savedTour = (over: Partial<WishlistItem> = {}): WishlistItem => ({
  id: 'tour-1',
  tourId: 'tour-1',
  slug: 'accra-city-tour',
  title: 'Accra City Tour',
  location: 'Accra, Ghana',
  price: 120,
  duration: '8 hours',
  category: 'Tour',
  features: 'Guide included · Lunch included',
  imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tour/accra.jpg',
  rating: 4.8,
  reviewCount: 42,
  supplierName: 'Expedition-Go Tours LTD',
  addedDate: '2026-01-01T00:00:00.000Z',
  ...over,
})

const savedRestaurant = () => ({
  kind: 'restaurant' as const,
  id: 'v1',
  venueId: 'v1',
  addedDate: '2026-01-01T00:00:00.000Z',
  venue: {
    id: 'v1',
    slug: 'vixies',
    name: "Vixie's Delicacies",
    city: 'Accra',
    region: 'Greater Accra',
    country: 'Ghana',
    neighbourhood: null,
    addressLine: null,
    cuisines: ['Ghanaian'],
    dietary: [],
    priceBand: 2,
    amenities: [],
    coverPhoto: 'https://res.cloudinary.com/demo/image/upload/v1/venue/cover.jpg',
    photos: [],
    rating: 4.6,
    reviewCount: 21,
    recentRating: 4.8,
    recentReviewCount: 5,
    external: null,
    verifiedReviewCount: 3,
    rank: null,
    featured: false,
    displayOrder: 0,
    highDemand: true,
    offers: [],
  },
})

/**
 * jsdom has no matchMedia. `matches: true` makes the page take its mobile
 * branch (the horizontal Continue Planning card), `false` its desktop branch
 * (the vertical TourCard grid).
 */
function setMobileViewport(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

describe('Wishlist page', () => {
  beforeAll(() => {
    // jsdom's matchMedia lacks addEventListener; TourCard subscribes to a breakpoint.
    setMobileViewport(false)
  })

  beforeEach(() => {
    cleanup()
    state.items = []
    state.restaurantItems = []
    state.tab = ''
    state.liveOffers = []
    state.catalogue = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
  })

  it('renders one home-page tour card per saved tour', () => {
    state.items = [
      savedTour(),
      savedTour({ id: 'tour-2', tourId: 'tour-2', title: 'Cape Coast Castles', location: 'Cape Coast, Ghana', price: 75, category: '' }),
    ]
    const { container } = render(<Wishlist />)

    const cards = container.querySelectorAll('.tour-card')
    expect(cards).toHaveLength(2)
    expect(screen.getByText('Accra City Tour')).toBeInTheDocument()
    expect(screen.getByText('Cape Coast Castles')).toBeInTheDocument()
    expect(screen.getByText('Accra, Ghana')).toBeInTheDocument()
    expect(screen.getByText('Cape Coast, Ghana')).toBeInTheDocument()
    // both prices reached the card as numbers
    expect([...screen.getAllByTestId('price')].map((el) => el.textContent)).toEqual(['120', '75'])
  })

  it('hydrates a legacy saved tour so the wishlist shows the homepage review count', () => {
    state.items = [savedTour({ supplierName: undefined, rating: 0, reviewCount: 0 })]
    state.catalogue = [
      {
        id: 'tour-1',
        title: 'Accra City Tour',
        location: 'Accra, Ghana',
        rating: '4.8',
        reviews: 807,
        supplierName: 'Expedition-Go Tours LTD',
        slug: 'accra-city-tour',
      },
    ]

    render(<Wishlist />)

    expect(screen.getByText('(807)')).toBeInTheDocument()
    expect(screen.getByText('4.8')).toBeInTheDocument()
  })

  it('shows no Book now button — the card links to the tour instead', () => {
    state.items = [savedTour()]
    const { container } = render(<Wishlist />)

    expect(screen.queryByText(/book now/i)).not.toBeInTheDocument()
    expect(container.querySelector('.wishlist-book-btn')).toBeNull()
    // the card itself is the link surface
    expect(container.querySelector('.tour-card-title a, a .tour-card-title')).toBeTruthy()
  })

  it('keeps the heart (the removal control) on every card and explains it', () => {
    state.items = [savedTour(), savedTour({ id: 'tour-2', tourId: 'tour-2' })]
    const { container } = render(<Wishlist />)

    expect(container.querySelectorAll('.tour-card-wishlist')).toHaveLength(2)
    expect(screen.getByText(/tap the heart on a card to remove it/i)).toBeInTheDocument()
  })

  it('shows the type chip only when the saved item carries a category', () => {
    state.items = [savedTour(), savedTour({ id: 'tour-2', tourId: 'tour-2', category: '' })]
    const { container } = render(<Wishlist />)

    const cards = container.querySelectorAll('.tour-card')
    expect(cards[0].querySelector('.tour-card-image-type-badge')?.textContent).toBe('Tour')
    // An item saved before the category was captured shows no chip rather than
    // a fabricated type.
    expect(cards[1].querySelector('.tour-card-image-type-badge')).toBeNull()
  })

  it('renders the features line captured with the item', () => {
    state.items = [savedTour()]
    render(<Wishlist />)

    expect(screen.getByText('Guide included · Lunch included')).toBeInTheDocument()
  })

  it('shows the promo badge and strike-through price captured with the item', () => {
    state.items = [savedTour({ specialOffers: [offer()], discount: '-30%' })]
    const { container } = render(<Wishlist />)

    expect(container.querySelector('.tour-card-special-offer')?.textContent).toMatch(/special offer/i)
    expect(container.querySelector('.tour-card-price-strike')?.textContent).toBe('120')
    expect(container.querySelector('.tour-card-price-promo')?.textContent).toBe('84')
    expect(container.querySelector('.tour-card-discount')?.textContent).toBe('-30%')
  })

  it('prefers the live offer over the offer captured at save time', () => {
    state.items = [savedTour({ specialOffers: [offer({ discountPercentage: 10 })] })]
    state.liveOffers = [{ id: 'tour-1', specialOffers: [offer({ id: 'live', discountPercentage: 50 })] }]
    const { container } = render(<Wishlist />)

    // 50% off the stored $120 — the stale 10% snapshot is superseded.
    expect(container.querySelector('.tour-card-price-promo')?.textContent).toBe('60')
    expect(container.querySelector('.tour-card-price-strike')?.textContent).toBe('120')
  })

  it('keeps using the captured offer when the live list has no entry for the tour', () => {
    state.items = [savedTour({ specialOffers: [offer()] })]
    state.liveOffers = [{ id: 'some-other-tour', specialOffers: [offer({ id: 'live' })] }]
    const { container } = render(<Wishlist />)

    expect(container.querySelector('.tour-card-price-promo')?.textContent).toBe('84')
  })

  it('drops a captured promo once its offer has expired', () => {
    state.items = [savedTour({ specialOffers: [offer({ endDate: '2020-01-01T00:00:00.000Z' })], discount: '-30%' })]
    const { container } = render(<Wishlist />)

    // No badge, no strike-through, no stale "-30%" chip: full price only.
    expect(container.querySelector('.tour-card-special-offer')).toBeNull()
    expect(container.querySelector('.tour-card-price-strike')).toBeNull()
    expect(container.querySelector('.tour-card-price-promo')).toBeNull()
    expect(container.querySelector('.tour-card-discount')).toBeNull()
    expect(container.querySelector('.tour-card-price-value')?.textContent).toBe('120')
  })

  it('still renders the empty state when nothing is saved', () => {
    state.items = []
    const { container } = render(<Wishlist />)

    expect(screen.getByText('Your wishlist is empty')).toBeInTheDocument()
    expect(screen.getByText('Explore Tours')).toBeInTheDocument()
    expect(container.querySelectorAll('.tour-card')).toHaveLength(0)
  })
})

/**
 * On mobile the page abandons the vertical TourCard grid and stacks the
 * homepage's horizontal Continue Planning card instead — same cover photo,
 * facts, rating, price and removal heart, just wider than tall.
 */
describe('Wishlist page — mobile horizontal cards', () => {
  beforeEach(() => {
    // Sibling describe: replicate the shared state reset so no live offer or
    // saved item leaks in from an earlier test.
    state.items = []
    state.restaurantItems = []
    state.tab = ''
    state.liveOffers = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
    setMobileViewport(true)
  })

  afterEach(() => {
    setMobileViewport(false)
  })

  it('renders one horizontal card per saved tour, not the vertical card', () => {
    state.items = [
      savedTour(),
      savedTour({ id: 'tour-2', tourId: 'tour-2', title: 'Cape Coast Castles', price: 75, category: '' }),
    ]
    const { container } = render(<Wishlist />)

    expect(container.querySelectorAll('.cp-card')).toHaveLength(2)
    expect(container.querySelectorAll('.tour-card')).toHaveLength(0)
    expect(screen.getByText('Accra City Tour')).toBeInTheDocument()
    expect(screen.getByText('Cape Coast Castles')).toBeInTheDocument()
    // both prices reached the card as numbers
    expect([...screen.getAllByTestId('price')].map((el) => el.textContent)).toEqual(['120', '75'])
  })

  it('does not show a short-description line on the card', () => {
    // The card carries the title, duration, icon facts, rating and price only —
    // the item's captured features/description text stays off it.
    state.items = [savedTour()]
    render(<Wishlist />)

    expect(screen.queryByText('Guide included · Lunch included')).not.toBeInTheDocument()
    expect(document.querySelector('.cp-card-features')).toBeNull()
  })

  it('keeps the heart as the removal control', () => {
    state.items = [savedTour()]
    const { container } = render(<Wishlist />)

    fireEvent.click(container.querySelector('.cp-card-wishlist')!)
    expect(state.removeFromWishlist).toHaveBeenCalledWith('tour-1')
  })

  it('shows the promo price and discount chip while the offer is live', () => {
    state.items = [savedTour({ specialOffers: [offer()], discount: '-30%' })]
    const { container } = render(<Wishlist />)

    expect(container.querySelector('.cp-card-price-strike')?.textContent).toBe('120')
    expect(container.querySelector('.cp-card-price-promo')?.textContent).toBe('84')
    expect(container.querySelector('.cp-card-discount-chip')?.textContent).toBe('-30%')
  })

  it('prefers the live offer over the offer captured at save time', () => {
    state.items = [savedTour({ specialOffers: [offer({ discountPercentage: 10 })] })]
    state.liveOffers = [{ id: 'tour-1', specialOffers: [offer({ id: 'live', discountPercentage: 50 })] }]
    const { container } = render(<Wishlist />)

    expect(container.querySelector('.cp-card-price-promo')?.textContent).toBe('60')
    expect(container.querySelector('.cp-card-price-strike')?.textContent).toBe('120')
  })

  it('drops a captured promo once its offer has expired', () => {
    state.items = [savedTour({ specialOffers: [offer({ endDate: '2020-01-01T00:00:00.000Z' })], discount: '-30%' })]
    const { container } = render(<Wishlist />)

    // No strike-through, no promo price, no stale "-30%" chip: full price only.
    expect(container.querySelector('.cp-card-price-strike')).toBeNull()
    expect(container.querySelector('.cp-card-price-promo')).toBeNull()
    expect(container.querySelector('.cp-card-discount-chip')).toBeNull()
    expect(container.querySelector('.cp-card-price')?.textContent).toBe('120')
  })
})

/**
 * One wishlist, two halves behind a Tours/Restaurants toggle. `?tab=` picks
 * the half (the navbar deep-links it), and each tab shows the very card the
 * corresponding vertical renders: TourCard for tours, RestaurantCard for
 * saved venues.
 */
describe('Wishlist page — tours/restaurants toggle', () => {
  beforeEach(() => {
    cleanup()
    setMobileViewport(false)
    state.items = []
    state.restaurantItems = []
    state.placeItems = []
    state.tab = ''
    state.liveOffers = []
    state.catalogue = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
  })

  it('renders the toggle with the per-half counts', () => {
    state.items = [savedTour()]
    state.restaurantItems = [savedRestaurant()]

    render(<Wishlist />)

    expect(screen.getByRole('button', { name: /Tours/ }).textContent).toContain('1')
    expect(screen.getByRole('button', { name: /Restaurants/ }).textContent).toContain('1')
  })

  it('shows the tours half by default and restaurant cards on the restaurants tab', async () => {
    state.items = [savedTour()]
    state.restaurantItems = [savedRestaurant()]
    const { container } = render(<Wishlist />)

    expect(container.querySelectorAll('.tour-card')).toHaveLength(1)
    expect(container.querySelectorAll('.rv-card')).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: /Restaurants/ }))

    // AnimatePresence keeps the exiting tour card mounted until its exit
    // animation drains, so the absence assertion has to wait it out.
    await waitFor(() => {
      expect(container.querySelectorAll('.rv-card')).toHaveLength(1)
      expect(container.querySelectorAll('.tour-card')).toHaveLength(0)
    })
  })

  it('opens the restaurants half when ?tab=restaurants deep-links it', () => {
    state.tab = 'restaurants'
    state.items = [savedTour()]
    state.restaurantItems = [savedRestaurant()]
    const { container } = render(<Wishlist />)

    expect(container.querySelectorAll('.rv-card')).toHaveLength(1)
    expect(container.querySelectorAll('.tour-card')).toHaveLength(0)
  })

  it('shows a browse CTA when the active tab is empty but the other is not', () => {
    state.items = [savedTour()]
    state.tab = 'restaurants'

    render(<Wishlist />)

    expect(screen.getByText('No saved restaurants yet')).toBeInTheDocument()
  })
})

/**
 * Places are the third half of the one wishlist: their tab renders the very
 * same place card the Places rails use, heart included as the removal control.
 */
describe('Wishlist page — places tab', () => {
  beforeEach(() => {
    cleanup()
    setMobileViewport(false)
    state.items = []
    state.restaurantItems = []
    state.placeItems = []
    state.tab = ''
    state.liveOffers = []
    state.catalogue = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
  })

  it('renders the places tab with its count and the saved place card', async () => {
    state.placeItems = [savedPlace()]

    render(<Wishlist />)

    expect(screen.getByRole('button', { name: /Places/ }).textContent).toContain('1')
    fireEvent.click(screen.getByRole('button', { name: /Places/ }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kakum National Park' })).toBeInTheDocument()
    })
  })

  it('opens the places half when ?tab=places deep-links it', () => {
    state.tab = 'places'
    state.placeItems = [savedPlace()]
    state.items = [savedTour()]
    const { container } = render(<Wishlist />)

    expect(screen.getByRole('heading', { name: 'Kakum National Park' })).toBeInTheDocument()
    expect(container.querySelectorAll('.tour-card:not(.place-card)').length).toBe(0)
  })

  it('keeps the heart as the removal control on a saved place', () => {
    state.tab = 'places'
    state.placeItems = [savedPlace()]

    render(<Wishlist />)

    fireEvent.click(screen.getByRole('button', { name: 'Remove Kakum National Park from your wishlist' }))
    expect(state.removeFromWishlist).toHaveBeenCalledWith('p1')
    expect(state.addToWishlist).not.toHaveBeenCalled()
  })
})

/**
 * On mobile a saved restaurant gets the very treatment a saved tour gets: the
 * horizontal .cp-card Continue Planning card — not the vertical grid card —
 * with the wishlist heart as the removal control.
 */
describe('Wishlist page — stays tab', () => {
  beforeEach(() => {
    cleanup()
    setMobileViewport(false)
    state.items = [savedTour()]
    state.restaurantItems = []
    state.placeItems = []
    state.tab = 'stays'
    state.liveOffers = []
    state.catalogue = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
  })

  it('shows a saved live stay and counts it under Stays instead of Tours', () => {
    const liveStay = {
      ...STAYS[0],
      id: 'live-wishlist-page-test',
      slug: 'live-wishlist-page-test',
      name: 'Live Wishlist Lodge',
      source: 'live-api' as const,
    }
    toggleSavedStay(liveStay)
    try {
      const { container } = render(<Wishlist />)

      expect(screen.getByText('1 stay saved')).toBeInTheDocument()
      expect(screen.getByText('Live Wishlist Lodge')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Stays/ }).textContent).toContain('1')
      expect(screen.getByRole('button', { name: /Tours/ }).textContent).toContain('1')
      expect(container.querySelectorAll('.stay-card')).toHaveLength(1)
      expect(container.querySelector('.cp-card.stay-cp-card')).toBeNull()
    } finally {
      toggleSavedStay(liveStay)
    }
  })
})

/**
 * On mobile a saved stay joins tours, restaurants and places on the horizontal
 * `.cp-card` layout shown in the Continue rail — never the vertical grid card.
 */
describe('Wishlist page — mobile stay cards', () => {
  const mobileStay = () => ({
    ...STAYS[0],
    id: 'mobile-wishlist-stay-test',
    slug: 'mobile-wishlist-stay-test',
    name: 'Mobile Wishlist Lodge',
  })

  beforeEach(() => {
    cleanup()
    setMobileViewport(true)
    state.items = []
    state.restaurantItems = []
    state.placeItems = []
    state.tab = 'stays'
    state.liveOffers = []
    state.catalogue = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
  })

  afterEach(() => {
    setMobileViewport(false)
  })

  it('renders the horizontal stay card with its facts, rating and price', () => {
    const stay = mobileStay()
    toggleSavedStay(stay)
    try {
      const { container } = render(<Wishlist />)

      expect(container.querySelectorAll('.cp-card.stay-cp-card')).toHaveLength(1)
      expect(container.querySelectorAll('.stay-card')).toHaveLength(0)
      expect(screen.getByText('Mobile Wishlist Lodge')).toBeInTheDocument()
      expect(screen.getByText('Ridge, Accra, Ghana')).toBeInTheDocument()
      expect(screen.getByText('Outdoor pool')).toBeInTheDocument()
      expect(container.querySelector('.stay-cp-card .cp-card-facts .lucide-waves-ladder')).toBeTruthy()
      expect(container.querySelector('.stay-cp-card .cp-card-rating-value')?.textContent).toBe('4.8')
      expect(container.querySelector('.stay-cp-card [data-testid="price"]')?.textContent).toBe('248')
      expect(screen.getByText('/ night')).toBeInTheDocument()
    } finally {
      if (toggleSavedStay(stay)) toggleSavedStay(stay)
    }
  })

  it('removes the saved stay when the heart is tapped', async () => {
    const stay = mobileStay()
    toggleSavedStay(stay)
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    try {
      render(<Wishlist />)

      fireEvent.click(screen.getByRole('button', { name: `Remove ${stay.name} from saved stays` }))
      expect(open).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(screen.queryByText(stay.name)).not.toBeInTheDocument()
      })
    } finally {
      open.mockRestore()
      if (toggleSavedStay(stay)) toggleSavedStay(stay)
    }
  })
})

describe('Wishlist page — mobile restaurant cards', () => {
  beforeEach(() => {
    cleanup()
    setMobileViewport(true)
    state.items = []
    state.placeItems = []
    state.restaurantItems = [savedRestaurant()]
    state.tab = 'restaurants'
    state.liveOffers = []
    state.catalogue = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
  })

  it('renders the horizontal cp-card like saved tours, not the vertical card', () => {
    const { container } = render(<Wishlist />)

    expect(container.querySelectorAll('.cp-card.restaurant-cp-card')).toHaveLength(1)
    expect(container.querySelectorAll('.rv-card')).toHaveLength(0)
  })

  it('keeps the heart as the removal control', () => {
    const { container } = render(<Wishlist />)
    console.log('CARDS:', container.querySelectorAll('.cp-card').length, 'PLACECARDS:', container.querySelectorAll('.place-card').length, 'HEARTS:', JSON.stringify([...container.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))))
    fireEvent.click(screen.getByRole('button', { name: 'Remove from wishlist' }))
    expect(state.removeFromWishlist).toHaveBeenCalledWith('v1')
    expect(state.addToWishlist).not.toHaveBeenCalled()
  })
})

/**
 * Places get the same mobile treatment as tours and restaurants: the
 * horizontal .cp-card Continue Planning card, not the vertical PlaceCard.
 */
describe('Wishlist page — mobile place cards', () => {
  beforeEach(() => {
    cleanup()
    setMobileViewport(true)
    state.items = []
    state.restaurantItems = []
    state.placeItems = [savedPlace()]
    state.tab = 'places'
    state.liveOffers = []
    state.catalogue = []
    state.removeFromWishlist.mockReset()
    state.addToWishlist.mockReset()
  })

  it('renders the horizontal cp-card like saved tours, not the vertical card', () => {
    const { container } = render(<Wishlist />)

    expect(container.querySelectorAll('.cp-card.place-cp-card')).toHaveLength(1)
    expect(container.querySelectorAll('.place-card')).toHaveLength(0)
    expect(screen.getByText('Kakum National Park')).toBeInTheDocument()
    expect(screen.getByText('Cape Coast, Central')).toBeInTheDocument()
  })

  it('keeps the heart as the removal control', () => {
    render(<Wishlist />)

    fireEvent.click(screen.getByRole('button', { name: 'Remove from wishlist' }))
    expect(state.removeFromWishlist).toHaveBeenCalledWith('p1')
    expect(state.addToWishlist).not.toHaveBeenCalled()
  })
})
