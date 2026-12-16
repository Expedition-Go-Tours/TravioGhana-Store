import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import PickupSelectModal from './PickupSelectModal'
import { useLocationAutocomplete } from '@/hooks/useLocationAutocomplete'
import type { LocationResult } from '@/hooks/useLocationAutocomplete'
import { reverseGeocode } from '@/lib/locations'
import { searchFallbackLocations, searchGhanaLocations } from '@/lib/serpApiMapsSearch'

vi.mock('@/hooks/useLocationAutocomplete', () => ({
  useLocationAutocomplete: vi.fn(() => ({
    search: vi.fn(),
    retry: vi.fn(),
    clear: vi.fn(),
    results: [],
    loading: false,
    error: null,
  })),
}))

vi.mock('@/lib/locations', () => ({
  reverseGeocode: vi.fn(),
}))

vi.mock('@/lib/serpApiMapsSearch', () => ({
  searchGhanaLocations: vi.fn(),
  searchFallbackLocations: vi.fn(),
}))

// Capture the props handed to LocationMap so tests can fire the map's
// onUserPointChange (the drag handler) exactly like the real map would.
const { mapProps } = vi.hoisted(() => ({
  mapProps: { current: {} as Record<string, unknown> },
}))
vi.mock('./LocationMap', () => ({
  default: (props: Record<string, unknown>) => {
    mapProps.current = props
    return <div data-testid="location-map" />
  },
}))

const mockAutocomplete = vi.mocked(useLocationAutocomplete)
const mockReverseGeocode = vi.mocked(reverseGeocode)
const mockSearchGhana = vi.mocked(searchGhanaLocations)
const mockSearchFallback = vi.mocked(searchFallbackLocations)

const searchResult: LocationResult = {
  formatted: 'Accra Mall, Spintex Road, Accra, Ghana',
  latitude: 5.6199791,
  longitude: -0.1731861,
  city: 'Accra',
  country: 'Ghana',
  region: 'Greater Accra Region',
  countryCode: 'gh',
  postcode: null,
  street: 'Spintex Road',
  housenumber: null,
  category: null,
  source: 'geoapify',
  confidence: 0.9,
}

const baseProps = {
  open: true,
  onClose: vi.fn(),
  tour: { meetingMode: 'pickup' as const },
  points: [],
  mapTour: {},
  contact: { location: '', pickupLater: false, pickupLat: null, pickupLng: null, pickupArea: '' },
  onContactChange: vi.fn(),
  loading: false,
}

// A drawn zone square around (5.55–5.57, -0.2–-0.17) — geofenced tour.
const DRAWN_ZONE: [number, number][] = [
  [5.55, -0.2],
  [5.57, -0.2],
  [5.57, -0.17],
  [5.55, -0.17],
]
const zonePoint = {
  id: 'zone-0',
  kind: 'zone' as const,
  name: 'Osu',
  address: 'Osu, Accra, Ghana',
  lat: 5.56,
  lng: -0.185,
  polygon: DRAWN_ZONE,
  query: '',
}

// A location-only pickup area (no drawn polygon) with a 15 km configured
// radius — the map draws a 15 km circle, so validation must use it too.
const radiusZonePoint = {
  id: 'zone-radius',
  kind: 'zone' as const,
  name: 'Oasis Park',
  address: 'Accra, Ghana',
  lat: 5.56,
  lng: -0.185,
  radiusKm: 15,
  query: '',
}

const outsideSearchResult: LocationResult = {
  ...searchResult,
  formatted: 'Somewhere Far, Ghana',
  latitude: 5.9,
  longitude: -0.5,
}

beforeEach(() => {
  vi.clearAllMocks()
  mockAutocomplete.mockReturnValue({
    search: vi.fn(),
    retry: vi.fn(),
    clear: vi.fn(),
    results: [searchResult],
    loading: false,
    error: null,
  })
  mockReverseGeocode.mockResolvedValue(null)
  mockSearchGhana.mockResolvedValue({ status: 'empty', results: [] })
})

