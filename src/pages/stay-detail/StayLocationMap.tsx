import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { ExternalLink, MapPin } from 'lucide-react'
import {
  createMapLibreMap,
  maplibrePinEl,
  TILE_STYLE,
  warmMapResources,
} from '../../lib/mapUtils'
import './StayLocationMap.css'

export default function StayLocationMap({
  lat,
  lng,
  label,
}: {
  lat: number
  lng: number
  label: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  // The Key Info panel is always mounted now that sections are stacked, so
  // defer the MapLibre instance until the map approaches the viewport.
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (visible) return
    const element = containerRef.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect()
          setVisible(true)
        }
      },
      { rootMargin: '400px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const element = containerRef.current
    if (!element) return
    warmMapResources()

    let settled = false
    const createdMap = createMapLibreMap(element, {
      style: TILE_STYLE,
      center: [lng, lat],
      zoom: 13,
      // Keep normal page scrolling intact: wheel zoom needs Ctrl/Cmd, while
      // drag, double-click, pinch and the +/- controls still zoom normally.
      cooperativeGestures: true,
      attributionControl: false,
    })

    if (!createdMap) {
      settled = true
      setState('error')
      return
    }

    createdMap.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right',
    )

    const timeout = window.setTimeout(() => {
      if (!settled) {
        settled = true
        setState('error')
      }
    }, 10_000)

    createdMap.on('load', () => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      setState('ready')
      createdMap.resize()
      new maplibregl.Marker({ element: maplibrePinEl('#16a34a'), anchor: 'bottom' })
        .setLngLat([lng, lat])
        .addTo(createdMap)
    })
    createdMap.on('error', () => {
      if (!settled) {
        settled = true
        window.clearTimeout(timeout)
        setState('error')
      }
    })

    return () => {
      window.clearTimeout(timeout)
      if (!element.isConnected) {
        createdMap.remove()
      }
    }
  }, [lat, lng, visible])

  const href = `https://www.google.com/maps?q=${lat},${lng}`

  return (
    <div className="sd-map" role="region" aria-label={`Map showing ${label}`}>
      <div ref={containerRef} className="sd-map-canvas" />
      {state === 'loading' && (
        <span className="sd-map-overlay">
          <span className="sd-map-spinner" aria-hidden="true" /> Loading map…
        </span>
      )}
      {state === 'error' && (
        <span className="sd-map-overlay sd-map-overlay--fallback">
          <MapPin size={24} aria-hidden="true" /> View the location in Google Maps
        </span>
      )}
      <a
        className="sd-map-hint"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${label} in Google Maps`}
      >
        <ExternalLink size={13} aria-hidden="true" /> Open in Google Maps
      </a>
    </div>
  )
}
