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
  it('measures from the shared coordinates when the traveller has shared them', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Accra',
      nearMe: true,
      position: { lat: 5.6037, lng: -0.187 },
    })
    mocks.useNearbyTours.mockReturnValue({
      data: [{ id: 't1', title: 'Nearby Tour' }],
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
      '/tours?near=Accra',
    )
    expect(mocks.useNearbyTours).toHaveBeenCalledWith({
      lat: 5.6037,
      lng: -0.187,
      city: 'Accra',
    })
  })

  it('falls back to the detected city centroid and still renders', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Kumasi',
      nearMe: false,
      position: { lat: 6.6885, lng: -1.6244 },
    })
    mocks.useNearbyTours.mockReturnValue({
      data: [{ id: 't2', title: 'Kumasi Walk' }],
      isLoading: false,
    })

    render(
      <MemoryRouter>
        <ToursNearYouSection />
      </MemoryRouter>,
    )

    expect(screen.getByText('Kumasi Walk')).toBeInTheDocument()
    expect(mocks.useNearbyTours).toHaveBeenCalledWith({
      lat: null,
      lng: null,
      city: 'Kumasi',
    })
  })

  it('hides itself when there are no nearby tours', () => {
    mocks.useNearbyPlace.mockReturnValue({
      city: 'Accra',
      nearMe: true,
      position: { lat: 5.6037, lng: -0.187 },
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
