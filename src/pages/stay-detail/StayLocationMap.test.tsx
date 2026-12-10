import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

const mocks = vi.hoisted(() => {
  class MockNavigationControl {
    options: unknown

    constructor(options: unknown) {
      this.options = options
    }
  }

  class MockMarker {
    setLngLat() {
      return this
    }

    addTo() {
      return this
    }

    remove() {
      return this
    }
  }

  const map = {
    on: vi.fn((event: string, handler: () => void) => {
      if (event === 'load') handler()
    }),
    resize: vi.fn(),
    jumpTo: vi.fn((options: unknown) => {
      void options
    }),
    addControl: vi.fn((control: unknown, position?: string) => {
      void control
      void position
    }),
    remove: vi.fn(),
  }

  return {
    map,
    createMapLibreMap: vi.fn(
      (container: HTMLElement, options?: Record<string, unknown>) => {
        void container
        void options
        return map
      },
    ),
    MockMarker,
    MockNavigationControl,
  }
})

vi.mock('maplibre-gl', () => ({
  Marker: mocks.MockMarker,
  NavigationControl: mocks.MockNavigationControl,
}))

vi.mock('../../lib/mapUtils', () => ({
  createMapLibreMap: mocks.createMapLibreMap,
  maplibrePinEl: () => document.createElement('div'),
  TILE_STYLE: {},
  warmMapResources: vi.fn(),
}))

import StayLocationMap from './StayLocationMap'

const GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Okumani+Apartments&query_place_id=ChIJmSVbwLqb3w8RyfuN7FQ2_Mc'

describe('StayLocationMap', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
    mocks.createMapLibreMap.mockReturnValue(mocks.map)
  })

  it('creates an interactive map with cooperative gestures and zoom controls', () => {
    render(
      <StayLocationMap
        lat={5.6037}
        lng={-0.187}
        label="The Excellent Suite Apartment"
        googleMapsUrl={GOOGLE_MAPS_URL}
      />,
    )

    expect(mocks.createMapLibreMap).toHaveBeenCalledTimes(1)
    const options = mocks.createMapLibreMap.mock.calls[0][1] ?? {}
    expect(options.interactive).not.toBe(false)
    expect(options.cooperativeGestures).toBe(true)

    expect(mocks.map.addControl).toHaveBeenCalledTimes(1)
    const [control, position] = mocks.map.addControl.mock.calls[0]
    expect(control).toBeInstanceOf(mocks.MockNavigationControl)
    expect((control as InstanceType<typeof mocks.MockNavigationControl>).options).toEqual({
      showCompass: false,
    })
    expect(position).toBe('top-right')
  })

  it('does not create the map until the section is active', () => {
    render(
      <StayLocationMap
        lat={5.6037}
        lng={-0.187}
        label="The Excellent Suite Apartment"
        googleMapsUrl={GOOGLE_MAPS_URL}
        active={false}
      />,
    )

    expect(mocks.createMapLibreMap).not.toHaveBeenCalled()
  })

  it('keeps the map outside the Google Maps link and exposes a separate hint link', () => {
    const { container } = render(
      <StayLocationMap
        lat={5.6037}
        lng={-0.187}
        label="The Excellent Suite Apartment"
        googleMapsUrl={GOOGLE_MAPS_URL}
      />,
    )

    const canvas = container.querySelector('.sd-map-canvas')
    expect(canvas).not.toBeNull()
    expect(canvas?.closest('a')).toBeNull()

    expect(
      screen.getByRole('region', { name: 'Map showing The Excellent Suite Apartment' }),
    ).toBeInTheDocument()

    const hint = screen.getByRole('link', {
      name: 'Open The Excellent Suite Apartment in Google Maps',
    })
    expect(hint).toHaveAttribute('href', GOOGLE_MAPS_URL)
    expect(hint).toHaveAttribute('target', '_blank')
    expect(hint).toHaveTextContent('Open in Google Maps')
  })

  it('moves the existing map when the resolved place coordinates change', () => {
    const { rerender } = render(
      <StayLocationMap
        lat={5.6037}
        lng={-0.187}
        label="The Excellent Suite Apartment"
        googleMapsUrl={GOOGLE_MAPS_URL}
      />,
    )

    rerender(
      <StayLocationMap
        lat={5.6082616}
        lng={-0.1951376}
        label="The Excellent Suite Apartment"
        googleMapsUrl={GOOGLE_MAPS_URL}
      />,
    )

    expect(mocks.map.jumpTo).toHaveBeenCalledWith({
      center: [-0.1951376, 5.6082616],
    })
    expect(mocks.createMapLibreMap).toHaveBeenCalledTimes(1)
  })
})
