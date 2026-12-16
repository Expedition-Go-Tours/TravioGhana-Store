import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { TourCardData } from '../../hooks/useExpeditionTours'

const mocks = vi.hoisted(() => {
  const markers: MockMarker[] = []
  const handlers: Record<string, (() => void) | undefined> = {}
  const popupState: { lastContent: HTMLElement | null } = { lastContent: null }
  const containerBox: { element: HTMLElement | null } = { element: null }

  class MockMarker {
    options: Record<string, unknown>
    element: HTMLElement
    lngLat: [number, number] | null = null

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
      this.element = (options.element as HTMLElement) ?? document.createElement('div')
      markers.push(this)
    }

    setLngLat(lngLat: [number, number]) {
      this.lngLat = lngLat
      return this
    }

    addTo() {
      containerBox.element?.appendChild(this.element)
      return this
    }

    remove() {
      this.element.remove()
      return this
    }
  }

  class MockPopup {
    content: HTMLElement | null = null

    setLngLat() {
      return this
    }

    setDOMContent(content: HTMLElement) {
      this.content = content
      popupState.lastContent = content
      return this
    }

    addTo() {
      return this
    }

    remove() {
      return this
    }
  }

  class MockNavigationControl {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
    }
  }

  const map = {
    on: vi.fn((event: string, handler: () => void) => {
      handlers[event] = handler
    }),
    resize: vi.fn(),
    jumpTo: vi.fn(),
    fitBounds: vi.fn(),
    addControl: vi.fn(),
    remove: vi.fn(),
  }

  const createMapImplementation = (
    container: HTMLElement,
    options?: Record<string, unknown>,
  ) => {
    containerBox.element = container
    void options
    return map
  }

  return {
    markers,
    handlers,
    popupState,
    containerBox,
    map,
    MockMarker,
    MockPopup,
    MockNavigationControl,
    createMapImplementation,
    createMapLibreMap: vi.fn(createMapImplementation),
  }
})

vi.mock('maplibre-gl', () => ({
  Marker: mocks.MockMarker,
  Popup: mocks.MockPopup,
  NavigationControl: mocks.MockNavigationControl,
}))

vi.mock('../../lib/mapUtils', () => ({
  createMapLibreMap: mocks.createMapLibreMap,
  TILE_STYLE: {},
  warmMapResources: vi.fn(),
}))

import PlaceLocationMap, {
  combinePlaceMapTours,
  groupToursByLocation,
  priceLabelFor,
} from './PlaceLocationMap'

function tour(overrides: Partial<TourCardData> = {}): TourCardData {
  return {
    id: 't1',
    title: 'Kakum Canopy Walk Adventure',
    slug: 'kakum-canopy',
    category: 'Adventure',
    duration: '7 hours',
    features: '',
    price: '$110',
    priceValue: 110,
    rating: '4.9',
    reviews: 88,
    location: 'Cape Coast, Ghana',
    image: '',
    photos: [],
    source: 'expedition-go',
    latitude: 5.35,
    longitude: -1.38,
    ...overrides,
  }
}

