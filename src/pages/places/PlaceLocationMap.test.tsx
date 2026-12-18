import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { TourCardData } from '../../hooks/useExpeditionTours'

const mocks = vi.hoisted(() => {
  const markers: MockMarker[] = []
  const handlers: Record<string, (() => void) | undefined> = {}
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

  class MockNavigationControl {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown>) {
      this.options = options
    }
  }

  const map = {
    on: vi.fn((event: string, handler: () => void) => {
      handlers[event] = handler
    }),
    off: vi.fn(),
    project: vi.fn(() => ({ x: 170, y: 170 })),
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
    containerBox,
    map,
    MockMarker,
    MockNavigationControl,
    createMapImplementation,
    createMapLibreMap: vi.fn(createMapImplementation),
  }
})

vi.mock('maplibre-gl', () => ({
  Marker: mocks.MockMarker,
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
  nearbyPlacesForMap,
  placeLocationPopup,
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

function nearbyPlace(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Aburi Botanical Gardens',
    slug: 'aburi-botanical-gardens',
    type: 'Nature',
    category: null,
    city: 'Aburi',
    region: 'Eastern',
    lat: 5.45,
    lng: -0.2,
    image: '',
    ...overrides,
  }
}

function nearbyRestaurant(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Abi Chop Bar',
    slug: 'abi-chop-bar-konongo',
    type: 'Ghanaian · Local',
    category: null,
    city: 'Konongo',
    region: 'Ashanti',
    lat: 5.37,
    lng: -1.39,
    image: '',
    ...overrides,
  }
}

function legendLabels(): string[] {
  return [...document.querySelectorAll('.pl-map__legend-item')]
    .map((item) => item.textContent?.replace(/\s+/g, ' ').trim() ?? '')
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
        <Route path="/places/:slug" element={<div data-testid="place-page" />} />
        <Route path="/restaurants/:slug" element={<div data-testid="restaurant-page" />} />
      </Routes>
    </MemoryRouter>,
  )
}

function pinFill(pin: Element | null): string | null {
  return pin?.querySelector('.pl-map-pin__stem svg path')?.getAttribute('fill') ?? null
}

function popupShell(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.pl-map-popup-shell')
}

function setTouchOnly() {
  const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia')
  const originalMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query === '(hover: none)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  })
  Object.defineProperty(navigator, 'maxTouchPoints', {
    configurable: true,
    value: 1,
  })
  return () => {
    if (originalMatchMedia) Object.defineProperty(window, 'matchMedia', originalMatchMedia)
    else Reflect.deleteProperty(window, 'matchMedia')
    if (originalMaxTouchPoints) {
      Object.defineProperty(navigator, 'maxTouchPoints', originalMaxTouchPoints)
    } else {
      Reflect.deleteProperty(navigator, 'maxTouchPoints')
    }
  }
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

  it('normalizes nearby places for map pins and drops unusable rows', () => {
    const places = nearbyPlacesForMap([
      nearbyPlace(),
      nearbyPlace(),
      nearbyPlace({ slug: 'no-coords', lat: null, lng: null }),
      nearbyPlace({ slug: '' }),
      nearbyPlace({
        slug: 'cape-coast-castle',
        name: 'Cape Coast Castle',
        type: null,
        category: 'Heritage',
        city: null,
        region: 'Central',
        lat: 5.1,
        lng: -1.24,
      }),
    ])

    expect(places.map((item) => item.slug)).toEqual([
      'aburi-botanical-gardens',
      'cape-coast-castle',
    ])
    expect(places[0].metaLabel).toBe('Nature · Aburi')
    expect(places[1].metaLabel).toBe('Heritage · Central')
  })
})

