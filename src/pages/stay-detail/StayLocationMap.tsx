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

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    warmMapResources()

    let settled = false
    const createdMap = createMapLibreMap(element, {
      style: TILE_STYLE,
      center: [lng, lat],
      zoom: 13,
      interactive: false,
      attributionControl: false,
    })

    if (!createdMap) {
      settled = true
      setState('error')
      return
    }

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
  }, [lat, lng])

  const href = `https://www.google.com/maps?q=${lat},${lng}`

  return (
    <div className="sd-map">
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label} in Google Maps`}>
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
        <span className="sd-map-hint">
          <ExternalLink size={13} aria-hidden="true" /> Open in Google Maps
        </span>
      </a>
    </div>
  )
}
