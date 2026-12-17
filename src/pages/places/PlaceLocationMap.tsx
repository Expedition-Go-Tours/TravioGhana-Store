import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  createMapLibreMap,
  TILE_STYLE,
  warmMapResources,
} from '../../lib/mapUtils'
import { transformImage } from '../../lib/image'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { tourPath } from '../../lib/tourPath'
import './PlaceLocationMap.css'

const MAX_PINNED_TOURS = 12
const GROUP_DECIMALS = 2
const POPUP_CLOSE_DELAY = 180
const POPUP_MAX_WIDTH = '240px'
const PIN_COLORS = {
  place: '#047857',
  restaurant: '#c2410c',
  tour: '#2563eb',
} as const

const ENTITY_LABELS: Record<LocationEntityKind, string> = {
  place: 'Place',
  restaurant: 'Restaurant',
}

export type LocationEntityKind = 'place' | 'restaurant'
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
  /** Whether the map is anchored on a place or a restaurant. Defaults to place. */
  entityKind?: LocationEntityKind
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

function appendStem(element: HTMLElement, color: string): void {
  const stem = document.createElement('span')
  stem.className = 'pl-map-pin__stem'
  stem.setAttribute('aria-hidden', 'true')
  stem.innerHTML = pinMarkup(color)
  element.append(stem)
}

function createEntityMarkerElement(
  placeName: string,
  entityKind: LocationEntityKind,
): HTMLElement {
  const element = document.createElement('div')
  element.className = `maplibregl-marker pl-map-pin pl-map-pin--${entityKind}`
  element.title = placeName
  element.setAttribute('aria-label', placeName)
  const halo = document.createElement('span')
  halo.className = 'pl-map-pin__halo'
  halo.setAttribute('aria-hidden', 'true')
  element.append(halo)
  appendStem(element, PIN_COLORS[entityKind])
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

interface MarkerPreviewHandlers {
  onPreview: (element: HTMLElement) => void
  onLeave: () => void
}

function bindPreviewEvents(
  element: HTMLElement,
  handlers: MarkerPreviewHandlers,
): void {
  element.addEventListener('mouseenter', () => handlers.onPreview(element))
  element.addEventListener('mouseleave', handlers.onLeave)
  element.addEventListener('focus', () => handlers.onPreview(element))
  element.addEventListener('blur', handlers.onLeave)
}

function createTourMarkerElement(
  tour: PlaceMapTour,
  onNavigate: (path: string) => void,
  handlers: MarkerPreviewHandlers,
): HTMLAnchorElement {
  const path = tourPath(tour.id, tour.slug)
  const priceLabel = priceLabelFor(tour)
  const element = document.createElement('a')
  element.className = `maplibregl-marker pl-map-pin pl-map-pin--tour pl-map-pin--${tour.pinTone}`
  element.href = path
  element.title = `${tour.title} — ${priceLabel}`
  element.setAttribute('aria-label', `${tour.title}, ${priceLabel}`)
  element.setAttribute('aria-expanded', 'false')
  bindPreviewEvents(element, handlers)
  appendStem(element, PIN_COLORS.tour)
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
      handlers.onPreview(element)
      return
    }
    handleTourLinkClick(event, path, onNavigate)
  })
  return element
}

function createClusterMarkerElement(
  group: PlaceMapPinGroup,
  handlers: MarkerPreviewHandlers,
): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = `maplibregl-marker pl-map-pin pl-map-pin--tour pl-map-pin--cluster pl-map-pin--${group.tone}`
  const label = `${group.tours.length} tours`
  element.title = `${label} — ${group.priceLabel}`
  element.setAttribute('aria-label', `${label}, ${group.priceLabel}`)
  element.setAttribute('aria-expanded', 'false')
  bindPreviewEvents(element, handlers)
  const stem = document.createElement('span')
  stem.className = 'pl-map-pin__stem pl-map-pin__stem--cluster'
  stem.setAttribute('aria-hidden', 'true')
  stem.innerHTML = `<span class="pl-map-pin__count">${group.tours.length}</span>${pinMarkup(PIN_COLORS.tour)}`
  element.append(stem)
  element.addEventListener('click', (event) => {
    event.preventDefault()
    event.stopPropagation()
    handlers.onPreview(element)
  })
  return element
}

function createThumbPlaceholder(): HTMLSpanElement {
  const placeholder = document.createElement('span')
  placeholder.className = 'pl-map-popup__thumb pl-map-popup__thumb--empty'
  placeholder.setAttribute('aria-hidden', 'true')
  return placeholder
}

function createTourThumb(tour: PlaceMapTour): HTMLElement {
  if (!tour.image) return createThumbPlaceholder()
  const source = transformImage(tour.image, {
    width: 112,
    height: 112,
    crop: 'fill',
    gravity: 'auto',
    quality: 'auto:good',
    format: 'auto',
  })
  const src = source || tour.image
  if (!src) return createThumbPlaceholder()

  const image = document.createElement('img')
  image.className = 'pl-map-popup__thumb'
  image.src = src
  image.alt = ''
  image.width = 40
  image.height = 40
  image.setAttribute('loading', 'lazy')
  image.setAttribute('decoding', 'async')
  image.addEventListener(
    'error',
    () => image.replaceWith(createThumbPlaceholder()),
    { once: true },
  )
  return image
}