describe('placeLocationPopup layout', () => {
  const base = {
    popupWidth: 232,
    popupHeight: 78,
    mapWidth: 340,
    mapHeight: 340,
  }

  it('centres the preview above a pin when there is room', () => {
    const layout = placeLocationPopup({ ...base, pointX: 170, pointY: 170 })
    expect(layout).toEqual({ left: 54, top: 56, placement: 'top', arrowX: 116 })
  })

  it('clamps the preview inside the tile and keeps the arrow pointing at edge pins', () => {
    const leftEdge = placeLocationPopup({ ...base, pointX: 20, pointY: 170 })
    expect(leftEdge.left).toBe(8)
    expect(leftEdge.arrowX).toBe(18)

    const rightEdge = placeLocationPopup({ ...base, pointX: 330, pointY: 170 })
    expect(rightEdge.left).toBe(100)
    expect(rightEdge.arrowX).toBe(214)
    expect(rightEdge.left + base.popupWidth).toBeLessThanOrEqual(base.mapWidth - 8)
  })

  it('drops the preview below the pin when there is no room above', () => {
    const layout = placeLocationPopup({ ...base, pointX: 170, pointY: 50 })
    expect(layout.placement).toBe('bottom')
    expect(layout.top).toBe(58)
  })

  it('falls back to a clamped overlay for tall popovers that fit neither above nor below', () => {
    const layout = placeLocationPopup({
      popupWidth: 232,
      popupHeight: 190,
      mapWidth: 290,
      mapHeight: 290,
      pointX: 145,
      pointY: 145,
    })
    expect(layout.placement).toBe('overlay')
    expect(layout.top).toBe(8)
    expect(layout.left).toBe(29)
  })

  it('anchors relative to the visual pin shift used near the main marker', () => {
    const layout = placeLocationPopup({
      ...base,
      pointX: 69,
      pointY: 170,
      pinShiftX: 22,
    })
    expect(layout.left).toBe(8)
    expect(layout.arrowX).toBe(83)
  })
})

