import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  createMapLibreMap,
  TILE_STYLE,
  warmMapResources,
} from '../../lib/mapUtils'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { tourPath } from '../../lib/tourPath'
import './PlaceLocationMap.css'

const MAX_PINNED_TOURS = 12
const GROUP_DECIMALS = 2
const PIN_COLORS = {
  included: '#047857',
  nearby: '#b45309',
  place: '#065f46',
} as const

export type PlacePinTone = 'included' | 'nearby'

export interface PlaceMapTour extends TourCardData {
  pinTone: PlacePinTone
}

export interface PlaceMapPinGroup {
  key: string
  lat: number
  lng: number
  tours: PlaceMapTour[]
  tone: PlacePinTone
  priceLabel: string
}

interface PlaceLocationMapProps {
  placeName: string
  latitude: number
  longitude: number
  /** Tours already shown in the Place page's tours rail. */
  railTours: TourCardData[]
  /** Wider nearby tours used to enrich the map without duplicating rail pins. */
  nearbyTours?: TourCardData[]
}

function finiteCoord(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function numericPrice(tour: TourCardData): number | null {
  if (typeof tour.priceValue === 'number' && Number.isFinite(tour.priceValue) && tour.priceValue > 0) {
    return tour.priceValue
  }
  const match = String(tour.price || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/)
  if (!match) return null
  const value = Number(match[0])
  return Number.isFinite(value) && value > 0 ? value : null
}

export function priceLabelFor(tour: TourCardData): string {
  const value = numericPrice(tour)
  if (value != null) return `From $${Math.round(value)}`
  const raw = String(tour.price || '').trim()
  if (!raw) return 'View tour'
  return raw.startsWith('$') ? `From ${raw}` : raw
}

/**
 * Combine rail tours (first) with extra nearby tours (deduped by id). When a
 * rail tour comes from the direct-attraction endpoint and lacks coordinates,
 * fill them from the same tour in the nearby listing before dropping tours
 * without a real location.
 */
export function combinePlaceMapTours(
  railTours: TourCardData[],
  nearbyTours: TourCardData[] = [],
): PlaceMapTour[] {
  const nearbyById = new Map<string, TourCardData>()
  for (const tour of nearbyTours) {
    if (tour?.id) nearbyById.set(tour.id, tour)
  }

  const seen = new Set<string>()
  const combined: PlaceMapTour[] = []

  for (const tour of railTours) {
    if (!tour?.id || seen.has(tour.id)) continue
    seen.add(tour.id)
    const nearbyMatch = nearbyById.get(tour.id)
    const latitude = finiteCoord(tour.latitude)
      ? tour.latitude
      : finiteCoord(nearbyMatch?.latitude)
        ? nearbyMatch!.latitude
        : null
    const longitude = finiteCoord(tour.longitude)
      ? tour.longitude
      : finiteCoord(nearbyMatch?.longitude)
        ? nearbyMatch!.longitude
        : null
    combined.push({ ...tour, latitude, longitude, pinTone: 'included' })
  }

  for (const tour of nearbyTours) {
    if (!tour?.id || seen.has(tour.id)) continue
    seen.add(tour.id)
    combined.push({ ...tour, pinTone: 'nearby' })
  }

  return combined.slice(0, MAX_PINNED_TOURS)
}

/**
 * Group tours sharing almost the same coordinates (roughly 100m) into one
 * marker, so city-centroid pins never stack invisibly on top of each other.
 */
export function groupToursByLocation(tours: PlaceMapTour[]): PlaceMapPinGroup[] {
  const groups = new Map<string, { lat: number; lng: number; tours: PlaceMapTour[] }>()

  for (const tour of tours) {
    if (!finiteCoord(tour.latitude) || !finiteCoord(tour.longitude)) continue
    const key = `${tour.latitude.toFixed(GROUP_DECIMALS)}|${tour.longitude.toFixed(GROUP_DECIMALS)}`
    const existing = groups.get(key)
    if (existing) {
      existing.tours.push(tour)
    } else {
      groups.set(key, {
        lat: tour.latitude,
        lng: tour.longitude,
        tours: [tour],
      })
    }
  }

  return [...groups.entries()].map(([key, group]) => {
    const tone: PlacePinTone = group.tours.some((tour) => tour.pinTone === 'included')
      ? 'included'
      : 'nearby'
    const prices = group.tours
      .map(numericPrice)
      .filter((value): value is number => value != null)
    const priceLabel = prices.length > 0
      ? `From $${Math.round(Math.min(...prices))}`
      : priceLabelFor(group.tours[0])
    return {
      key,
      lat: group.lat,
      lng: group.lng,
      tours: group.tours,
      tone,
      priceLabel,
    }
  })
}

function mapPreviewUrl(lat: number, lng: number): string {
  const latSpan = 0.0042
  const lngSpan = latSpan * 1.55
  const bbox = [lng - lngSpan, lat - latSpan, lng + lngSpan, lat + latSpan]
    .map((value) => value.toFixed(5))
    .join('%2C')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(
    5,
  )}%2C${lng.toFixed(5)}`
}

function pinMarkup(color: string): string {
  return `<svg width="24" height="31" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M16 0C7.16 0 0 7.16 0 16c0 12 16 24 16 24s16-12 16-24C32 7.16 24.84 0 16 0z" fill="${color}"/><circle cx="16" cy="16" r="6" fill="white" stroke="${color}" stroke-width="2"/></svg>`
}