describe('PickupSelectModal search', () => {
  it('closes the modal from the header close button', () => {
    const onClose = vi.fn()
    render(<PickupSelectModal {...baseProps} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: /close pickup selector/i }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('reveals the paste-link action when the search field is focused', () => {
    render(<PickupSelectModal {...baseProps} />)
    fireEvent.focus(screen.getByPlaceholderText('Search your hotel or location'))
    expect(screen.getByText(/Paste a Google Maps link/i)).toBeInTheDocument()
  })

  it('runs the Geoapify search on typing and shows suggestions', () => {
    render(<PickupSelectModal {...baseProps} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Accra Mall' } })

    expect(mockAutocomplete().search).toHaveBeenCalledWith('Accra Mall')
    expect(screen.getByText('Accra Mall, Spintex Road, Accra, Ghana')).toBeInTheDocument()
  })

  it('pins the selected suggestion and commits it on Select', () => {
    const onContactChange = vi.fn()
    const onClose = vi.fn()
    render(<PickupSelectModal {...baseProps} onContactChange={onContactChange} onClose={onClose} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Accra Mall' } })
    fireEvent.click(screen.getByText('Accra Mall, Spintex Road, Accra, Ghana'))

    // The search box empties once the location is selected — the selection
    // shows in the left-panel "Your location" row instead.
    expect(input).toHaveValue('')

    const select = screen.getByRole('button', { name: /Select/ })
    expect(select).not.toBeDisabled()
    fireEvent.click(select)

    expect(onContactChange).toHaveBeenCalledWith('pickupArea', '')
    expect(onContactChange).toHaveBeenCalledWith('location', 'Accra Mall, Spintex Road, Accra, Ghana')
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', 5.6199791)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', -0.1731861)
    expect(onClose).toHaveBeenCalled()
  })

  it('asks for confirmation when the blue pin is dragged and commits on Confirm', () => {
    render(<PickupSelectModal {...baseProps} />)
    const onUserPointChange = mapProps.current.onUserPointChange as (lat: number, lng: number) => void

    fireEvent.change(screen.getByPlaceholderText('Search your hotel or location'), { target: { value: 'x' } })
    expect(screen.queryByText('Use this as your pickup location?')).not.toBeInTheDocument()

    act(() => {
      onUserPointChange(5.62, -0.19)
    })
    expect(screen.getByText('Use this as your pickup location?')).toBeInTheDocument()

    // Cancel reverts the pin without committing.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel dragged location' }))
    expect(screen.queryByText('Use this as your pickup location?')).not.toBeInTheDocument()

    act(() => {
      onUserPointChange(5.62, -0.19)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm dragged location' }))
    expect(screen.getByText('Your location')).toBeInTheDocument()

    const select = screen.getByRole('button', { name: /Select/ })
    expect(select).not.toBeDisabled()
  })

  it('shows the pinned location in the left panel alongside the map pin', () => {
    render(<PickupSelectModal {...baseProps} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Accra Mall' } })
    fireEvent.click(screen.getByText('Accra Mall, Spintex Road, Accra, Ghana'))

    expect(screen.getByText('Your location')).toBeInTheDocument()
    // The address shows in the left-panel row and the bottom selection preview.
    expect(screen.getAllByText('Accra Mall, Spintex Road, Accra, Ghana').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('5.61998, -0.17319').length).toBeGreaterThanOrEqual(2)

    fireEvent.click(screen.getByLabelText('Remove your location'))
    expect(screen.queryByText('Your location')).not.toBeInTheDocument()
  })

  it('lets the traveller commit a manually typed address without coordinates', () => {
    mockAutocomplete.mockReturnValue({
      search: vi.fn(),
      retry: vi.fn(),
      clear: vi.fn(),
      results: [],
      loading: false,
      error: null,
    })
    const onContactChange = vi.fn()
    render(<PickupSelectModal {...baseProps} onContactChange={onContactChange} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Kaneshie Market, Accra' } })
    fireEvent.click(screen.getByText(/Use .* as your pickup location/))

    expect(input).toHaveValue('')

    const select = screen.getByRole('button', { name: /Select/ })
    expect(select).not.toBeDisabled()
    fireEvent.click(select)

    expect(onContactChange).toHaveBeenCalledWith('location', 'Kaneshie Market, Accra')
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', null)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', null)
  })

  it('shows the pin tooltip name as the final location on multi-point tours', () => {
    const onContactChange = vi.fn()
    const onClose = vi.fn()
    render(
      <PickupSelectModal
        {...baseProps}
        onContactChange={onContactChange}
        onClose={onClose}
        points={[
          { id: 'point-0', kind: 'point', name: 'Osu', address: 'Osu, Accra, Ghana', lat: 5.56, lng: -0.18, query: '' },
          { id: 'point-1', kind: 'point', name: 'Labone', address: 'Labone, Accra, Ghana', lat: 5.57, lng: -0.17, query: '' },
        ]}
      />,
    )

    // Clicking the row selects it and zooms the map — no popup yet.
    fireEvent.click(screen.getByText('Osu'))
    expect(screen.queryByText('Do you want this to be your pickup point?')).not.toBeInTheDocument()

    // The popup only appears once the footer "Select" is pressed.
    fireEvent.click(screen.getByRole('button', { name: /Select/ }))
    expect(screen.getByText('Do you want this to be your pickup point?')).toBeInTheDocument()

    // Confirming commits the tooltip name as the traveler's pickup location.
    fireEvent.click(screen.getByRole('button', { name: /Yes, this is it/ }))
    expect(onContactChange).toHaveBeenCalledWith('pickupArea', '')
    expect(onContactChange).toHaveBeenCalledWith('location', 'Osu')
    expect(onClose).toHaveBeenCalled()
  })

  it('lands the pin tooltip name on the form via the footer Select too', () => {
    const onContactChange = vi.fn()
    render(
      <PickupSelectModal
        {...baseProps}
        onContactChange={onContactChange}
        points={[
          { id: 'zone-0', kind: 'zone', name: 'Labone', address: 'Labone, Accra, Ghana', lat: 5.57, lng: -0.17, query: '' },
        ]}
      />,
    )
    fireEvent.click(screen.getByText('Labone'))
    fireEvent.click(screen.getByRole('button', { name: /Select/ }))
    expect(onContactChange).toHaveBeenCalledWith('pickupArea', 'Labone')
  })

  it('hides the search bar and shows the options-only note on multi-pickup tours', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          { id: 'point-0', kind: 'point', name: 'Kotoka Airport', address: 'Kotoka Airport, Accra, Ghana', lat: 5.605, lng: -0.166, query: '' },
          { id: 'point-1', kind: 'point', name: 'Accra Mall', address: 'Accra Mall, Accra, Ghana', lat: 5.62, lng: -0.173, query: '' },
        ]}
      />,
    )
    expect(screen.queryByPlaceholderText('Search your hotel or location')).not.toBeInTheDocument()
    expect(screen.getByText(/These are the available pickup locations — please choose from those options only/i)).toBeInTheDocument()
  })

  it('keeps the search bar available on multi-zone tours', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          zonePoint,
          { ...zonePoint, id: 'zone-1', name: 'Labone', address: 'Labone, Accra, Ghana', lat: 5.57, lng: -0.17 },
        ]}
      />,
    )
    expect(screen.getByPlaceholderText('Search your hotel or location')).toBeInTheDocument()
    expect(screen.queryByText(/These are the available pickup locations/i)).not.toBeInTheDocument()
    expect(screen.getByText('Pickup zones')).toBeInTheDocument()
  })

  it('allows a blue-pin drop outside the pickup zone with a caution', () => {
    render(<PickupSelectModal {...baseProps} points={[zonePoint]} />)
    const onUserPointChange = mapProps.current.onUserPointChange as (lat: number, lng: number) => void

    // Drop far outside the drawn zone square.
    act(() => {
      onUserPointChange(5.9, -0.5)
    })
    expect(screen.getByText(/outside the pickup zone/i)).toBeInTheDocument()
    const confirm = screen.getByRole('button', { name: 'Confirm dragged location' })
    expect(confirm).not.toBeDisabled()

    // Confirming keeps the out-of-zone choice instead of blocking it.
    fireEvent.click(confirm)
    expect(screen.getByText('Your location')).toBeInTheDocument()

    // Drop inside the zone → the normal (non-caution) confirm flow is restored.
    act(() => {
      onUserPointChange(5.56, -0.185)
    })
    expect(screen.queryByText(/outside the pickup zone/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm dragged location' })).not.toBeDisabled()
  })

  it('allows an out-of-zone searched address with a caution and commits it', () => {
    mockAutocomplete.mockReturnValue({
      search: vi.fn(),
      retry: vi.fn(),
      clear: vi.fn(),
      results: [outsideSearchResult],
      loading: false,
      error: null,
    })
    const onContactChange = vi.fn()
    render(<PickupSelectModal {...baseProps} points={[zonePoint]} onContactChange={onContactChange} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Somewhere Far' } })
    fireEvent.click(screen.getByText('Somewhere Far, Ghana'))

    // A caution is shown, but the location is committed (left-panel row + Select).
    expect(screen.getAllByText(/outside the pickup zone/i).length).toBeGreaterThan(0)
    expect(screen.getByText('Outside pickup zone')).toBeInTheDocument()
    expect(screen.getByText('Your location')).toBeInTheDocument()
    const select = screen.getByRole('button', { name: /Select/ })
    expect(select).not.toBeDisabled()
    fireEvent.click(select)

    expect(onContactChange).toHaveBeenCalledWith('location', 'Somewhere Far, Ghana')
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', 5.9)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', -0.5)
  })

  it('uses the pickup area radius when judging a searched location', () => {
    // Accra Mall is ~6.8 km from the zone centre — inside a 15 km area, but
    // outside the 1 km fallback the modal used to apply.
    render(<PickupSelectModal {...baseProps} points={[radiusZonePoint]} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Accra Mall' } })
    fireEvent.click(screen.getByText(searchResult.formatted))

    expect(screen.queryByText(/outside the pickup zone/i)).not.toBeInTheDocument()
    expect(screen.getByText(/within the pickup zone/i)).toBeInTheDocument()
  })

  it('falls back to the 1 km radius when the area has none', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[{ ...radiusZonePoint, radiusKm: null }]}
      />,
    )
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Accra Mall' } })
    fireEvent.click(screen.getByText(searchResult.formatted))

    expect(screen.getAllByText(/outside the pickup zone/i).length).toBeGreaterThan(0)
    expect(screen.queryByText(/within the pickup zone/i)).not.toBeInTheDocument()
  })

  it('uses the pickup area radius when judging a dragged pin', () => {
    render(<PickupSelectModal {...baseProps} points={[radiusZonePoint]} />)
    const onUserPointChange = mapProps.current.onUserPointChange as (lat: number, lng: number) => void

    // ~4.5 km from the centre — inside the 15 km radius.
    act(() => {
      onUserPointChange(5.6, -0.185)
    })
    expect(screen.queryByText(/outside the pickup zone/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm dragged location' })).not.toBeDisabled()

    // ~21 km away — genuinely outside the 15 km radius.
    act(() => {
      onUserPointChange(5.75, -0.185)
    })
    expect(screen.getByText(/outside the pickup zone/i)).toBeInTheDocument()
  })

  it('clears the out-of-zone caution after selecting an in-zone pickup zone', () => {
    mockAutocomplete.mockReturnValue({
      search: vi.fn(),
      retry: vi.fn(),
      clear: vi.fn(),
      results: [outsideSearchResult],
      loading: false,
      error: null,
    })
    render(<PickupSelectModal {...baseProps} points={[zonePoint]} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Somewhere Far' } })
    fireEvent.click(screen.getByText('Somewhere Far, Ghana'))
    expect(screen.getAllByText(/outside the pickup zone/i).length).toBeGreaterThan(0)
    expect(screen.getByText('Outside pickup zone')).toBeInTheDocument()

    // Picking the listed zone replaces the searched address — its caution must
    // disappear so the modal does not show "outside zone" over a valid choice.
    fireEvent.click(screen.getByText('Osu'))
    expect(screen.queryByText(/outside the pickup zone/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Outside pickup zone')).not.toBeInTheDocument()
  })

  it('marks a tapped pickup point with the green check pin instead of the blue pin', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          { id: 'point-0', kind: 'point', name: 'Osu', address: 'Osu, Accra, Ghana', lat: 5.56, lng: -0.18, query: '' },
          { id: 'point-1', kind: 'point', name: 'Labone', address: 'Labone, Accra, Ghana', lat: 5.57, lng: -0.17, query: '' },
        ]}
      />,
    )

    const onPinClick = mapProps.current.onPinClick as (label: string) => void
    expect(onPinClick).toBeTypeOf('function')

    act(() => {
      onPinClick('Osu')
    })

    // The map receives the selected pin (green check-mark style) and no
    // blue user pin — the selection is marked by the highlighted green pin.
    expect(mapProps.current.selectedPinLabel).toBe('Osu')
    expect(mapProps.current.selectedPin).toEqual({ lat: 5.56, lng: -0.18, label: 'Osu' })
    expect(mapProps.current.suppressDraggablePin).toBe(true)
    expect(mapProps.current.userMarker).toBeNull()
    expect(mapProps.current.userChosen).toBe(false)
    // The map is asked to fly to the tapped point (zoom in).
    expect(mapProps.current.focusPoint).toEqual({ lat: 5.56, lng: -0.18 })
  })

  it('passes no selected pin label before any selection', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          { id: 'point-0', kind: 'point', name: 'Osu', address: 'Osu, Accra, Ghana', lat: 5.56, lng: -0.18, query: '' },
        ]}
      />,
    )
    expect(mapProps.current.selectedPinLabel).toBeNull()
    expect(mapProps.current.selectedPin).toBeNull()
    expect(mapProps.current.focusPoint).toBeNull()
  })

  it('zooms the map when a side-list location is clicked', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          { id: 'point-0', kind: 'point', name: 'Osu', address: 'Osu, Accra, Ghana', lat: 5.56, lng: -0.18, query: '' },
          { id: 'point-1', kind: 'point', name: 'Labone', address: 'Labone, Accra, Ghana', lat: 5.57, lng: -0.17, query: '' },
        ]}
      />,
    )

    // Click a left-side list row (e.g. "Labone") — the map must fly to it.
    fireEvent.click(screen.getByText('Labone'))
    expect(mapProps.current.focusPoint).toEqual({ lat: 5.57, lng: -0.17 })
  })

  it('shows the traveller’s confirmed pickup point when the map is reopened', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          { id: 'point-0', kind: 'point', name: 'Osu', address: 'Osu, Accra, Ghana', lat: 5.56, lng: -0.18, query: '' },
          { id: 'point-1', kind: 'point', name: 'Labone', address: 'Labone, Accra, Ghana', lat: 5.57, lng: -0.17, query: '' },
        ]}
        contact={{
          location: 'Osu',
          pickupLater: false,
          pickupLat: 5.56,
          pickupLng: -0.18,
          pickupArea: '',
        }}
      />,
    )

    // The map zooms straight to the confirmed spot and shows its green pin…
    expect(mapProps.current.focusPoint).toEqual({ lat: 5.56, lng: -0.18 })
    expect(mapProps.current.selectedPinLabel).toBe('Osu')
    expect(mapProps.current.selectedPin).toEqual({ lat: 5.56, lng: -0.18, label: 'Osu' })
    // …and the left list highlights it instead of leaving every row unchecked.
    expect(screen.getByRole('button', { name: /Osu/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows Google/Apple Maps deep-links when a multi-pickup point is selected', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          { id: 'point-0', kind: 'point', name: 'Osu', address: 'Osu, Accra, Ghana', lat: 5.56, lng: -0.18, query: '' },
          { id: 'point-1', kind: 'point', name: 'Labone', address: 'Labone, Accra, Ghana', lat: 5.57, lng: -0.17, query: '' },
        ]}
      />,
    )

    // The directions deep-links appear once a location is selected.
    fireEvent.click(screen.getByText('Osu'))
    const googleLink = screen.getByRole('link', { name: /Open in Google Maps/ })
    const appleLink = screen.getByRole('link', { name: /Apple Maps/ })

    expect(googleLink).toHaveAttribute('href', expect.stringContaining('destination=5.56,-0.18'))
    expect(appleLink).toHaveAttribute('href', expect.stringContaining('daddr=5.56,-0.18'))
    // No route is fetched or drawn on the map.
    expect(screen.queryByRole('button', { name: /Get directions/i })).not.toBeInTheDocument()
    expect(mapProps.current.route).toBeUndefined()
  })

  it('shows no directions control on single-point tours', () => {
    render(
      <PickupSelectModal
        {...baseProps}
        points={[
          { id: 'point-0', kind: 'point', name: 'Osu', address: 'Osu, Accra, Ghana', lat: 5.56, lng: -0.18, query: '' },
        ]}
      />,
    )

    // Directions are for multi-pickup (and meeting-point) tours — selecting the
    // single pickup point must NOT reveal the directions deep-links.
    fireEvent.click(screen.getByText('Osu'))
    expect(screen.queryByRole('link', { name: /Open in Google Maps/ })).not.toBeInTheDocument()
    expect(mapProps.current.route).toBeUndefined()
  })

  it('places a pin from a pasted Google Maps link and commits its coordinates', async () => {
    mockReverseGeocode.mockResolvedValueOnce(null)
    const onContactChange = vi.fn()
    render(<PickupSelectModal {...baseProps} onContactChange={onContactChange} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Kaneshie Market' } })
    fireEvent.click(screen.getByText(/Paste a Google Maps link/))

    const textarea = screen.getByLabelText('Google Maps link')
    fireEvent.change(textarea, {
      target: { value: 'https://www.google.com/maps/place/Kaneshie+Market/@5.5735,-0.2456,17z' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Place Pin/ }))

    // The pin lands in the left-panel "Your location" row with its coordinates.
    await screen.findByText('Your location')
    expect(screen.getAllByText('5.57350, -0.24560').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByLabelText('Google Maps link')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Select/ }))
    expect(onContactChange).toHaveBeenCalledWith('location', 'Kaneshie Market')
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', 5.5735)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', -0.2456)
  })

  it('uses the reverse-geocoded address as the label for a pasted link', async () => {
    mockReverseGeocode.mockResolvedValueOnce({
      formatted: 'Kaneshie Market Road, Accra, Ghana',
      latitude: 5.5735,
      longitude: -0.2456,
      city: 'Accra',
      country: 'Ghana',
      region: 'Greater Accra Region',
    })
    const onContactChange = vi.fn()
    render(<PickupSelectModal {...baseProps} onContactChange={onContactChange} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Kaneshie Market' } })
    fireEvent.click(screen.getByText(/Paste a Google Maps link/))
    fireEvent.change(screen.getByLabelText('Google Maps link'), { target: { value: '5.5735, -0.2456' } })
    fireEvent.click(screen.getByRole('button', { name: /Place Pin/ }))

    await screen.findByText('Your location')
    fireEvent.click(screen.getByRole('button', { name: /Select/ }))
    expect(onContactChange).toHaveBeenCalledWith('location', 'Kaneshie Market Road, Accra, Ghana')
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', 5.5735)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', -0.2456)
  })

  it('offers a Google Maps search when autocomplete finds nothing and commits the place', async () => {
    mockAutocomplete.mockReturnValue({
      search: vi.fn(),
      retry: vi.fn(),
      clear: vi.fn(),
      results: [],
      loading: false,
      error: null,
    })
    mockSearchGhana.mockResolvedValueOnce({
      status: 'ok',
      results: [
        {
          title: 'Kaneshie Market',
          address: 'Kaneshie, Accra, Ghana',
          lat: 5.5735,
          lng: -0.2456,
          placeId: 'ChIJkaneshie',
        },
      ],
    })
    const onContactChange = vi.fn()
    render(
      <PickupSelectModal
        {...baseProps}
        points={[{ ...zonePoint }]}
        onContactChange={onContactChange}
      />,
    )
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Kaneshie Market' } })
    fireEvent.click(screen.getByText(/Search Google Maps/))

    // The zone's coordinates bias the Google search (tour-area origin).
    expect(mockSearchGhana).toHaveBeenCalledWith('Kaneshie Market', { lat: 5.56, lng: -0.185 })

    fireEvent.click(await screen.findByText('Kaneshie Market'))
    await screen.findByText('Your location')

    fireEvent.click(screen.getByRole('button', { name: /Select/ }))
    expect(onContactChange).toHaveBeenCalledWith('location', 'Kaneshie Market')
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', 5.5735)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', -0.2456)
  })

  it('falls back to other location results when Google Maps is out of quota', async () => {
    mockAutocomplete.mockReturnValue({
      search: vi.fn(),
      retry: vi.fn(),
      clear: vi.fn(),
      results: [],
      loading: false,
      error: null,
    })
    mockSearchGhana.mockResolvedValueOnce({ status: 'quota', results: [] })
    mockSearchFallback.mockResolvedValueOnce({
      status: 'ok',
      results: [
        {
          title: 'Kaneshie Market',
          address: 'Accra, Ghana',
          lat: 5.5735,
          lng: -0.2456,
          placeId: null,
        },
      ],
    })
    render(<PickupSelectModal {...baseProps} />)

    const input = screen.getByPlaceholderText(/Search your hotel or location/i)
    fireEvent.change(input, { target: { value: 'Kaneshie Market' } })
    fireEvent.click(await screen.findByText(/Search Google Maps/))

    expect(await screen.findByText('Other location results · Ghana')).toBeInTheDocument()
    expect(screen.getByText('Kaneshie Market')).toBeInTheDocument()
  })

  it('does not offer the Google Maps search when a suggestion matches what was typed', () => {
    render(<PickupSelectModal {...baseProps} />)
    fireEvent.change(screen.getByPlaceholderText('Search your hotel or location'), { target: { value: 'Accra Mall' } })

    expect(screen.getByText('Accra Mall, Spintex Road, Accra, Ghana')).toBeInTheDocument()
    expect(screen.queryByText(/Search Google Maps/)).not.toBeInTheDocument()
  })

  it('offers the Google Maps search when suggestions do not match what was typed', async () => {
    mockSearchGhana.mockResolvedValueOnce({
      status: 'ok',
      results: [
        {
          title: 'Kaneshie Market Complex',
          address: 'Mantse Akramah St, Accra',
          lat: 5.5667389,
          lng: -0.236487,
          placeId: 'ChIJ1',
        },
      ],
    })
    const onContactChange = vi.fn()
    render(<PickupSelectModal {...baseProps} onContactChange={onContactChange} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Kaneshie Market' } })

    // The irrelevant suggestion is still shown — with the Google row under it.
    expect(screen.getByText('Accra Mall, Spintex Road, Accra, Ghana')).toBeInTheDocument()
    fireEvent.click(screen.getByText(/Search Google Maps/))

    fireEvent.click(await screen.findByText('Kaneshie Market Complex'))
    await screen.findByText('Your location')

    fireEvent.click(screen.getByRole('button', { name: /Select/ }))
    expect(onContactChange).toHaveBeenCalledWith('location', 'Kaneshie Market Complex')
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', 5.5667389)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', -0.236487)
  })

  it('filters out foreign suggestions so Google Maps can resolve a brand (Four Points case)', async () => {
    mockAutocomplete.mockReturnValue({
      search: vi.fn(),
      retry: vi.fn(),
      clear: vi.fn(),
      results: [
        {
          ...searchResult,
          formatted:
            'Four Points by Sheraton Lagos, 9/10 Prince Alabe Abiodun Oniru Road, Lagos, Nigeria',
          latitude: 6.4281,
          longitude: 3.4219,
          city: 'Lagos',
          region: 'Lagos',
          country: 'Nigeria',
          countryCode: 'ng',
        },
      ],
      loading: false,
      error: null,
    })
    mockSearchGhana.mockResolvedValueOnce({
      status: 'ok',
      results: [
        {
          title: 'Four Points by Sheraton Accra Airport Hotel',
          address: 'Plot 75A, First Senchi St, Accra',
          lat: 5.6131635,
          lng: -0.1766859,
          placeId: 'ChIJ2',
        },
      ],
    })
    const onContactChange = vi.fn()
    render(<PickupSelectModal {...baseProps} onContactChange={onContactChange} />)
    const input = screen.getByPlaceholderText('Search your hotel or location')

    fireEvent.change(input, { target: { value: 'Four Points by Sheraton' } })

    // The foreign-only suggestion is filtered out entirely…
    expect(screen.queryByText(/Four Points by Sheraton Lagos/)).not.toBeInTheDocument()
    // …so the Google Maps fallback is offered and resolves the Accra hotel.
    fireEvent.click(screen.getByText(/Search Google Maps/))
    fireEvent.click(await screen.findByText('Four Points by Sheraton Accra Airport Hotel'))
    await screen.findByText('Your location')

    fireEvent.click(screen.getByRole('button', { name: /Select/ }))
    expect(onContactChange).toHaveBeenCalledWith(
      'location',
      'Four Points by Sheraton Accra Airport Hotel',
    )
    expect(onContactChange).toHaveBeenCalledWith('pickupLat', 5.6131635)
    expect(onContactChange).toHaveBeenCalledWith('pickupLng', -0.1766859)
  })
})
