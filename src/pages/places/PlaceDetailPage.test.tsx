import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, waitFor } from '@testing-library/react'
import PlaceDetailPage from './PlaceDetailPage'
import type { PlaceDetail } from '../../hooks/usePlaces'

const detail: PlaceDetail = {
  place: {
    id: 'p1',
    name: 'Kakum National Park',
    slug: 'kakum-national-park',
    town: 'Cape Coast',
    region: 'Central',
    category: 'Nature & Wildlife',
    placeType: 'Attraction',
    about: 'A coastal rainforest reserve known for its canopy walkway.',
    aliases: null,
    latitude: 5.35,
    longitude: -1.38,
    heroImage: null,
    tourCount: 2,
    avgRating: 4.9,
    totalBookings: 10,
    startingPrice: 110,
  },
  nearby: [
    {
      name: 'Cape Coast Castle', slug: 'cape-coast-castle', town: 'Cape Coast', region: 'Central',
      category: 'Heritage & History', placeType: 'Attraction', heroImage: null,
      tourCount: 3, avgRating: 4.8, startingPrice: 120,
    },
  ],
}

let mockDetail: PlaceDetail | null = detail
const defaultAttractionTours: unknown[] = [
  {
    id: 't1', title: 'Kakum Canopy Walk Adventure', slug: 'kakum-canopy',
    durationMinutes: 420, startingPrice: 110, averageRating: 4.9, reviewCount: 88,
    coverPhoto: null, photos: [], city: 'Cape Coast', country: 'Ghana',
    category: 'Adventure', tags: [], supplier: { name: 'Local guide' },
  },
]
let mockAttractionTours: unknown[] = defaultAttractionTours
let mockPlaceScopedTours: unknown[] = []

vi.mock('../../components/SEO', () => ({
  default: () => null,
  SITE_URL: 'https://www.travioghana.com',
  buildBreadcrumbSchema: () => ({}),
  buildItemListSchema: () => ({}),
}))
vi.mock('../../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../../components/place-reviews/PlaceReviewsSection', () => ({
  default: () => <div data-testid="place-reviews" />,
}))
vi.mock('../tour-detail/GalleryDialog', () => ({
  default: ({ open, initialIndex }: { open: boolean; initialIndex: number }) =>
    open ? <div data-testid="gallery-dialog">photo {initialIndex}</div> : null,
}))
vi.mock('../../components/TourCard', () => ({ default: ({ title }: { title: string }) => <div data-testid="tour-card">{title}</div> }))
vi.mock('../../components/RestaurantCard', () => ({
  default: ({ venue }: { venue: { name: string } }) => <div data-testid="restaurant-card">{venue.name}</div>,
}))
vi.mock('./DeferredLocationMap', () => ({
  default: ({
    entityKind,
    placeName,
    railTours,
    nearbyTours = [],
  }: {
    entityKind?: string
    placeName: string
    railTours: unknown[]
    nearbyTours?: unknown[]
  }) => (
    <div
      data-testid="place-location-map"
      data-kind={entityKind ?? 'place'}
      data-place={placeName}
      data-rail={railTours.length}
      data-nearby={nearbyTours.length}
    />
  ),
}))

let mockNearbyPlaces: unknown[] = []
let mockNearbyRestaurants: unknown[] = []
let mockNearbyMapTours: unknown[] = []
vi.mock('../../hooks/usePlaces', () => ({
  usePlaceDetail: () => ({ data: mockDetail, isLoading: false, isError: false }),
  usePlacesDirectory: () => ({
    data: { rows: mockNearbyPlaces },
    isPending: false,
    isLoading: false,
  }),
}))
vi.mock('../../hooks/usePlaceReviews', () => ({
  usePlaceReviews: () => ({
    data: { pages: [{ reviews: [], sampleReviews: [] }] },
    isPending: false,
    isError: false,
  }),
}))
vi.mock('../../hooks/useRestaurantVenues', () => ({
  useRestaurantVenues: () => ({
    data: { pages: [{ venues: mockNearbyRestaurants }] },
    isPending: false,
    isLoading: false,
  }),
}))