function appendCard(element: HTMLElement, name: string, price: string): void {
  const card = document.createElement('span')
  card.className = 'pl-map-pin__card'
  const nameEl = document.createElement('span')
  nameEl.className = 'pl-map-pin__name'
  nameEl.textContent = name
  const priceEl = document.createElement('span')
  priceEl.className = 'pl-map-pin__price'
  priceEl.textContent = price
  card.append(nameEl, priceEl)
  element.append(card)
}

function appendStem(element: HTMLElement, color: string): void {
  const stem = document.createElement('span')
  stem.className = 'pl-map-pin__stem'
  stem.setAttribute('aria-hidden', 'true')
  stem.innerHTML = pinMarkup(color)
  element.append(stem)
}

function createPlaceMarkerElement(placeName: string): HTMLElement {
  const element = document.createElement('div')
  element.className = 'maplibregl-marker pl-map-pin pl-map-pin--place'
  element.title = placeName
  element.setAttribute('aria-label', placeName)
  const halo = document.createElement('span')
  halo.className = 'pl-map-pin__halo'
  halo.setAttribute('aria-hidden', 'true')
  element.append(halo)
  appendStem(element, PIN_COLORS.place)
  return element
}

function isTouchOnly(): boolean {
  return Boolean(
    window.matchMedia?.('(hover: none)').matches ||
      (navigator.maxTouchPoints ?? 0) > 0,
  )
}

function handleTourLinkClick(
  event: MouseEvent,
  path: string,
  onNavigate: (path: string) => void,
): void {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  ) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  onNavigate(path)
}

function createTourMarkerElement(
  tour: PlaceMapTour,
  onNavigate: (path: string) => void,
  onPreview: (element: HTMLElement) => void,
): HTMLAnchorElement {
  const path = tourPath(tour.id, tour.slug)
  const priceLabel = priceLabelFor(tour)
  const element = document.createElement('a')
  element.className = `maplibregl-marker pl-map-pin pl-map-pin--tour pl-map-pin--${tour.pinTone}`
  element.href = path
  element.title = `${tour.title} — ${priceLabel}`
  element.setAttribute('aria-label', `${tour.title}, ${priceLabel}`)
  appendCard(element, tour.title, priceLabel)
  appendStem(element, PIN_COLORS[tour.pinTone])
  element.addEventListener('mouseenter', () => onPreview(element))
  element.addEventListener('focus', () => onPreview(element))
  element.addEventListener('click', (event) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return
    }
    // Touch devices have no hover: first tap reveals the rich preview
    // (thumbnail, title, rating, price), a second tap opens the tour.
    if (isTouchOnly() && element.dataset.previewing !== 'true') {
      event.preventDefault()
      event.stopPropagation()
      element.dataset.previewing = 'true'
      onPreview(element)
      return
    }
    handleTourLinkClick(event, path, onNavigate)
  })
  return element
}

function createClusterMarkerElement(
  group: PlaceMapPinGroup,
  onOpen: (element: HTMLElement) => void,
): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = `maplibregl-marker pl-map-pin pl-map-pin--tour pl-map-pin--cluster pl-map-pin--${group.tone}`
  const label = `${group.tours.length} tours`
  element.title = `${label} — ${group.priceLabel}`
  element.setAttribute('aria-label', `${label}, ${group.priceLabel}`)
  appendCard(element, label, group.priceLabel)
  const stem = document.createElement('span')
  stem.className = 'pl-map-pin__stem pl-map-pin__stem--cluster'
  stem.setAttribute('aria-hidden', 'true')
  stem.innerHTML = `<span class="pl-map-pin__count">${group.tours.length}</span>${pinMarkup(PIN_COLORS[group.tone])}`
  element.append(stem)
  element.addEventListener('click', (event) => {
    event.preventDefault()
    event.stopPropagation()
    onOpen(element)
  })
  return element
}

