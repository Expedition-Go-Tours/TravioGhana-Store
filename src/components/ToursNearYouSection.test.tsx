import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ToursNearYouSection from './ToursNearYouSection'

const mocks = vi.hoisted(() => ({
  useNearbyPlace: vi.fn(),
  useNearbyTours: vi.fn(),
}))

vi.mock('../hooks/useNearbyPlace', () => ({ useNearbyPlace: mocks.useNearbyPlace }))
vi.mock('../hooks/useExpeditionTours', () => ({ useNearbyTours: mocks.useNearbyTours }))
vi.mock('./TourCardSkeleton', () => ({ default: () => <div data-testid="skeleton" /> }))
vi.mock('./TourCard', () => ({
  default: ({ title }: { title: string }) => <article>{title}</article>,
}))

beforeEach(() => {
  mocks.useNearbyPlace.mockReset()
  mocks.useNearbyTours.mockReset()
})

describe('ToursNearYouSection', () => {
  it('says "Near You" and preserves coordinates for an exact shared position', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Accra',
      nearMe: true,
      position: { lat: 5.6037, lng: -0.187 },
      source: 'exact',
      cityKnown: true,
      approximateCity: 'Accra',
    })
    mocks.useNearbyTours.mockReturnValue({
      data: [{ id: 't1', title: 'Nearby Tour', distanceKm: 4 }],
      isLoading: false,
    })

    render(
      <MemoryRouter>
        <ToursNearYouSection />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Experiences Near You' })).toBeInTheDocument()
    expect(screen.getByText('Nearby Tour')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View all/i })).toHaveAttribute(
      'href',
      '/tours?near=Accra&nearLat=5.6037&nearLng=-0.187',
    )
    expect(mocks.useNearbyTours).toHaveBeenCalledWith({
      lat: 5.6037,
      lng: -0.187,
      exact: true,
      city: 'Accra',
    })
  })

  it('keeps the standard Near You heading for an approximate GeoIP fix and ranks from its real coordinates', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Kumasi',
      nearMe: false,
      position: { lat: 6.6885, lng: -1.6244 },
      source: 'approximate',
      cityKnown: true,
      approximateCity: 'Kumasi',
    })
    mocks.useNearbyTours.mockReturnValue({
      data: [{ id: 't2', title: 'Kumasi Walk', distanceKm: 3.2 }],
      isLoading: false,
    })

    render(
      <MemoryRouter>
        <ToursNearYouSection />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Experiences Near You' })).toBeInTheDocument()
    expect(screen.queryByText('Based on your approximate network location')).toBeNull()
    expect(screen.getByText('Kumasi Walk')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View all/i })).toHaveAttribute(
      'href',
      '/tours?near=Kumasi&nearLat=6.6885&nearLng=-1.6244',
    )
    expect(mocks.useNearbyTours).toHaveBeenCalledWith({
      lat: 6.6885,
      lng: -1.6244,
      exact: false,
      city: 'Kumasi',
    })
  })

  it('does not claim Accra when GeoIP returns coordinates without a city', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Accra',
      nearMe: false,
      position: { lat: 8, lng: -2 },
      source: 'approximate',
      cityKnown: false,
      approximateCity: null,
    })
    mocks.useNearbyTours.mockReturnValue({
      data: [{ id: 't5', title: 'Mole National Park Tour', distanceKm: 30 }],
      isLoading: false,
    })

    render(
      <MemoryRouter>
        <ToursNearYouSection />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Experiences Near You' })).toBeInTheDocument()
    expect(screen.queryByText('Based on your approximate network location')).toBeNull()
    expect(screen.getByRole('link', { name: /View all/i })).toHaveAttribute(
      'href',
      '/tours?nearLat=8&nearLng=-2',
    )
  })

  it('labels an explicit Accra fallback honestly instead of claiming Near You', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Accra',
      nearMe: false,
      position: { lat: 5.6037, lng: -0.187 },
      source: 'fallback',
      cityKnown: false,
      approximateCity: null,
    })
    mocks.useNearbyTours.mockReturnValue({
      data: [{ id: 't3', title: 'Accra Classic', distanceKm: 2.4 }],
      isLoading: false,
    })

    render(
      <MemoryRouter>
        <ToursNearYouSection />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Popular experiences in Accra' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View all/i })).toHaveAttribute('href', '/tours?near=Accra')
    expect(mocks.useNearbyTours).toHaveBeenCalledWith({
      lat: null,
      lng: null,
      exact: false,
      city: 'Accra',
    })
  })

  it('renames the rail when the closest available experience is beyond 50 km', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Ho',
      nearMe: false,
      position: { lat: 6.6115, lng: 0.4713 },
      source: 'approximate',
      cityKnown: true,
      approximateCity: 'Ho',
    })
    mocks.useNearbyTours.mockReturnValue({
      data: [{ id: 't4', title: 'Accra Day Trip', distanceKm: 180 }],
      isLoading: false,
    })

    render(
      <MemoryRouter>
        <ToursNearYouSection />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Closest experiences to Ho' })).toBeInTheDocument()
    expect(screen.queryByText('Based on your approximate network location')).toBeNull()
  })

  it('hides itself when there are no nearby tours', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Accra',
      nearMe: true,
      position: { lat: 5.6037, lng: -0.187 },
      source: 'exact',
      cityKnown: true,
      approximateCity: 'Accra',
    })
    mocks.useNearbyTours.mockReturnValue({ data: [], isLoading: false })

    const { container } = render(
      <MemoryRouter>
        <ToursNearYouSection />
      </MemoryRouter>,
    )

    expect(container).toBeEmptyDOMElement()
  })
})