function createTourPopupItem(
  tour: PlaceMapTour,
  onNavigate: (path: string) => void,
): HTMLAnchorElement {
  const path = tourPath(tour.id, tour.slug)
  const link = document.createElement('a')
  link.className = 'pl-map-popup__item'
  link.href = path
  link.append(createTourThumb(tour))
  const copy = document.createElement('span')
  copy.className = 'pl-map-popup__copy'
  const title = document.createElement('strong')
  title.textContent = tour.title
  const meta = document.createElement('span')
  meta.className = 'pl-map-popup__meta'
  const rating = Number(String(tour.rating || '').trim())
  const ratingLabel = Number.isFinite(rating) && rating > 0
    ? `★ ${rating.toFixed(1)}`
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
  entityKind = 'place',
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
  const entityLabel = ENTITY_LABELS[entityKind]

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
    let activeElement: HTMLElement | null = null
    let popupRoot: HTMLElement | null = null
    let closeTimer: number | null = null

    const clearCloseTimer = () => {
      if (closeTimer == null) return
      window.clearTimeout(closeTimer)
      closeTimer = null
    }

    const resetActiveElement = () => {
      if (!activeElement) return
      activeElement.setAttribute('aria-expanded', 'false')
      delete activeElement.dataset.previewing
      activeElement = null
    }

    const closePopup = () => {
      clearCloseTimer()
      if (popupRef.current) {
        popupRef.current.remove()
        popupRef.current = null
      }
      popupRoot = null
      resetActiveElement()
    }

    const scheduleClose = () => {
      clearCloseTimer()
      closeTimer = window.setTimeout(() => {
        closeTimer = null
        closePopup()
      }, POPUP_CLOSE_DELAY)
    }

    const openPopup = (
      group: PlaceMapPinGroup,
      content: HTMLElement,
      element: HTMLElement,
    ) => {
      clearCloseTimer()
      if (activeElement === element && popupRef.current) return
      closePopup()

      const popup = new maplibregl.Popup({
        offset: 38,
        closeButton: false,
        closeOnClick: false,
        focusAfterOpen: false,
        className: 'pl-map-popup-shell',
        maxWidth: POPUP_MAX_WIDTH,
        padding: { top: 8, bottom: 8, left: 8, right: 8 },
      })
        .setLngLat([group.lng, group.lat])
        .setDOMContent(content)
        .addTo(map)
      popupRef.current = popup
      activeElement = element
      const root = popup.getElement?.() ?? content
      popupRoot = root
      element.setAttribute('aria-expanded', 'true')

      const keepOpen = () => clearCloseTimer()
      const releaseOrClose = (event: Event) => {
        const next = (event as FocusEvent).relatedTarget as Node | null
        if (!next || (!root.contains(next) && !element.contains(next))) {
          scheduleClose()
        }
      }
      root.addEventListener('mouseenter', keepOpen)
      root.addEventListener('mouseleave', scheduleClose)
      root.addEventListener('focusin', keepOpen)
      root.addEventListener('focusout', releaseOrClose)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && popupRef.current) {
        closePopup()
      }
    }

    const handleDocumentPointerDown = (event: Event) => {
      if (!popupRef.current) return
      const target = event.target as Node | null
      if (!target) return
      if (popupRoot?.contains(target)) return
      if (activeElement && (target === activeElement || activeElement.contains(target))) return
      closePopup()
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handleDocumentPointerDown, true)

    const entityMarker = new maplibregl.Marker({
      element: createEntityMarkerElement(placeName, entityKind),
      anchor: 'bottom',
    })
      .setLngLat([longitude, latitude])
      .addTo(map)
    markers.push(entityMarker)

    const placeGroupKey = `${latitude.toFixed(GROUP_DECIMALS)}|${longitude.toFixed(GROUP_DECIMALS)}`
    for (const group of pinGroups) {
      const sameSpotAsPlace = `${group.lat.toFixed(GROUP_DECIMALS)}|${group.lng.toFixed(GROUP_DECIMALS)}` === placeGroupKey
      const nearPlace = Math.abs(group.lat - latitude) <= 0.015 && Math.abs(group.lng - longitude) <= 0.015
      const single = group.tours.length === 1 ? group.tours[0] : null
      const previewHandlers: MarkerPreviewHandlers = {
        onPreview: (markerEl) => openPopup(
          group,
          single
            ? createTourPreviewContent(single, navigate)
            : createClusterPopupContent(group, navigate),
          markerEl,
        ),
        onLeave: scheduleClose,
      }
      const element: HTMLElement = single
        ? createTourMarkerElement(single, navigate, previewHandlers)
        : createClusterMarkerElement(group, previewHandlers)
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
          padding: { top: 72, bottom: 48, left: 40, right: 48 },
          maxZoom: 13,
          duration,
        },
      )
    }

    return () => {
      clearCloseTimer()
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handleDocumentPointerDown, true)
      closePopup()
      for (const marker of markers) marker.remove()
      markersRef.current = []
    }
  }, [mapState, pinGroups, latitude, longitude, placeName, entityKind, navigate])

  return (
    <div
      className="pl-map"
      data-state={mapState}
      data-entity={entityKind}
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
            <i className={`pl-map__dot pl-map__dot--${entityKind}`} /> {entityLabel}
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