function createTourPopupItem(
  tour: PlaceMapTour,
  onNavigate: (path: string) => void,
): HTMLAnchorElement {
  const path = tourPath(tour.id, tour.slug)
  const link = document.createElement('a')
  link.className = `pl-map-popup__item pl-map-popup__item--${tour.pinTone}`
  link.href = path
  if (tour.image) {
    const image = document.createElement('img')
    image.className = 'pl-map-popup__thumb'
    image.src = tour.image
    image.alt = ''
    image.loading = 'eager'
    link.append(image)
  } else {
    const placeholder = document.createElement('span')
    placeholder.className = 'pl-map-popup__thumb pl-map-popup__thumb--empty'
    placeholder.setAttribute('aria-hidden', 'true')
    link.append(placeholder)
  }
  const copy = document.createElement('span')
  copy.className = 'pl-map-popup__copy'
  const title = document.createElement('strong')
  title.textContent = tour.title
  const meta = document.createElement('span')
  meta.className = 'pl-map-popup__meta'
  const rating = String(tour.rating || '').trim()
  const ratingLabel = rating && Number(rating) > 0
    ? `★ ${Number(rating).toFixed(1)}`
    : ''
  meta.textContent = [priceLabelFor(tour), ratingLabel].filter(Boolean).join(' · ')
  copy.append(title, meta)
  link.append(copy)
  link.addEventListener('click', (event) => handleTourLinkClick(event, path, onNavigate))
  return link
}

function createClusterPopupContent(
  group: PlaceMapPinGroup,
  onNavigate: (path: string) => void,
): HTMLElement {
  const root = document.createElement('div')
  root.className = 'pl-map-popup'
  const heading = document.createElement('p')
  heading.className = 'pl-map-popup__heading'
  heading.textContent = `${group.tours.length} tours here`
  root.append(heading)

  const list = document.createElement('ul')
  list.className = 'pl-map-popup__list'
  for (const tour of group.tours) {
    const item = document.createElement('li')
    item.append(createTourPopupItem(tour, onNavigate))
    list.append(item)
  }
  root.append(list)
  return root
}

function createTourPreviewContent(
  tour: PlaceMapTour,
  onNavigate: (path: string) => void,
): HTMLElement {
  const root = document.createElement('div')
  root.className = 'pl-map-popup pl-map-popup--single'
  root.append(createTourPopupItem(tour, onNavigate))
  return root
}