describe('PlaceLocationMap component', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.useRealTimers()
    mocks.markers.length = 0
    mocks.containerBox.element = null
    mocks.map.project.mockReturnValue({ x: 170, y: 170 })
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
    const region = screen.getByRole('region', { name: 'Map showing Kakum National Park' })
    expect(region).toBeInTheDocument()
    expect(region).toHaveAttribute('data-entity', 'place')
  })

  it('renders only pins at rest, with names and prices kept accessible', async () => {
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
    const container = mocks.containerBox.element
    const entityPin = container?.querySelector('.pl-map-pin--place') ?? null
    expect(entityPin).toHaveAttribute('aria-label', 'Kakum National Park')
    expect(pinFill(entityPin)).toBe('#047857')

    const railPin = screen.getByRole('link', {
      name: 'Kakum Canopy Walk Adventure, From $110',
    })
    const nearbyPin = screen.getByRole('link', {
      name: 'Cape Coast Day Trip, From $85',
    })
    expect(pinFill(railPin)).toBe('#2563eb')
    expect(pinFill(nearbyPin)).toBe('#2563eb')

    // No text card on the map at rest — just pins.
    expect(container?.querySelector('.pl-map-pin__card')).toBeNull()
    expect(container?.textContent).not.toContain('Kakum Canopy Walk Adventure')
    expect(container?.textContent).not.toContain('From $110')
    expect(container?.textContent).not.toContain('Cape Coast Day Trip')
    expect(railPin).toHaveAttribute('aria-expanded', 'false')

    expect(legendLabels()).toEqual(['Nearby places (1)', 'Nearby tours (2)'])
    expect(screen.getByText('Nearby tours (2)')).toBeInTheDocument()
    expect(mocks.map.fitBounds).toHaveBeenCalled()
  })

  it('uses restaurant marker and legend colours when anchored on a restaurant', async () => {
    renderMap({ entityKind: 'restaurant', railTours: [] })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(1))

    const container = mocks.containerBox.element
    const entityPin = container?.querySelector('.pl-map-pin--restaurant') ?? null
    expect(entityPin).toHaveAttribute('aria-label', 'Kakum National Park')
    expect(pinFill(entityPin)).toBe('#c2410c')
    expect(legendLabels()).toEqual(['Nearby restaurants (1)'])
    expect(screen.getByRole('region', { name: 'Map showing Kakum National Park' }))
      .toHaveAttribute('data-entity', 'restaurant')
  })

  it('shows nearby place pins with place colour, previews them on hover and opens the place page', async () => {
    const garden = nearbyPlace({
      image: 'https://res.cloudinary.com/demo/image/upload/v1/places/aburi.jpg',
    })
    renderMap({
      entityKind: 'restaurant',
      railTours: [tour()],
      nearbyPlaces: [garden],
    })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(3))

    const placePin = screen.getByRole('link', {
      name: 'Aburi Botanical Gardens, Nature · Aburi',
    })
    expect(placePin).toHaveAttribute('href', '/places/aburi-botanical-gardens')
    expect(placePin).toHaveClass('pl-map-pin--nearby-place')
    expect(placePin).toHaveAttribute('aria-expanded', 'false')
    expect(pinFill(placePin)).toBe('#047857')
    expect(document.querySelector('.pl-map-pin__card')).toBeNull()

    expect(legendLabels()).toEqual([
      'Nearby restaurants (1)',
      'Nearby places (1)',
      'Nearby tours (1)',
    ])

    fireEvent.mouseEnter(placePin)
    const shell = popupShell()
    const item = shell?.querySelector('.pl-map-popup__item--place')
    expect(shell).not.toBeNull()
    expect(placePin).toHaveAttribute('aria-expanded', 'true')
    expect(item?.textContent).toContain('Aburi Botanical Gardens')
    expect(item?.textContent).toContain('Nature · Aburi')
    expect(item?.querySelector('img')?.getAttribute('src')).toContain('w_112')
    expect(item?.querySelector('img')?.getAttribute('src')).toContain('aburi.jpg')

    fireEvent.click(placePin)
    expect(screen.getByTestId('place-page')).toBeInTheDocument()
  })

  it('shows nearby restaurant pins and orders place-map legend places, tours, restaurants', async () => {
    const restaurant = nearbyRestaurant()
    renderMap({
      entityKind: 'place',
      railTours: [tour()],
      nearbyPlaces: [nearbyPlace()],
      nearbyRestaurants: [restaurant, nearbyRestaurant({ slug: 'no-coords', lat: null, lng: null })],
    })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(4))

    const restaurantPin = screen.getByRole('link', {
      name: 'Abi Chop Bar, Ghanaian · Local · Konongo',
    })
    expect(restaurantPin).toHaveAttribute('href', '/restaurants/abi-chop-bar-konongo')
    expect(restaurantPin).toHaveClass('pl-map-pin--nearby-restaurant')
    expect(pinFill(restaurantPin)).toBe('#c2410c')
    expect(legendLabels()).toEqual([
      'Nearby places (2)',
      'Nearby tours (1)',
      'Nearby restaurants (1)',
    ])

    fireEvent.mouseEnter(restaurantPin)
    const item = popupShell()?.querySelector('.pl-map-popup__item--restaurant')
    expect(item?.textContent).toContain('Abi Chop Bar')
    expect(item?.textContent).toContain('Ghanaian · Local · Konongo')

    fireEvent.click(restaurantPin)
    expect(screen.getByTestId('restaurant-page')).toBeInTheDocument()
  })

  it('skips places without coordinates and shifts place pins left when they share the restaurant spot', async () => {
    renderMap({
      entityKind: 'restaurant',
      railTours: [],
      nearbyPlaces: [
        nearbyPlace({ slug: 'no-coords', lat: null, lng: null }),
        nearbyPlace({
          slug: 'same-spot',
          name: 'Same Spot Place',
          lat: 5.35,
          lng: -1.38,
        }),
      ],
    })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const link = screen.getByRole('link', { name: /Same Spot Place/ })
    expect(link).toHaveClass('pl-map-pin--shift-left')
    expect(link).toHaveClass('pl-map-pin--same-spot-left')
    expect(screen.queryByRole('link', { name: /no-coords/i })).toBeNull()
  })

  it('clusters tours at the same coordinates and shows tour thumbnails, names and prices in a popover on hover', async () => {
    const second = tour({
      id: 't2',
      title: 'Elmina Castle Tour',
      slug: 'elmina-castle',
      price: '$95',
      priceValue: 95,
      image: 'https://example.com/elmina.jpg',
      latitude: 5.35005,
      longitude: -1.38005,
    })
    renderMap({ railTours: [tour(), second] })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const cluster = screen.getByRole('button', { name: '2 tours, From $95' })
    expect(cluster).toHaveAttribute('aria-expanded', 'false')
    expect(pinFill(cluster)).toBe('#2563eb')
    expect(cluster.querySelector('.pl-map-pin__card')).toBeNull()
    expect(cluster.querySelector('.pl-map-pin__count')).toHaveTextContent('2')
    expect(cluster.textContent).not.toContain('From $95')

    fireEvent.mouseEnter(cluster)

    const shell = popupShell()
    const popup = shell?.querySelector('.pl-map-popup')
    expect(shell).not.toBeNull()
    expect(shell).toHaveAttribute('data-placement', 'top')
    expect(shell?.style.left).toBe('80px')
    expect(shell?.style.top).toBe('54px')
    expect(shell?.style.getPropertyValue('--pl-popup-arrow-x')).toBe('120px')
    expect(cluster).toHaveAttribute('aria-expanded', 'true')
    expect(popup?.textContent).toContain('2 tours here')
    expect(popup?.textContent).toContain('Kakum Canopy Walk Adventure')
    expect(popup?.textContent).toContain('From $110')
    expect(popup?.textContent).toContain('Elmina Castle Tour')
    expect(popup?.textContent).toContain('From $95')
    expect(popup?.querySelector('img')?.getAttribute('src')).toBe('https://example.com/elmina.jpg')
    expect(popup?.querySelector('.pl-map-popup__thumb--empty')).not.toBeNull()
  })

  it('previews an optimized thumbnail, rating and price on hover/focus of a tour pin', async () => {
    const richTour = tour({
      image: 'https://res.cloudinary.com/demo/image/upload/v1/tours/kakum.jpg',
      rating: '4.9',
      price: '$110',
      priceValue: 110,
    })
    renderMap({ railTours: [richTour] })

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const tourLink = screen.getByRole('link', {
      name: 'Kakum Canopy Walk Adventure, From $110',
    })
    fireEvent.mouseEnter(tourLink)

    const popup = popupShell()?.querySelector('.pl-map-popup')
    expect(tourLink).toHaveAttribute('aria-expanded', 'true')
    expect(popupShell()).toHaveAttribute('data-placement', 'top')
    const image = popup?.querySelector('img')
    expect(image?.getAttribute('src')).toContain('c_fill,g_auto,w_112,h_112')
    expect(image?.getAttribute('src')).toContain('kakum.jpg')
    expect(image).toHaveAttribute('loading', 'eager')
    expect(image).toHaveAttribute('decoding', 'async')
    expect(popup?.textContent).toContain('Kakum Canopy Walk Adventure')
    expect(popup?.textContent).toContain('From $110')
    expect(popup?.textContent).toContain('★ 4.9')

    if (image) fireEvent.error(image)
    expect(popup?.querySelector('img')).toBeNull()
    expect(popup?.querySelector('.pl-map-popup__thumb--empty')).not.toBeNull()
  })

  it('keeps the popup open while moving into it and closes after leaving the pin or popup', async () => {
    renderMap()

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const tourLink = screen.getByRole('link', {
      name: /Kakum Canopy Walk Adventure/,
    })
    fireEvent.mouseEnter(tourLink)
    const popup = popupShell()
    expect(popup).not.toBeNull()

    vi.useFakeTimers()
    try {
      fireEvent.mouseLeave(tourLink)
      act(() => vi.advanceTimersByTime(100))
      expect(popupShell()).not.toBeNull()

      if (popup) fireEvent.mouseEnter(popup)
      act(() => vi.advanceTimersByTime(300))
      expect(popupShell()).not.toBeNull()

      if (popup) fireEvent.mouseLeave(popup)
      act(() => vi.advanceTimersByTime(200))
      expect(popupShell()).toBeNull()
      expect(tourLink).toHaveAttribute('aria-expanded', 'false')
    } finally {
      vi.useRealTimers()
    }
  })

  it('closes the popup on Escape or a pointer press outside it', async () => {
    renderMap()

    await act(async () => {
      mocks.handlers.load?.()
    })
    await waitFor(() => expect(mocks.markers.length).toBe(2))

    const tourLink = screen.getByRole('link', {
      name: /Kakum Canopy Walk Adventure/,
    })
    fireEvent.focus(tourLink)
    expect(popupShell()).not.toBeNull()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(popupShell()).toBeNull()
    expect(tourLink).toHaveAttribute('aria-expanded', 'false')

    fireEvent.focus(tourLink)
    const popup = popupShell()
    expect(popup).not.toBeNull()
    if (popup) fireEvent.pointerDown(popup)
    expect(popupShell()).not.toBeNull()

    fireEvent.pointerDown(document.body)
    expect(popupShell()).toBeNull()
  })

  it('requires a second tap on touch devices: first tap previews, second tap opens the tour', async () => {
    const restoreTouch = setTouchOnly()
    try {
      renderMap()

      await act(async () => {
        mocks.handlers.load?.()
      })
      await waitFor(() => expect(mocks.markers.length).toBe(2))

      const tourLink = screen.getByRole('link', {
        name: /Kakum Canopy Walk Adventure/,
      })
      fireEvent.click(tourLink)
      expect(popupShell()).not.toBeNull()
      expect(tourLink.dataset.previewing).toBe('true')
      expect(screen.queryByTestId('tour-page')).toBeNull()

      fireEvent.click(tourLink)
      expect(screen.getByTestId('tour-page')).toBeInTheDocument()
    } finally {
      restoreTouch()
    }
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
