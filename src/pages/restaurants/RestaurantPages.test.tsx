import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import RestaurantDetailPage from './RestaurantDetailPage'
import RestaurantReviewFormPage from './RestaurantReviewFormPage'
import RestaurantClaimPage from './RestaurantClaimPage'
import RestaurantManagePage from './RestaurantManagePage'
import type { RestaurantVenueDetail } from '../../hooks/useRestaurantVenues'

const mocks = vi.hoisted(() => ({
  promptSignIn: vi.fn(),
  navigate: vi.fn(),
  useAuthUser: vi.fn(),
  useRestaurantVenue: vi.fn(),
  useRestaurantVenueReviews: vi.fn(),
  useMyRestaurantClaim: vi.fn(),
  useReportRestaurantReview: vi.fn(),
  useMyRestaurantReview: vi.fn(),
  useCreateRestaurantReview: vi.fn(),
  useReplaceRestaurantReview: vi.fn(),
  useUploadRestaurantReviewPhotos: vi.fn(),
  useSubmitRestaurantClaim: vi.fn(),
  useMyRestaurantVenues: vi.fn(),
  useUpdateOwnRestaurantVenue: vi.fn(),
  addViewedRestaurant: vi.fn(),
  reportMutate: vi.fn(),
  createMutate: vi.fn(),
  replaceMutate: vi.fn(),
  uploadMutate: vi.fn(),
  claimMutate: vi.fn(),
  updateMutate: vi.fn(),
  placesHookCalls: [] as Array<Record<string, unknown>>,
  tourHookCalls: [] as Array<Record<string, unknown>>,
  restaurantHookCalls: [] as Array<{ filters?: Record<string, unknown>; options?: unknown }>,
}))

