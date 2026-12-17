import {
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from 'react'
import type PlaceLocationMap from './PlaceLocationMap'
import './DeferredLocationMap.css'

const LazyLocationMap = lazy(() => import('./PlaceLocationMap'))

type DeferredLocationMapProps = ComponentProps<typeof PlaceLocationMap>

function MapPlaceholder({ name }: { name: string }) {
  return (
    <div
      className="pl-map-deferred__placeholder"
      role="status"
      aria-label={`Loading map showing ${name}`}
    >
      <span className="pl-map-deferred__spinner" aria-hidden="true" />
      Loading map…
    </div>
  )
}

/**
 * Defers the MapLibre engine (and its tile/style warm-up) until the square map
 * card is close to the viewport, so detail pages never pay for the map chunk
 * when the location card stays below the fold. Falls back to loading
 * immediately where IntersectionObserver is unavailable.
 */
export default function DeferredLocationMap(props: DeferredLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [shouldLoad, setShouldLoad] = useState(
    () => typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    if (shouldLoad) return
    const container = containerRef.current
    if (!container || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        setShouldLoad(true)
      },
      { rootMargin: '160px 0px' },
    )
    observer.observe(container)
    return () => observer.disconnect()
  }, [shouldLoad])

  return (
    <div ref={containerRef} className="pl-map-deferred">
      {shouldLoad ? (
        <Suspense fallback={<MapPlaceholder name={props.placeName} />}>
          <LazyLocationMap {...props} />
        </Suspense>
      ) : (
        <MapPlaceholder name={props.placeName} />
      )}
    </div>
  )
}
