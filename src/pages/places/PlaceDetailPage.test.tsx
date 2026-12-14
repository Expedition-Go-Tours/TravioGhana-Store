import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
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

vi.mock('../../hooks/usePlaces', () => ({
  usePlaceDetail: () => ({ data: mockDetail, isLoading: false, isError: false }),
}))

let mockPlaceReviews: Array<{
  id: string
  rating: number
  title: string | null
  body: string | null
  author: { name: string }
}> = []

let mockHighlight: {
  id: string
  rating: number
  title: string | null
  body: string | null
  externalSource: 'TRIPADVISOR' | 'GOOGLE_MAPS'
  externalPublishedOn: string | null
  visitedAt: string | null
  isHighlight: boolean
  author: { name: string }
} | null = null

vi.mock('../../hooks/usePlaceReviews', () => ({
  usePlaceReviews: () => ({ data: { pages: [{ reviews: mockPlaceReviews, highlight: mockHighlight }] } }),
}))

vi.mock('../../hooks/useHomepageSections', () => ({
  useAttractionTours: () => ({ data: mockAttractionTours }),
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
    expect(screen.getByRole('heading', { name: 'Tours & experiences' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See options' })).toHaveAttribute('href', '#place-tours')
    expect(screen.getByRole('heading', { name: 'Good to know' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Frequently asked questions' })).toBeNull()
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

  it('credits the hero photo, which the gallery list does not carry', () => {
    // Most heroes are CC BY / CC BY-SA. The hero is excluded from the gallery
    // query, so its attribution has to come from heroCredit/heroLicense —
    // otherwise the place page publishes it uncredited.
    mockDetail = {
      ...detail,
      place: {
        ...detail.place,
        heroImage: 'https://res.cloudinary.com/demo/places/ghana/kakum/01.jpg',
        heroCredit: 'Boadu Emma / Wikimedia Commons',
        heroLicense: 'CC BY-SA 4.0',
        gallery: [],
      },
    }
    renderPage()

    expect(
      screen.getByText(/Photos: Boadu Emma \/ Wikimedia Commons — CC BY-SA 4\.0/),
    ).toBeInTheDocument()

    mockDetail = detail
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

    expect(screen.getByRole('heading', { name: 'Experiences near Kakum National Park' })).toBeInTheDocument()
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

  it('shows the attributed Tripadvisor score while Travio reviews build', () => {
    mockPlaceReviews = []
    mockDetail = {
      ...detail,
      place: {
        ...detail.place,
        visit: {
          phone: null, email: null, website: null, address: null, postalCode: null,
          hours: null, alternativeHours: null, hoursAdvisory: null, hoursStatus: null,
          background: null, visitorNotes: null, accessNote: null, bookingNotes: null,
          mapsUrl: null, social: null,
          tripadvisor: {
            rating: 4.4,
            reviews: 447,
            url: 'https://www.tripadvisor.com/Attraction_Review-g293797-d123-Reviews-Kakum.html',
          },
        },
      },
    }
    renderPage()

    expect(screen.getByRole('heading', { name: 'Why travellers love this' })).toBeInTheDocument()
    expect(screen.getByText('4.4')).toBeInTheDocument()
    expect(screen.getByText('447 reviews on Tripadvisor')).toBeInTheDocument()
    expect(screen.getByText('A traveller favourite, according to Tripadvisor')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Read on Tripadvisor/ })).toHaveAttribute(
      'href',
      'https://www.tripadvisor.com/Attraction_Review-g293797-d123-Reviews-Kakum.html',
    )
  })

  it('does not render a Tripadvisor link when the directory has no listing URL', () => {
    mockPlaceReviews = []
    mockDetail = {
      ...detail,
      place: {
        ...detail.place,
        visit: {
          phone: null, email: null, website: null, address: null, postalCode: null,
          hours: null, alternativeHours: null, hoursAdvisory: null, hoursStatus: null,
          background: null, visitorNotes: null, accessNote: null, bookingNotes: null,
          mapsUrl: null, social: null,
          tripadvisor: { rating: 4.4, reviews: 447, url: null },
        },
      },
    }
    renderPage()

    expect(screen.getByText('447 reviews on Tripadvisor')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Read on Tripadvisor/ })).toBeNull()
  })

  it('prefers recent Travio reviews over the Tripadvisor block', () => {
    mockPlaceReviews = [{
      id: 'r1',
      rating: 5,
      title: 'The canopy walk is worth the climb',
      body: 'Went early, had the walkway almost to ourselves.',
      author: { name: 'Ama' },
    }]
    mockDetail = {
      ...detail,
      place: {
        ...detail.place,
        visit: {
          phone: null, email: null, website: null, address: null, postalCode: null,
          hours: null, alternativeHours: null, hoursAdvisory: null, hoursStatus: null,
          background: null, visitorNotes: null, accessNote: null, bookingNotes: null,
          mapsUrl: null, social: null,
          tripadvisor: { rating: 4.4, reviews: 447, url: 'https://www.tripadvisor.com/x' },
        },
      },
    }
    renderPage()

    expect(screen.getByText('The canopy walk is worth the climb')).toBeInTheDocument()
    expect(screen.queryByText('447 reviews on Tripadvisor')).toBeNull()
    mockPlaceReviews = []
  })

  it('features the imported highlight when there are no Travio reviews yet', () => {
    mockPlaceReviews = []
    mockHighlight = {
      id: 'h1',
      rating: 5,
      title: 'An hour with a garden guide',
      body: 'The guide explained the main sights and left time to wander.',
      externalSource: 'TRIPADVISOR',
      externalPublishedOn: '2023-10-30T00:00:00.000Z',
      visitedAt: '2023-08-01T00:00:00.000Z',
      isHighlight: true,
      author: { name: 'Tripadvisor reviewer' },
    }
    mockDetail = detail
    renderPage()

    expect(screen.getByText('Highlight · Tripadvisor')).toBeInTheDocument()
    expect(screen.getByText('An hour with a garden guide')).toBeInTheDocument()
    expect(screen.queryByText('Be the first to put this place on the map')).toBeNull()
    mockHighlight = null
  })

  it('invites the first review when there are neither Travio reviews nor Tripadvisor data', () => {
    mockPlaceReviews = []
    mockDetail = detail
    renderPage()

    expect(screen.getByText('Be the first to put this place on the map')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Write a review' })).toHaveAttribute(
      'href',
      '/places/kakum-national-park/review',
    )
  })
})
