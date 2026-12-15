import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import type { StayNearby } from '../../lib/stayDetail'
import type { StayDetailView } from '../../lib/stayDetailView'
import { searchGhanaLocations } from '../../lib/serpApiMapsSearch'
import StayLocation from './StayLocation'

vi.mock('./StayLocationMap', () => ({
  default: ({
    lat,
    lng,
    googleMapsUrl,
  }: {
    lat: number
    lng: number
    googleMapsUrl: string
  }) => (
    <div
      data-testid="stay-map"
      data-lat={lat}
      data-lng={lng}
      data-maps-url={googleMapsUrl}
    />
  ),
}))

vi.mock('../../lib/serpApiMapsSearch', () => ({
  searchGhanaLocations: vi.fn(),
}))

const view = {
  stay: {
    id: 'stay-1',
    slug: 'the-excellent-suite-apartment',
    name: 'The Excellent Suite Apartment',
    city: 'Accra',
    area: '',
    region: 'Greater Accra Region',
    address: 'Okumani Close, Accra, Ghana',
  },
  booking: null,
  location: {
    address: 'Okumani Close, Accra, Ghana, Accra, Greater Accra Region Region, Ghana',
    city: 'Accra',
    area: '',
    region: 'Greater Accra Region',
    lat: 5.6037,
    lng: -0.187,
    distance: null,
    publicTransport: null,
    locationRating: null,
    source: 'Travio Ghana',
  },
} as unknown as StayDetailView

const nearby: StayNearby = {
  landmarks: [{ name: 'Independence Arch', distance: '5 km' }],
  airport: { name: 'Kotoka International Airport', distance: '5 km' },
  transport: 'Trotro and shared taxi routes run nearby',
  note: 'Approximate walking and driving distances.',
}

function renderLocation() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <StayLocation view={view} nearby={nearby} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.mocked(searchGhanaLocations).mockReset()
})

describe('StayLocation SerpApi resolution', () => {
  it('uses the resolved place ID and coordinates for the map and Open map link', async () => {
    vi.mocked(searchGhanaLocations).mockResolvedValue({
      status: 'ok',
      results: [
        {
          title: 'Okumani Apartments',
          address: 'JR53+8W5, Okumani Apartments, Continental Cres, Accra',
          lat: 5.6082616,
          lng: -0.1951376,
          placeId: 'ChIJmSVbwLqb3w8RyfuN7FQ2_Mc',
        },
      ],
    })

    renderLocation()

    const map = await screen.findByTestId('stay-map')
    await waitFor(() =>
      expect(map).toHaveAttribute('data-lat', '5.6082616'),
    )
    expect(map).toHaveAttribute('data-lng', '-0.1951376')
    expect(map).toHaveAttribute(
      'data-maps-url',
      expect.stringContaining('query_place_id=ChIJmSVbwLqb3w8RyfuN7FQ2_Mc'),
    )

    expect(screen.getByRole('link', { name: /Open map/ })).toHaveAttribute(
      'href',
      expect.stringContaining('query_place_id=ChIJmSVbwLqb3w8RyfuN7FQ2_Mc'),
    )
    expect(searchGhanaLocations).toHaveBeenCalledWith(
      'Okumani Close, Accra, Ghana',
      { lat: 5.6037, lng: -0.187 },
    )
  })

  it('falls back to the address search and original coordinates when SerpApi is unavailable', async () => {
    vi.mocked(searchGhanaLocations).mockResolvedValue({
      status: 'not_configured',
      results: [],
    })

    renderLocation()

    await waitFor(() => expect(searchGhanaLocations).toHaveBeenCalled())
    const map = await screen.findByTestId('stay-map')
    expect(map).toHaveAttribute('data-lat', '5.6037')
    expect(map).toHaveAttribute('data-lng', '-0.187')
    expect(screen.getByRole('link', { name: /Open map/ })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Okumani+Close%2C+Accra%2C+Ghana',
    )
  })
})
