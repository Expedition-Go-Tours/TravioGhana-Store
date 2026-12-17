import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'

vi.mock('./PlaceLocationMap', () => ({
  default: ({
    entityKind = 'place',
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
      data-testid="deferred-map"
      data-kind={entityKind}
      data-name={placeName}
      data-rail={railTours.length}
      data-nearby={nearbyTours.length}
    />
  ),
}))

import DeferredLocationMap from './DeferredLocationMap'

const observerDescriptor = Object.getOwnPropertyDescriptor(
  globalThis,
  'IntersectionObserver',
)

function restoreIntersectionObserver() {
  if (observerDescriptor) {
    Object.defineProperty(globalThis, 'IntersectionObserver', observerDescriptor)
  } else {
    Reflect.deleteProperty(globalThis, 'IntersectionObserver')
  }
}

function baseProps() {
  return {
    entityKind: 'restaurant' as const,
    placeName: 'Vida e Caffè',
    latitude: 5.55,
    longitude: -0.2,
    railTours: [],
    nearbyTours: [],
  }
}

describe('DeferredLocationMap', () => {
  afterEach(() => {
    cleanup()
    restoreIntersectionObserver()
  })

  it('loads immediately when IntersectionObserver is unavailable', async () => {
    Reflect.deleteProperty(globalThis, 'IntersectionObserver')

    render(<DeferredLocationMap {...baseProps()} />)

    expect(screen.getByRole('status', { name: 'Loading map showing Vida e Caffè' }))
      .toBeInTheDocument()
    const map = await screen.findByTestId('deferred-map')
    expect(map).toHaveAttribute('data-kind', 'restaurant')
    expect(map).toHaveAttribute('data-name', 'Vida e Caffè')
  })

  it('waits until the map card approaches the viewport before loading the map chunk', async () => {
    const instances: MockIntersectionObserver[] = []

    class MockIntersectionObserver {
      root = null
      rootMargin = ''
      thresholds = []
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
      takeRecords = vi.fn(() => [])

      callback: IntersectionObserverCallback
      options?: IntersectionObserverInit

      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        this.callback = callback
        this.options = options
        instances.push(this)
      }

      emit(isIntersecting: boolean) {
        this.callback(
          [{ isIntersecting } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        )
      }
    }

    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: MockIntersectionObserver,
    })

    render(<DeferredLocationMap {...baseProps()} />)

    expect(screen.queryByTestId('deferred-map')).toBeNull()
    expect(instances).toHaveLength(1)
    expect(instances[0].options).toEqual({ rootMargin: '160px 0px' })
    expect(instances[0].observe).toHaveBeenCalledTimes(1)

    await act(async () => {
      instances[0].emit(false)
    })
    expect(screen.queryByTestId('deferred-map')).toBeNull()

    await act(async () => {
      instances[0].emit(true)
    })
    expect(await screen.findByTestId('deferred-map')).toBeInTheDocument()
    expect(instances[0].disconnect).toHaveBeenCalled()
  })
})