vi.mock('../../hooks/useHomepageSections', () => ({
  useAttractionTours: () => ({ data: mockAttractionTours }),
  usePlaceTours: () => ({ data: mockAttractionTours }),
  mapToTourCard: (tour: Record<string, unknown>) => ({
    id: tour.id,
    title: tour.title,
    slug: tour.slug,
    category: tour.category ?? '',
    duration: '7 hours',
    features: '',
    price: '$110',
    priceValue: 110,
    rating: '4.9',
    ratingValue: 4.9,
    reviews: 88,
    location: 'Cape Coast, Ghana',
    image: '',
    photos: [],
    source: 'expedition-go',
  }),
}))

vi.mock('../../lib/placeHistory', () => ({
  useRecentPlaces: () => [{
    slug: 'cape-coast-castle', name: 'Cape Coast Castle', image: null,
    town: 'Cape Coast', region: 'Central', category: 'Heritage & History', viewedAt: 1,
  }],
  recordRecentPlace: () => [{
    slug: 'cape-coast-castle', name: 'Cape Coast Castle', image: null,
    town: 'Cape Coast', region: 'Central', category: 'Heritage & History', viewedAt: 1,
  }],
}))

vi.mock('../../hooks/useExpeditionTours', () => ({
  useAllExpeditionTours: () => ({ data: { tours: mockPlaceScopedTours, placeScope: null } }),
  useNearbyTours: () => ({ data: mockNearbyMapTours }),
}))

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/places/kakum-national-park']}>
      <PlaceDetailPage />
    </MemoryRouter>,
  )
}