function renderMap(
  props: Partial<React.ComponentProps<typeof PlaceLocationMap>> = {},
) {
  return render(
    <MemoryRouter initialEntries={['/places/kakum']}>
      <Routes>
        <Route
          path="/places/kakum"
          element={
            <PlaceLocationMap
              placeName="Kakum National Park"
              latitude={5.35}
              longitude={-1.38}
              railTours={[tour()]}
              nearbyTours={[]}
              {...props}
            />
          }
        />
        <Route path="/tour/:id/:slug" element={<div data-testid="tour-page" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PlaceLocationMap data helpers', () => {
  it('keeps rail tours first, fills missing coordinates from nearby duplicates, then appends nearby extras', () => {
    const combined = combinePlaceMapTours(
      [tour({ id: 't1', latitude: null, longitude: null })],
      [
        tour({ id: 't1', latitude: 5.35, longitude: -1.38 }),
        tour({ id: 't2', title: 'Second Tour', slug: 'second', latitude: 5.36, longitude: -1.39 }),
      ],
    )

    expect(combined.map((item) => item.id)).toEqual(['t1', 't2'])
    expect(combined[0]).toMatchObject({ latitude: 5.35, longitude: -1.38, pinTone: 'included' })
    expect(combined[1]).toMatchObject({ pinTone: 'nearby' })
  })

  it('groups tours sharing almost the same coordinates and uses their lowest price', () => {
    const groups = groupToursByLocation([
      { ...tour({ id: 'a', price: '$110', priceValue: 110 }), pinTone: 'included' },
      { ...tour({ id: 'b', price: '$85', priceValue: 85, latitude: 5.3501, longitude: -1.3801 }), pinTone: 'nearby' },
      { ...tour({ id: 'c', latitude: 5.40, longitude: -1.30 }), pinTone: 'included' },
    ])

    expect(groups).toHaveLength(2)
    expect(groups[0].tours).toHaveLength(2)
    expect(groups[0].priceLabel).toBe('From $85')
    expect(groups[0].tone).toBe('included')
  })

  it('drops tours without real coordinates and formats prices safely', () => {
    const groups = groupToursByLocation(
      combinePlaceMapTours(
        [tour({ id: 'none', latitude: null, longitude: null })],
        [],
      ),
    )
    expect(groups).toHaveLength(0)
    expect(priceLabelFor(tour({ priceValue: null, price: '$90' }))).toBe('From $90')
    expect(priceLabelFor(tour({ priceValue: null, price: '' }))).toBe('View tour')
  })
})

describe('PlaceLocationMap component', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
    mocks.markers.length = 0
    mocks.popupState.lastContent = null
    mocks.containerBox.element = null
    for (const key of Object.keys(mocks.handlers)) delete mocks.handlers[key]
    mocks.createMapLibreMap.mockImplementation(mocks.createMapImplementation)
  })

  it('creates an interactive cooperative-gesture map with zoom controls', async () => {
    renderMap()

    expect(mocks.createMapLibreMap).toHaveBeenCalledTimes(1)
    const options = mocks.createMapLibreMap.mock.calls[0][1] ?? {}
    expect(options.cooperativeGestures).toBe(true)
    expect(options.interactive).not.toBe(false)
    expect(mocks.map.addControl).toHaveBeenCalledTimes(1)
    const [control, position] = mocks.map.addControl.mock.calls[0]
    expect(control).toBeInstanceOf(mocks.MockNavigationControl)
    expect((control as InstanceType<typeof mocks.MockNavigationControl>).options).toEqual({
      showCompass: false,
    })
    expect(position).toBe('top-right')

    await act(async () => {
      mocks.handlers.load?.()
    })
    expect(screen.getByRole('region', { name: 'Map showing Kakum National Park' })).toBeInTheDocument()
  })

  it('shows the place and tour names with prices on markers', async () => {
    const nearby = [
      tour({
        id: 't2',
        title: 'Cape Coast Day Trip',
        slug: 'cape-coast-day',
        price: '$85',
        priceValue: 85,
        latitude: 5.36,
        longitude: -1.39,
      }),
    ]
    renderMap({ nearbyTours: nearby })

    await act(async () => {
      mocks.handlers.load?.()
    })

    await waitFor(() => {
      expect(mocks.markers.length).toBe(3)
    })
    expect(mocks.containerBox.element?.querySelector('.pl-map-pin--place')).toHaveAttribute('aria-label', 'Kakum National Park')
    expect(mocks.containerBox.element?.textContent).toContain('Kakum Canopy Walk Adventure')
    expect(mocks.containerBox.element?.textContent).toContain('From $110')
    expect(mocks.containerBox.element?.textContent).toContain('Cape Coast Day Trip')
    expect(mocks.containerBox.element?.textContent).toContain('From $85')
    expect(screen.getByText('2 tours')).toBeInTheDocument()
    expect(mocks.map.fitBounds).toHaveBeenCalled()
  })

  it('clusters tours at the same coordinates and lists their names and prices in a popover', async () => {
    const second = tour({
      id: 't2',
      title: 'Elmina Castle Tour',
      slug: 'elmina-castle',
      price: '$95',
      priceValue: 95,
      latitude: 5.35005,
      longitude: -1.38005,
    })
    renderMap({ railTours: [tour(), second] })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const cluster = screen.getByRole('button', { name: /2 tours/ })
    expect(cluster.textContent).toContain('From $95')
    fireEvent.click(cluster)

    const popup = mocks.popupState.lastContent
    expect(popup?.textContent).toContain('2 tours here')
    expect(popup?.textContent).toContain('Kakum Canopy Walk Adventure')
    expect(popup?.textContent).toContain('From $110')
    expect(popup?.textContent).toContain('Elmina Castle Tour')
    expect(popup?.textContent).toContain('From $95')
  })

  it('previews thumbnail, rating and price on hover/focus of a tour pin', async () => {
    const richTour = tour({
      image: 'https://example.com/kakum.jpg',
      rating: '4.9',
      price: '$110',
      priceValue: 110,
    })
    renderMap({ railTours: [richTour] })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const tourLink = screen.getByRole('link', { name: /Kakum Canopy Walk Adventure/ })
    fireEvent.mouseEnter(tourLink)

    const popup = mocks.popupState.lastContent
    expect(popup?.querySelector('img')?.getAttribute('src')).toBe('https://example.com/kakum.jpg')
    expect(popup?.textContent).toContain('Kakum Canopy Walk Adventure')
    expect(popup?.textContent).toContain('From $110')
    expect(popup?.textContent).toContain('★ 4.9')
  })

  it('navigates to a tour when its map pin is clicked', async () => {
    renderMap()

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const tourLink = screen.getByRole('link', { name: /Kakum Canopy Walk Adventure/ })
    expect(tourLink).toHaveAttribute('href', '/tour/t1/kakum-canopy')
    fireEvent.click(tourLink)
    expect(screen.getByTestId('tour-page')).toBeInTheDocument()
  })

  it('falls back to the static keyless map when MapLibre cannot start', () => {
    mocks.createMapLibreMap.mockReturnValue(null as never)
    const { container } = renderMap()

    expect(container.querySelector('.pl-map__fallback')).not.toBeNull()
    expect(container.querySelector('.pl-map__fallback')?.getAttribute('src')).toContain(
      'openstreetmap.org/export/embed.html',
    )
  })
})
