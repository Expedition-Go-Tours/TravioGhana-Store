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

interface StayLocationMapProps {
  lat: number
  lng: number
  label: string
  /** Resolved Google Maps place/search URL for the property. */
  googleMapsUrl: string
  /** Create the MapLibre instance only once the section is near the viewport. */
  active?: boolean
}

export default function StayLocationMap({
  lat,
  lng,
  label,
  googleMapsUrl,
  active = true,
}: StayLocationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markerRef = useRef<maplibregl.Marker | null>(null)
  // Keep the latest coordinates in a ref so a SerpApi match can land while the
  // map is still loading without tearing down the MapLibre instance.
  const coordsRef = useRef({ lat, lng })
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    coordsRef.current = { lat, lng }
    const map = mapRef.current
    if (!map) return
    const center: [number, number] = [lng, lat]
    map.jumpTo({ center })
    markerRef.current?.setLngLat(center)
  }, [lat, lng])

  useEffect(() => {
    if (!active || mapRef.current) return
    const element = containerRef.current
    if (!element) return
    warmMapResources()

    let settled = false
    const initial = coordsRef.current
    const createdMap = createMapLibreMap(element, {
      style: TILE_STYLE,
      center: [initial.lng, initial.lat],
      zoom: 13,
      // Keep normal page scrolling intact: wheel zoom needs Ctrl/Cmd, while
      // drag, double-click, pinch and the +/- controls still zoom normally.
      cooperativeGestures: true,
      attributionControl: false,
    })

    if (!createdMap) {
      setState('error')
      return
    }
    mapRef.current = createdMap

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
      const latest = coordsRef.current
      markerRef.current = new maplibregl.Marker({
        element: maplibrePinEl('#16a34a'),
        anchor: 'bottom',
      })
        .setLngLat([latest.lng, latest.lat])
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
      markerRef.current?.remove()
      markerRef.current = null
      createdMap.remove()
      mapRef.current = null
    }
  }, [active])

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
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${label} in Google Maps`}
      >
        <ExternalLink size={13} aria-hidden="true" /> Open in Google Maps
      </a>
    </div>
  )
}