describe('PlaceDetailPage', () => {
  it('renders the place, its tours and the plan-your-visit sidebar', () => {
    mockDetail = detail
    renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Kakum National Park' })).toBeInTheDocument()
    expect(screen.getAllByText('A coastal rainforest reserve known for its canopy walkway.').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Tours that include Kakum National Park' })).toBeInTheDocument()
    expect(screen.getAllByTestId('tour-card').length).toBeGreaterThan(0)
    expect(document.querySelector('#place-tours .tour-rail')).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Tours & experiences' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See options' })).toHaveAttribute('href', '#place-tours')
    expect(screen.getByRole('heading', { name: 'Good to know' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Frequently asked questions' })).toBeInTheDocument()
    expect(screen.getByText('Where is Kakum National Park located?')).toBeInTheDocument()
  })

  it('hides the generic Family & Recreation / Family-friendly taxonomy while keeping the region chip', () => {
    mockDetail = {
      ...detail,
      place: {
        ...detail.place,
        category: 'Family & Recreation',
        tags: ['family'],
      },
    }
    renderPage()

    expect(document.querySelector('.place-detail__badge')).toBeNull()
    expect(screen.queryByText('Family & Recreation')).toBeNull()
    expect(screen.queryByText('Family-friendly')).toBeNull()
    expect(screen.getAllByText('Central Region').length).toBeGreaterThan(0)
  })

  it('uses the same photo gallery component as tour detail', async () => {
    mockDetail = {
      ...detail,
      place: {
        ...detail.place,
        heroImage: 'hero.jpg',
        gallery: [
          { url: 'forest.jpg', credit: 'Photographer', license: 'CC BY 4.0' },
        ],
      },
    }
    const { container } = renderPage()

    expect(container.querySelector('.tour-image-gallery')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'View all 2 photos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go back' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull()
    expect(screen.queryByText('See all places')).toBeNull()
    await waitFor(() => {
      expect(screen.queryAllByTestId(/^tour-gallery-tile-\d+$/)).toHaveLength(2)
    })
  })

  it('shows one clean empty state when no tours are linked', () => {
    mockAttractionTours = []
    mockDetail = detail
    renderPage()

    expect(screen.getByRole('heading', { name: 'No tours listed yet' })).toBeInTheDocument()
    expect(screen.queryByText('We are still connecting guides to this place.')).toBeNull()
    expect(screen.queryByText(/New experiences are added regularly/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See all tours' })).toHaveAttribute('href', '/tours')
    mockAttractionTours = defaultAttractionTours
  })

  it('renders the city variant with things to do instead of including tours', () => {
    mockDetail = {
      ...detail,
      place: { ...detail.place, name: 'Accra', slug: 'accra', town: 'Accra', region: 'Greater Accra', placeType: 'Major City', category: 'City / Town' },
      nearby: [],
    }
    renderPage()

    expect(screen.getByRole('heading', { name: 'Nearby tours' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Tours that include/ })).not.toBeInTheDocument()
  })

  it('shows the not-found page when the slug has no place', () => {
    mockDetail = null
    renderPage()

    expect(screen.queryByRole('heading', { level: 1, name: 'Kakum National Park' })).not.toBeInTheDocument()
  })

  it('renders contact, hours and plan-your-visit notes from the directory', () => {
    mockDetail = {
      ...detail,
      place: {
        ...detail.place,
        visit: {
          phone: '+233 24 000 0000',
          email: 'hello@kakumnationalpark.com',
          website: 'kakumnationalpark.com',
          address: 'Kakum National Park, Cape Coast',
          postalCode: null,
          hours: 'Mon–Sun 07:00–17:00',
          alternativeHours: null,
          hoursAdvisory: null,
          hoursStatus: 'Published by venue source',
          background: null,
          visitorNotes: 'Wear comfortable shoes.',
          accessNote: 'About 30 minutes from Cape Coast.',
          bookingNotes: 'Book ahead in December.',
          mapsUrl: null,
          social: { instagram: 'https://instagram.com/kakum' },
          tripadvisor: { rating: 4.5, reviews: 1234 },
        },
      },
    }
    renderPage()

    expect(screen.getByText('Today · 07:00–17:00')).toBeInTheDocument()
    expect(screen.getAllByText('07:00–17:00')).toHaveLength(7)
    expect(screen.getByRole('heading', { name: 'Hours' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'See all hours' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '+233 24 000 0000' })).toHaveAttribute('href', 'tel:+233240000000')
    expect(screen.getByRole('link', { name: 'hello@kakumnationalpark.com' })).toHaveAttribute(
      'href',
      'mailto:hello@kakumnationalpark.com',
    )
    expect(screen.getByRole('link', { name: 'kakumnationalpark.com' })).toHaveAttribute(
      'href',
      'https://kakumnationalpark.com',
    )
    expect(screen.getByText(/4\.5 \/ 5 · 1,234 reviews/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Instagram/ })).toHaveAttribute(
      'href',
      'https://instagram.com/kakum',
    )
    expect(screen.getByRole('heading', { name: 'Plan your visit' })).toBeInTheDocument()
    expect(screen.getByText('Wear comfortable shoes.')).toBeInTheDocument()
    expect(screen.getByText('About 30 minutes from Cape Coast.')).toBeInTheDocument()
    expect(screen.getByText('Book ahead in December.')).toBeInTheDocument()
  })


  it('falls back to experiences near the place when no tour names it', () => {
    // After the catalogue rebuild most places have no tour whose itinerary
    // names them. The rail then uses the place-scoped listing (name/tags →
    // radius → region) and must NOT keep claiming "Tours that include X".
    mockAttractionTours = []
    mockPlaceScopedTours = [{
      id: 't9', title: 'Cape Coast & Kakum Day Trip', slug: 'cape-coast-kakum',
      category: 'Nature & Wildlife', duration: '7 hours', features: '',
      price: '$110', priceValue: 110, rating: '4.9', ratingValue: 4.9,
      reviews: 88, location: 'Cape Coast, Ghana', image: '', photos: [],
      source: 'expedition-go',
    }]
    mockDetail = detail
    renderPage()

    expect(screen.getByRole('heading', { name: 'Tours and Experiences near Kakum National Park' })).toBeInTheDocument()
    expect(screen.getAllByTestId('tour-card').length).toBeGreaterThan(0)

    mockAttractionTours = defaultAttractionTours
    mockPlaceScopedTours = []
  })

  it('hides visit blocks for a place the directory has no data for', () => {
    mockDetail = detail
    renderPage()

    expect(screen.queryByRole('heading', { name: 'Plan your visit' })).toBeNull()
    expect(screen.queryByText('Hours')).toBeNull()
    expect(screen.queryByText('Website')).toBeNull()
  })

  it('keeps one reviews section and drops the look-alike love section', () => {
    renderPage()

    expect(screen.queryByRole('heading', { name: 'Why travellers love this' })).toBeNull()
    expect(screen.queryByText('Be the first to put this place on the map')).toBeNull()
    expect(screen.queryByText('A traveller favourite, according to Tripadvisor')).toBeNull()
    // The merged review rail is the single traveller-voice section now.
    const reviews = screen.getByTestId('place-reviews')
    expect(reviews).toBeInTheDocument()
    const tours = document.querySelector('#place-tours')
    expect(tours).not.toBeNull()
    expect(reviews.compareDocumentPosition(tours!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('renders the interactive location map with rail and nearby tours', () => {
    mockDetail = detail
    mockAttractionTours = defaultAttractionTours
    mockNearbyMapTours = [
      { id: 'nearby-1', title: 'Accra Walking Tour', slug: 'accra-walking', latitude: 5.55, longitude: -0.2 },
    ]
    renderPage()

    const map = screen.getByTestId('place-location-map')
    expect(map).toHaveAttribute('data-kind', 'place')
    expect(map).toHaveAttribute('data-place', 'Kakum National Park')
    expect(map).toHaveAttribute('data-rail', '1')
    expect(map).toHaveAttribute('data-nearby', '1')
    mockNearbyMapTours = []
  })

  it('connects the other verticals with the explore modules', () => {
    mockNearbyPlaces = [
      {
        name: 'Elmina Castle',
        type: 'Heritage',
        city: 'Elmina',
        region: 'Central',
        lat: null,
        lng: null,
        slug: 'elmina-castle',
        image: null,
        about: null,
        category: 'Heritage',
        tourCount: 4,
        avgRating: 4.6,
        startingPrice: 60,
      },
    ]
    mockNearbyRestaurants = [
      {
        id: 'r1',
        slug: 'bush-lounge',
        name: 'Bush Lounge',
        city: 'Cape Coast',
        region: 'Central',
        neighbourhood: null,
        addressLine: null,
        cuisines: ['Grill'],
        dietary: [],
        priceBand: 2,
        amenities: [],
        coverPhoto: null,
        photos: [],
        rating: 4.5,
        reviewCount: 12,
        recentRating: null,
        recentReviewCount: 0,
        external: null,
        verifiedReviewCount: 12,
        rank: null,
        featured: false,
        displayOrder: 0,
        highDemand: false,
        offers: [],
      },
    ]
    renderPage()

    expect(screen.getByRole('heading', { name: 'More Places near Kakum National Park' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Restaurants near Kakum National Park' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See all places near Kakum National Park' })).toHaveAttribute(
      'href',
      '/places?view=all&near=Kakum+National+Park&lat=5.35&lng=-1.38&radiusKm=50',
    )
    expect(screen.getByRole('link', { name: 'See all restaurants near Kakum National Park' })).toHaveAttribute(
      'href',
      '/restaurants?place=Kakum+National+Park&lat=5.35&lng=-1.38&radiusKm=10',
    )
    expect(screen.getByRole('link', { name: /Cape Coast Castle/ })).toBeInTheDocument()
    mockNearbyPlaces = []
    mockNearbyRestaurants = []
  })
})