vi.mock('../../hooks/useAuthUser', () => ({ useAuthUser: () => mocks.useAuthUser() }))
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ promptSignIn: mocks.promptSignIn }),
}))
vi.mock('../../context/RestaurantViewHistoryContext', () => ({
  useRestaurantViewHistory: () => ({ addViewedRestaurant: mocks.addViewedRestaurant }),
}))
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => mocks.navigate }
})
vi.mock('../../components/SEO', () => ({
  default: () => null,
  SITE_URL: 'https://www.travioghana.com',
  buildItemListSchema: () => ({}),
}))
vi.mock('../../components/TourCard', () => ({
  default: ({
    title,
    compactDurationOnMobile,
    bodyOfferBadgesOnMobile,
    imageClean,
    hideFeatures,
  }: {
    title: string
    compactDurationOnMobile?: boolean
    bodyOfferBadgesOnMobile?: boolean
    imageClean?: boolean
    hideFeatures?: boolean
  }) => (
    <div
      data-testid="tour-card"
      data-compact-mobile={String(Boolean(compactDurationOnMobile))}
      data-body-offers={String(Boolean(bodyOfferBadgesOnMobile))}
      data-image-clean={String(Boolean(imageClean))}
      data-hide-features={String(Boolean(hideFeatures))}
    >
      {title}
    </div>
  ),
}))
vi.mock('../../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../../components/RestaurantCard', () => ({
  default: ({ venue: card }: { venue: { name: string; slug?: string } }) => (
    <div data-testid="restaurant-card" data-slug={card.slug}>
      {card.name}
    </div>
  ),
}))
vi.mock('../../components/shared/OptimizedImage', () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ''} />,
}))
vi.mock('../tour-detail/TourWeather', () => ({ default: () => null }))
vi.mock('../places/DeferredLocationMap', () => ({
  default: ({
    entityKind,
    placeName,
    latitude,
    longitude,
    nearbyPlaces = [],
    nearbyRestaurants = [],
  }: {
    entityKind?: string
    placeName: string
    latitude: number
    longitude: number
    nearbyPlaces?: unknown[]
    nearbyRestaurants?: unknown[]
  }) => (
    <div
      data-testid="place-location-map"
      data-kind={entityKind ?? 'place'}
      data-place={placeName}
      data-lat={latitude}
      data-lng={longitude}
      data-places={nearbyPlaces.length}
      data-restaurants={nearbyRestaurants.length}
    />
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

let mockExplorePlaces: unknown[] = []
let mockExploreTours: unknown[] = []
let mockNearbyVenues: unknown[] = []
vi.mock('../../hooks/usePlaces', () => ({
  usePlacesDirectory: (filters: Record<string, unknown>) => {
    mocks.placesHookCalls.push(filters)
    return {
      data: { rows: mockExplorePlaces },
      isPending: false,
      isLoading: false,
    }
  },
}))
vi.mock('../../hooks/useExpeditionTours', () => ({
  useNearbyTours: (filters: Record<string, unknown>) => {
    mocks.tourHookCalls.push(filters)
    return { data: mockExploreTours, isLoading: false }
  },
}))
vi.mock('../../hooks/useRestaurantVenues', () => ({
  useRestaurantVenue: () => mocks.useRestaurantVenue(),
  useRestaurantVenueReviews: () => mocks.useRestaurantVenueReviews(),
  useRestaurantVenues: (
    filters?: Record<string, unknown>,
    options?: unknown,
  ) => {
    mocks.restaurantHookCalls.push({ filters, options })
    return {
      data: {
        pages: [
          {
            venues: mockNearbyVenues,
            pagination: { hasMore: false, nextCursor: null, limit: 12 },
          },
        ],
      },
      isPending: false,
      isError: false,
    }
  },
}))

vi.mock('../../hooks/useRestaurantActions', () => ({
  useMyRestaurantClaim: (...args: unknown[]) => mocks.useMyRestaurantClaim(...args),
  useReportRestaurantReview: (...args: unknown[]) => mocks.useReportRestaurantReview(...args),
  useMyRestaurantReview: (...args: unknown[]) => mocks.useMyRestaurantReview(...args),
  useCreateRestaurantReview: (...args: unknown[]) => mocks.useCreateRestaurantReview(...args),
  useReplaceRestaurantReview: (...args: unknown[]) => mocks.useReplaceRestaurantReview(...args),
  useUploadRestaurantReviewPhotos: (...args: unknown[]) =>
    mocks.useUploadRestaurantReviewPhotos(...args),
  useSubmitRestaurantClaim: (...args: unknown[]) => mocks.useSubmitRestaurantClaim(...args),
  useMyRestaurantVenues: (...args: unknown[]) => mocks.useMyRestaurantVenues(...args),
  useUpdateOwnRestaurantVenue: (...args: unknown[]) => mocks.useUpdateOwnRestaurantVenue(...args),
}))

const venue: RestaurantVenueDetail = {
  id: 'v1',
  slug: 'the-place',
  name: 'The Place',
  city: 'Accra',
  region: 'Greater Accra',
  country: 'Ghana',
  neighbourhood: 'Osu',
  addressLine: '1 Street',
  latitude: 5.5,
  longitude: -0.2,
  cuisines: ['Ghanaian'],
  dietary: ['vegetarian'],
  priceBand: 2,
  amenities: ['Outdoor seating'],
  coverPhoto: null,
  photos: [],
  rating: 4.6,
  reviewCount: 1,
  recentRating: null,
  recentReviewCount: 0,
  external: { source: 'GOOGLE', rating: 4.4, reviewCount: 80 },
  verifiedReviewCount: 1,
  rank: { position: 1, of: 20 },
  featured: false,
  displayOrder: 0,
  highDemand: false,
  offers: [],
  hours: { monday: { open: '11:00', close: '22:00' } },
  timezone: 'Africa/Accra',
  phone: '+233 20 000 0000',
  website: 'https://example.com',
  description: 'A neighbourhood restaurant.',
  menuUrl: 'https://example.com/menu',
  mealTypes: ['lunch', 'dinner'],
  distribution: { '5': 1, '4': 0, '3': 0, '2': 0, '1': 0 },
  externalStats: [
    {
      source: 'GOOGLE',
      rating: 4.4,
      reviewCount: 80,
      distribution: null,
      productUrl: 'https://maps.example.com',
      syncedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
}

const review = {
  id: 'r1',
  venueId: 'v1',
  status: 'APPROVED' as const,
  rating: 5,
  foodRating: 5,
  serviceRating: 4,
  atmosphereRating: null,
  valueRating: null,
  title: 'Good jollof',
  body: 'The jollof was excellent and the service was quick.',
  photos: [],
  companions: ['COUPLES'],
  visitedAt: '2026-02-10T00:00:00.000Z',
  source: 'TRAVIO_VERIFIED',
  proofMethod: 'EMAIL_INVITE',
  verified: true,
  helpfulCount: 2,
  createdAt: '2026-02-12T00:00:00.000Z',
}

function renderAt(path: string, pattern: string, element: React.ReactElement) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={pattern} element={element} />
      </Routes>
    </MemoryRouter>,
  )
}

function setDefaultMocks() {
  mocks.promptSignIn.mockReset()
  mocks.navigate.mockReset()
  mocks.addViewedRestaurant.mockReset()
  mocks.useAuthUser.mockReturnValue({ id: 'u1', email: 'diner@example.com' })
  mocks.useRestaurantVenue.mockReturnValue({
    data: venue,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  })
  mocks.useRestaurantVenueReviews.mockReturnValue({
    data: {
      pages: [
        {
          venueId: 'v1',
          reviews: [
            {
              ...review,
              author: { name: 'Ama', photoURL: null },
              verified: true,
            },
          ],
          distribution: venue.distribution,
          pagination: { limit: 10, hasMore: false, nextCursor: null },
        },
      ],
    },
    isPending: false,
    isError: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    refetch: vi.fn(),
  })
  mocks.useMyRestaurantClaim.mockReturnValue({
    data: { claim: null, membership: null, venue },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  })
  mocks.reportMutate.mockReset().mockResolvedValue({})
  mocks.useReportRestaurantReview.mockReturnValue({
    mutateAsync: mocks.reportMutate,
    isPending: false,
  })

  mocks.useMyRestaurantReview.mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    error: null,
  })
  mocks.createMutate.mockReset().mockResolvedValue({ review })
  mocks.replaceMutate.mockReset().mockResolvedValue({ review })
  mocks.uploadMutate.mockReset().mockResolvedValue({ photos: ['https://res.cloudinary.com/demo/image/upload/v1/photo.jpg'] })
  mocks.useCreateRestaurantReview.mockReturnValue({ mutateAsync: mocks.createMutate, isPending: false })
  mocks.useReplaceRestaurantReview.mockReturnValue({ mutateAsync: mocks.replaceMutate, isPending: false })
  mocks.useUploadRestaurantReviewPhotos.mockReturnValue({ mutateAsync: mocks.uploadMutate, isPending: false })

  mocks.claimMutate.mockReset().mockResolvedValue({ claim: {} })
  mocks.useSubmitRestaurantClaim.mockReturnValue({ mutateAsync: mocks.claimMutate, isPending: false })

  mocks.useMyRestaurantVenues.mockReturnValue({
    data: {
      venues: [
        {
          membership: { id: 'm1', role: 'OWNER', status: 'ACTIVE' },
          venue,
        },
      ],
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  })
  mocks.updateMutate.mockReset().mockResolvedValue({ venue })
  mocks.useUpdateOwnRestaurantVenue.mockReturnValue({ mutateAsync: mocks.updateMutate, isPending: false })
}

beforeEach(() => {
  localStorage.clear()
  setDefaultMocks()
  mockExplorePlaces = []
  mockExploreTours = []
  mockNearbyVenues = []
  mocks.placesHookCalls.length = 0
  mocks.tourHookCalls.length = 0
  mocks.restaurantHookCalls.length = 0
})

describe('RestaurantDetailPage', () => {
  it('shows Travio reviews and outside scores separately', () => {
    renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

    expect(screen.getByRole('heading', { name: 'The Place' })).toBeInTheDocument()
    expect(mocks.addViewedRestaurant).toHaveBeenCalledWith(venue)
    expect(document.querySelector('.review-rail__text')?.textContent).toContain('1 review')
    expect(screen.getByRole('heading', { name: 'Ratings from other sites' })).toBeInTheDocument()
    expect(screen.getAllByText('Google').length).toBeGreaterThan(0)
    expect(screen.getAllByText('The jollof was excellent and the service was quick.').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'Claim this restaurant' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Menu & meal service' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View the menu/ })).toHaveAttribute(
      'href',
      'https://example.com/menu',
    )
    const map = screen.getByTestId('place-location-map')
    expect(map).toHaveAttribute('data-kind', 'restaurant')
    expect(map).toHaveAttribute('data-place', 'The Place')

    const sidebar = document.querySelector('.rvd-sidebar') as HTMLElement
    const sideCards = [...sidebar.querySelectorAll<HTMLElement>(':scope > .rvd-side-card')]
    const locationIndex = sideCards.findIndex((card) => card.id === 'location')
    const ratingsIndex = sideCards.findIndex((card) =>
      card.textContent?.includes('Ratings from other sites'),
    )
    expect(locationIndex).toBeGreaterThan(ratingsIndex)
    expect(sidebar.querySelector('#location .rvd-map-square')).not.toBeNull()

    const card = document.querySelector('.traveller-card') as HTMLElement
    expect(card.querySelector('.traveller-avatar')).toHaveTextContent('A')
    expect(card.querySelector('.traveller-meta')).toHaveTextContent('February 10, 2026')
    expect(card.querySelector('.traveller-verified')).toHaveTextContent('Verified visit')
    expect(card.querySelector('.traveller-stars .star-rating')).toHaveAttribute(
      'aria-label',
      '5 out of 5 stars',
    )
  })

  it('connects the other verticals using coordinate-based nearby queries', () => {
    mockExploreTours = [
      {
        id: 't1',
        title: 'Osu Food Walk',
        category: 'Food',
        duration: '3 hours',
        features: '',
        price: '$40',
        rating: '4.8',
        reviews: 12,
        location: 'Accra, Ghana',
        image: '',
        source: 'expedition-go',
        slug: 'osu-food-walk',
        durationMinutes: 180,
        priceValue: 40,
        ratingValue: 4.8,
        latitude: 5.56,
        longitude: -0.19,
        distanceKm: 4.2,
      },
      {
        id: 't2',
        title: 'Far Away Tour',
        category: 'Adventure',
        duration: '6 days',
        features: '',
        price: '$900',
        rating: '4.5',
        reviews: 3,
        location: 'Kumasi, Ghana',
        image: '',
        source: 'expedition-go',
        slug: 'far-away-tour',
        latitude: 6.6885,
        longitude: -1.6244,
        distanceKm: 210,
      },
    ]
    mockExplorePlaces = [
      {
        name: 'Osu Castle',
        type: 'Heritage',
        city: 'Accra',
        region: 'Greater Accra',
        lat: 5.55,
        lng: -0.19,
        distanceKm: 6.1,
        slug: 'osu-castle',
        image: null,
        about: null,
        category: 'Heritage',
        tourCount: 5,
        avgRating: 4.4,
        startingPrice: 50,
      },
      {
        name: 'Far Place',
        type: 'Heritage',
        city: 'Kumasi',
        region: 'Ashanti',
        lat: 6.6885,
        lng: -1.6244,
        distanceKm: 210,
        slug: 'far-place',
        image: null,
        about: null,
        category: 'Heritage',
        tourCount: 2,
        avgRating: 4.1,
        startingPrice: 20,
      },
    ]
    mockNearbyVenues = [
      {
        id: 'v1',
        slug: 'the-place',
        name: 'The Place',
        city: 'Accra',
        region: 'Greater Accra',
        neighbourhood: 'Osu',
        latitude: 5.5,
        longitude: -0.2,
        cuisines: ['Ghanaian'],
        rating: 4.6,
        reviewCount: 10,
        coverPhoto: null,
        photos: [],
      },
      {
        id: 'v2',
        slug: 'near-tunnel-lounge',
        name: 'Near Tunnel Lounge',
        city: 'Accra',
        region: 'Greater Accra',
        neighbourhood: 'Osu',
        latitude: 5.503,
        longitude: -0.199,
        cuisines: ['African'],
        rating: 4.1,
        reviewCount: 5,
        coverPhoto: null,
        photos: [],
      },
      {
        id: 'v3',
        slug: 'near-simret',
        name: 'Near Simret',
        city: 'Accra',
        region: 'Greater Accra',
        neighbourhood: 'Cantonments',
        latitude: 5.57,
        longitude: -0.18,
        cuisines: ['Ethiopian'],
        rating: 4.4,
        reviewCount: 8,
        coverPhoto: null,
        photos: [],
      },
      {
        id: 'v4',
        slug: 'too-far-restaurant',
        name: 'Too Far Restaurant',
        city: 'Accra',
        region: 'Greater Accra',
        neighbourhood: 'Outskirts',
        latitude: 5.75,
        longitude: -0.1,
        cuisines: ['African'],
        rating: 4.9,
        reviewCount: 2,
        coverPhoto: null,
        photos: [],
      },
    ]
    renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

    const thingsToDo = screen
      .getByRole('heading', { name: 'Things to do near The Place' })
      .closest('section')
    expect(thingsToDo).not.toBeNull()
    expect(thingsToDo?.querySelector('.tour-rail')).not.toBeNull()
    expect(thingsToDo?.querySelector('.nearby-rail__row')).toBeNull()
    const tourCard = screen.getByTestId('tour-card')
    expect(tourCard).toHaveAttribute('data-compact-mobile', 'true')
    expect(tourCard).toHaveAttribute('data-body-offers', 'true')
    expect(tourCard).toHaveAttribute('data-image-clean', 'true')
    expect(tourCard).toHaveAttribute('data-hide-features', 'true')
    expect(screen.queryByText('Far Away Tour')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Places near The Place' })).toBeInTheDocument()
    expect(screen.queryByText('Far Place')).toBeNull()
    const map = screen.getByTestId('place-location-map')
    expect(map).toHaveAttribute('data-places', '1')
    expect(map).toHaveAttribute('data-restaurants', '2')
    expect(screen.getByRole('heading', { name: 'More restaurants nearby' })).toBeInTheDocument()
    expect(
      screen.getAllByTestId('restaurant-card').map((card) => card.textContent?.trim()),
    ).toEqual(['Near Tunnel Lounge', 'Near Simret'])
    expect(screen.getByRole('link', { name: 'See all things to do near The Place' })).toHaveAttribute(
      'href',
      '/tours?near=The+Place&nearLat=5.5&nearLng=-0.2',
    )
    expect(screen.getByRole('link', { name: 'See all places near The Place' })).toHaveAttribute(
      'href',
      '/places?view=all&near=The+Place&lat=5.5&lng=-0.2&radiusKm=50',
    )
    expect(screen.getByRole('link', { name: 'See all restaurants near The Place' })).toHaveAttribute(
      'href',
      '/restaurants?place=The+Place&lat=5.5&lng=-0.2&radiusKm=15',
    )

    expect(mocks.tourHookCalls.at(-1)).toMatchObject({
      lat: 5.5,
      lng: -0.2,
      city: 'Accra',
      radiusKm: 25,
      limit: 6,
      exact: true,
      enabled: true,
    })
    expect(mocks.placesHookCalls.at(-1)).toMatchObject({
      limit: 24,
      position: { lat: 5.5, lng: -0.2 },
      sort: 'nearby',
      region: '',
      enabled: true,
    })
    expect(mocks.restaurantHookCalls.at(-1)?.filters).toEqual({
      lat: 5.5,
      lng: -0.2,
      radiusKm: 15,
      sort: 'rating',
      limit: 50,
    })
    expect(mocks.restaurantHookCalls.at(-1)?.options).toEqual({ enabled: true })
  })

  it('falls back to region and city rails when the restaurant has no coordinates', () => {
    mocks.useRestaurantVenue.mockReturnValue({
      data: { ...venue, latitude: null, longitude: null },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

    expect(mocks.tourHookCalls.at(-1)).toMatchObject({
      lat: null,
      lng: null,
      city: 'Accra',
      radiusKm: 25,
      exact: true,
    })
    expect(mocks.placesHookCalls.at(-1)).toMatchObject({
      position: null,
      sort: '',
      region: 'Greater Accra',
    })
    expect(mocks.restaurantHookCalls.at(-1)?.filters).toEqual({
      city: 'Accra',
      sort: 'rating',
    })
    expect(screen.queryByTestId('place-location-map')).toBeNull()
  })

  it('keeps one share and one write-review action on the page', () => {
    renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

    expect(screen.getAllByRole('button', { name: 'Share' })).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: 'Write a review' })).toHaveLength(1)
    expect(screen.queryByRole('heading', { name: 'Share this restaurant' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Be the first to review' })).toBeNull()
  })

  it('merges saved guest comments into the rail and seeds a rating for unrated ones', () => {
    const highlight = {
      ...review,
      id: 'ext-h',
      rating: 5,
      title: 'Live music and sound',
      body: 'The band and singers were worth the entrance fee 150',
      source: 'IMPORTED',
      verified: false,
      externalSource: 'TRIPADVISOR' as const,
      isHighlight: true,
      author: { name: 'Tripadvisor reviewer', photoURL: null },
    }
    const unrated = {
      ...review,
      id: 'ext-u',
      rating: null,
      title: 'Guest impression',
      body: 'No score recorded.',
      source: 'IMPORTED',
      verified: false,
      externalSource: 'GOOGLE_MAPS' as const,
      isHighlight: false,
      author: { name: 'Google Maps reviewer', photoURL: null },
    }
    mocks.useRestaurantVenueReviews.mockReturnValue({
      data: {
        pages: [
          {
            venueId: 'v1',
            reviews: [],
            externalReviews: [highlight, unrated],
            highlight,
            externalSummary: {
              rating: 5,
              reviewCount: 2,
              sources: { TRIPADVISOR: 1, GOOGLE_MAPS: 1 },
            },
            distribution: venue.distribution,
            pagination: { limit: 10, hasMore: false, nextCursor: null },
          },
        ],
      },
      isPending: false,
      isError: false,
      isFetchingNextPage: false,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
    })

    renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

    // No per-source partition heading — the comments join the merged rail.
    expect(
      screen.queryByRole('heading', {
        name: 'Saved guest comments from Tripadvisor and Google Maps',
      }),
    ).toBeNull()
    expect(
      screen.getAllByText('The band and singers were worth the entrance fee 150').length,
    ).toBeGreaterThan(0)
    expect(screen.getAllByText('No score recorded.').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Tripadvisor/).length).toBeGreaterThan(0)
    // The unrated comment still gets stars (seeded) instead of "No rating recorded".
    expect(screen.queryByText('No rating recorded')).toBeNull()
    expect(document.querySelector('.traveller-card .star-rating')).not.toBeNull()
  })

  it('uses the tour photo gallery mosaic and opens the lightbox', async () => {
    mocks.useRestaurantVenue.mockReturnValue({
      data: {
        ...venue,
        coverPhoto: 'cover.jpg',
        photos: ['food.jpg', 'room.jpg', 'menu.jpg', 'extra.jpg'],
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })

    renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

    expect(screen.getByTestId('tour-gallery-mosaic')).toBeInTheDocument()
    // Tour-detail mosaic: hero on the left, THREE stacked tiles on the right.
    expect(screen.getAllByTestId(/^tour-gallery-tile-\d+$/)).toHaveLength(4)

    fireEvent.click(screen.getByTestId('tour-gallery-tile-0'))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('1 / 5')).toBeInTheDocument()
  })

  it('smooth-scrolls section links and marks the clicked section active', () => {
    const originalScrollIntoView = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'scrollIntoView',
    )
    const scrollIntoView = vi.fn()
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })

    try {
      renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

      const reviewsLink = screen.getByRole('link', { name: 'Reviews' })
      fireEvent.click(reviewsLink)

      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
      expect(reviewsLink).toHaveAttribute('aria-current', 'location')
      expect(window.location.hash).toBe('#reviews')
    } finally {
      if (originalScrollIntoView) {
        Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView)
      } else {
        Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
      }
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  })

  it('scrolls the sticky Hours card to its original page position', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const rectSpy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        const top = this.id === 'hours' ? 1110 : 0
        return { top, bottom: top, left: 0, right: 0, width: 0, height: 0 } as DOMRect
      })

    try {
      renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)
      // The Hours tab is gone from the nav; At a glance's "See all hours" is
      // the entry point into the sticky hours card.
      fireEvent.click(screen.getByRole('button', { name: 'See all hours' }))

      expect(scrollTo).toHaveBeenCalledWith({ top: 970, behavior: 'smooth' })
    } finally {
      scrollTo.mockRestore()
      rectSpy.mockRestore()
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  })

  it('updates the active section while scrolling', async () => {
    const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')
    const tops: Record<string, number> = {
      overview: 100,
      menu: 180,
      hours: 220,
      location: 500,
      reviews: 800,
    }
    const rectSpy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        const top = (tops[this.id] ?? 0) - window.scrollY
        return {
          top,
          bottom: top,
          left: 0,
          right: 0,
          width: 0,
          height: 0,
          x: 0,
          y: top,
          toJSON: () => ({}),
        } as DOMRect
      })
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 600 })

    try {
      renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)
      window.dispatchEvent(new Event('scroll'))

      await vi.waitFor(() =>
        expect(screen.getByRole('link', { name: 'Location' })).toHaveAttribute(
          'aria-current',
          'location',
        ),
      )
      expect(screen.getByRole('link', { name: 'Reviews' })).not.toHaveAttribute('aria-current')
    } finally {
      rectSpy.mockRestore()
      if (originalScrollY) {
        Object.defineProperty(window, 'scrollY', originalScrollY)
      } else {
        Reflect.deleteProperty(window, 'scrollY')
      }
    }
  })

  it('orders tabs by where sections appear while scrolling', async () => {
    const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')
    const tops: Record<string, number> = {
      overview: 955,
      menu: 1676,
      hours: 1110,
      reviews: 2331,
      location: 2855,
    }
    const rectSpy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        const top = tops[this.id] ?? 0
        return { top, bottom: top, left: 0, right: 0, width: 0, height: 0 } as DOMRect
      })
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })

    try {
      renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)

      await vi.waitFor(() => {
        const links = screen
          .getByRole('navigation', { name: 'Restaurant sections' })
          .querySelectorAll('a')
        expect([...links].map((link) => link.textContent)).toEqual([
          'Overview',
          'Menu',
          'Reviews',
          'Location',
        ])
      })
      expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute(
        'aria-current',
        'location',
      )
    } finally {
      rectSpy.mockRestore()
      if (originalScrollY) {
        Object.defineProperty(window, 'scrollY', originalScrollY)
      } else {
        Reflect.deleteProperty(window, 'scrollY')
      }
    }
  })

  it('activates Reviews before Location when scrolling past the review section', async () => {
    const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')
    const tops: Record<string, number> = {
      overview: 955,
      menu: 1676,
      hours: 1110,
      reviews: 2331,
      location: 2855,
    }
    const rectSpy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        const top = (tops[this.id] ?? 0) - window.scrollY
        return { top, bottom: top, left: 0, right: 0, width: 0, height: 0 } as DOMRect
      })
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 2200 })

    try {
      renderAt('/restaurants/the-place', '/restaurants/:slug', <RestaurantDetailPage />)
      window.dispatchEvent(new Event('scroll'))

      await vi.waitFor(() =>
        expect(screen.getByRole('link', { name: 'Reviews' })).toHaveAttribute(
          'aria-current',
          'location',
        ),
      )
      expect(screen.getByRole('link', { name: 'Location' })).not.toHaveAttribute('aria-current')

      Object.defineProperty(window, 'scrollY', { configurable: true, value: 2750 })
      window.dispatchEvent(new Event('scroll'))

      await vi.waitFor(() =>
        expect(screen.getByRole('link', { name: 'Location' })).toHaveAttribute(
          'aria-current',
          'location',
        ),
      )
    } finally {
      rectSpy.mockRestore()
      if (originalScrollY) {
        Object.defineProperty(window, 'scrollY', originalScrollY)
      } else {
        Reflect.deleteProperty(window, 'scrollY')
      }
    }
  })
})