export default function PlaceLocationMap({
  placeName,
  latitude,
  longitude,
  railTours,
  nearbyTours = [],
}: PlaceLocationMapProps) {
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const placeKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`
  const [readyKey, setReadyKey] = useState<string | null>(null)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const mapState: 'loading' | 'ready' | 'error' =
    errorKey === placeKey ? 'error' : readyKey === placeKey ? 'ready' : 'loading'

  const pinGroups = useMemo(
    () => groupToursByLocation(combinePlaceMapTours(railTours, nearbyTours)),
    [railTours, nearbyTours],
  )
  const pinnedTourCount = pinGroups.reduce((sum, group) => sum + group.tours.length, 0)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    warmMapResources()

    let settled = false
    const timeout = window.setTimeout(() => {
      if (settled) return
      settled = true
      setErrorKey(placeKey)
    }, 12_000)
    const settleReady = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      setErrorKey(null)
      setReadyKey(placeKey)
    }
    const settleError = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      setErrorKey(placeKey)
    }

    const map = createMapLibreMap(container, {
      style: TILE_STYLE,
      center: [longitude, latitude],
      zoom: 13,
      cooperativeGestures: true,
      attributionControl: { compact: true },
    })
    if (!map) {
      settleError()
      return
    }
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => map.resize())
      resizeObserver.observe(container)
    }

    map.on('load', () => {
      map.resize()
      settleReady()
    })
    map.on('error', () => {
      if (!settled) settleError()
    })

    return () => {
      window.clearTimeout(timeout)
      resizeObserver?.disconnect()
      for (const marker of markersRef.current) marker.remove()
      markersRef.current = []
      popupRef.current?.remove()
      popupRef.current = null
      map.remove()
      if (mapRef.current === map) mapRef.current = null
    }
  }, [latitude, longitude, placeKey])

  useEffect(() => {
    const map = mapRef.current
    if (mapState !== 'ready' || !map) return

    popupRef.current?.remove()
    popupRef.current = null
    const markers: maplibregl.Marker[] = []

    const placeMarker = new maplibregl.Marker({
      element: createPlaceMarkerElement(placeName),
      anchor: 'bottom',
    })
      .setLngLat([longitude, latitude])
      .addTo(map)
    markers.push(placeMarker)

    const placeGroupKey = `${latitude.toFixed(GROUP_DECIMALS)}|${longitude.toFixed(GROUP_DECIMALS)}`
    const openPopup = (
      group: PlaceMapPinGroup,
      content: HTMLElement,
      element: HTMLElement,
    ) => {
      popupRef.current?.remove()
      const popup = new maplibregl.Popup({
        offset: 46,
        closeButton: false,
        className: 'pl-map-popup-shell',
        maxWidth: '264px',
      })
        .setLngLat([group.lng, group.lat])
        .setDOMContent(content)
        .addTo(map)
      popupRef.current = popup
      element.setAttribute('aria-expanded', 'true')
    }
    const openCluster = (group: PlaceMapPinGroup, element: HTMLElement) => {
      openPopup(group, createClusterPopupContent(group, navigate), element)
    }

    for (const group of pinGroups) {
      const sameSpotAsPlace = `${group.lat.toFixed(GROUP_DECIMALS)}|${group.lng.toFixed(GROUP_DECIMALS)}` === placeGroupKey
      const nearPlace = Math.abs(group.lat - latitude) <= 0.015 && Math.abs(group.lng - longitude) <= 0.015
      const single = group.tours.length === 1 ? group.tours[0] : null
      const element: HTMLElement = single
        ? createTourMarkerElement(single, navigate, (markerEl) =>
            openPopup(group, createTourPreviewContent(single, navigate), markerEl),
          )
        : createClusterMarkerElement(group, (button) => openCluster(group, button))
      if (nearPlace) {
        element.classList.add('pl-map-pin--shift-right')
        if (sameSpotAsPlace) element.classList.add('pl-map-pin--same-spot')
      }
      const marker = new maplibregl.Marker({
        element,
        anchor: 'bottom',
      })
        .setLngLat([group.lng, group.lat])
        .addTo(map)
      markers.push(marker)
    }
    markersRef.current = markers

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const duration = reducedMotion ? 0 : 550
    if (pinGroups.length === 0) {
      map.jumpTo({ center: [longitude, latitude], zoom: 13 })
    } else {
      let minLat = latitude
      let maxLat = latitude
      let minLng = longitude
      let maxLng = longitude
      for (const group of pinGroups) {
        minLat = Math.min(minLat, group.lat)
        maxLat = Math.max(maxLat, group.lat)
        minLng = Math.min(minLng, group.lng)
        maxLng = Math.max(maxLng, group.lng)
      }
      map.fitBounds(
        [[minLng, minLat], [maxLng, maxLat]],
        {
          padding: { top: 112, bottom: 58, left: 46, right: 104 },
          maxZoom: 13,
          duration,
        },
      )
    }

    return () => {
      for (const marker of markers) marker.remove()
      markersRef.current = []
      popupRef.current?.remove()
      popupRef.current = null
    }
  }, [mapState, pinGroups, latitude, longitude, placeName, navigate])

  return (
    <div
      className="pl-map"
      data-state={mapState}
      role="region"
      aria-label={`Map showing ${placeName}`}
    >
      <div ref={containerRef} className="pl-map__canvas" />
      {mapState === 'loading' && (
        <div className="pl-map__loading" aria-hidden="true">
          <span className="pl-map__spinner" />
          Loading map…
        </div>
      )}
      {mapState === 'error' && (
        <iframe
          className="pl-map__fallback"
          title={`Map showing ${placeName}`}
          src={mapPreviewUrl(latitude, longitude)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}
      {mapState !== 'error' && (
        <div className="pl-map__legend" aria-hidden="true">
          <span className="pl-map__legend-item">
            <i className="pl-map__dot pl-map__dot--place" /> Place
          </span>
          {pinnedTourCount > 0 && (
            <span className="pl-map__legend-item">
              <i className="pl-map__dot pl-map__dot--tour" /> {pinnedTourCount} {pinnedTourCount === 1 ? 'tour' : 'tours'}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