describe('RestaurantReviewFormPage', () => {
  it('asks a signed-out diner to sign in', () => {
    mocks.useAuthUser.mockReturnValue(null)
    renderAt('/restaurants/the-place/review', '/restaurants/:slug/review', <RestaurantReviewFormPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(mocks.promptSignIn).toHaveBeenCalledWith('/restaurants/the-place/review')
    expect(mocks.createMutate).not.toHaveBeenCalled()
  })

  it('uploads photos first, then creates a review with real payload fields', async () => {
    const file = new File(['image'], 'meal.jpg', { type: 'image/jpeg' })
    renderAt('/restaurants/the-place/review', '/restaurants/:slug/review', <RestaurantReviewFormPage />)

    fireEvent.click(screen.getByRole('radio', { name: /Excellent/ }))
    fireEvent.change(screen.getByLabelText(/Your review/), {
      target: { value: 'The food and service were both excellent.' },
    })
    fireEvent.change(screen.getByLabelText('Add review photos'), { target: { files: [file] } })
    fireEvent.click(screen.getByLabelText('Couples'))
    fireEvent.click(screen.getByRole('checkbox', { name: /I certify that this review/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    await vi.waitFor(() => expect(mocks.uploadMutate).toHaveBeenCalledWith([file]))
    await vi.waitFor(() =>
      expect(mocks.createMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          rating: 5,
          body: 'The food and service were both excellent.',
          companions: ['COUPLES'],
          photos: ['https://res.cloudinary.com/demo/image/upload/v1/photo.jpg'],
        }),
      ),
    )
    expect(mocks.navigate).toHaveBeenCalledWith('/restaurants/the-place?review=submitted', {
      replace: true,
    })
  })

  it('does not submit until the diner certifies the review', () => {
    renderAt('/restaurants/the-place/review', '/restaurants/:slug/review', <RestaurantReviewFormPage />)

    fireEvent.click(screen.getByRole('radio', { name: /Excellent/ }))
    fireEvent.change(screen.getByLabelText(/Your review/), {
      target: { value: 'The food and service were both excellent.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    expect(mocks.createMutate).not.toHaveBeenCalled()
  })

  it('loads an owned review and submits a correction through the replace endpoint', async () => {
    mocks.useMyRestaurantReview.mockReturnValue({
      data: { review },
      isPending: false,
      isError: false,
      error: null,
    })
    renderAt(
      '/restaurants/the-place/reviews/r1/edit',
      '/restaurants/:slug/reviews/:reviewId/edit',
      <RestaurantReviewFormPage />,
    )

    expect(screen.getByRole('heading', { name: 'Update your review' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: /I certify that this review/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await vi.waitFor(() =>
      expect(mocks.replaceMutate).toHaveBeenCalledWith(
        expect.objectContaining({ rating: 5, body: review.body }),
      ),
    )
    expect(mocks.createMutate).not.toHaveBeenCalled()
  })
})

describe('RestaurantClaimPage', () => {
  it('starts a signed-in claim', async () => {
    renderAt('/restaurants/the-place/claim', '/restaurants/:slug/claim', <RestaurantClaimPage />)

    fireEvent.change(screen.getByLabelText(/Why should we believe/), {
      target: { value: 'I have managed this restaurant for six years.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send claim' }))

    await vi.waitFor(() =>
      expect(mocks.claimMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          contactEmail: 'diner@example.com',
          message: 'I have managed this restaurant for six years.',
        }),
      ),
    )
  })

  it('shows a pending claim without a second submit form', () => {
    mocks.useMyRestaurantClaim.mockReturnValue({
      data: {
        claim: { ...review, id: 'c1', status: 'PENDING', contactEmail: 'diner@example.com' },
        membership: null,
        venue,
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    renderAt('/restaurants/the-place/claim', '/restaurants/:slug/claim', <RestaurantClaimPage />)

    expect(screen.getByText('Your claim is waiting for review')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send claim' })).not.toBeInTheDocument()
  })

  it('sends an approved member to owner tools', () => {
    mocks.useMyRestaurantClaim.mockReturnValue({
      data: {
        claim: null,
        membership: { id: 'm1', role: 'OWNER', status: 'ACTIVE' },
        venue,
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    renderAt('/restaurants/the-place/claim', '/restaurants/:slug/claim', <RestaurantClaimPage />)

    expect(screen.getByText('You already manage this restaurant')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open owner tools' })).toHaveAttribute(
      'href',
      '/restaurants/the-place/manage',
    )
  })
})

describe('RestaurantManagePage', () => {
  it('lists restaurants an account is approved to manage', () => {
    renderAt('/restaurants/manage', '/restaurants/manage', <RestaurantManagePage />)

    expect(screen.getByRole('heading', { name: 'My restaurants' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'The Place' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Manage' })).toHaveAttribute(
      'href',
      '/restaurants/the-place/manage',
    )
  })

  it('saves presentation fields without sending rating fields', async () => {
    renderAt(
      '/restaurants/the-place/manage',
      '/restaurants/:slug/manage',
      <RestaurantManagePage />,
    )

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Updated description for diners.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Save changes/ }))

    await vi.waitFor(() => expect(mocks.updateMutate).toHaveBeenCalledOnce())
    const payload = mocks.updateMutate.mock.calls[0][0]
    expect(payload).toEqual(
      expect.objectContaining({ description: 'Updated description for diners.' }),
    )
    expect(payload).not.toHaveProperty('rating')
    expect(payload).not.toHaveProperty('externalStats')
  })
})
