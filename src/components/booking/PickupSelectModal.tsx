import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Car, Check, ChevronDown, Clock, Compass, List, Loader2, MapPin, Pencil, RefreshCw, Search, X } from 'lucide-react'
import { reverseGeocode } from '@/lib/locations'
import { pinMatchesSelection } from '@/lib/mapUtils'
import DirectionsPanel from './DirectionsPanel'
import { useLocationAutocomplete, type LocationSuggestion } from '@/hooks/useLocationAutocomplete'
import { hasLocationOnlyAreas, pickupZoneStatus } from '@/lib/pickupZone'
import type { ResolveTourSource, ResolvedTourPoint } from '@/lib/resolvePoints'
import type { PickupZoneMapTour } from './PickupZoneMap'
import LocationMap from './LocationMap'
import MapErrorBoundary from './MapErrorBoundary'
import PasteMapsLinkPanel, { type PastedPinLocation } from './PasteMapsLinkPanel'
import LocationFallbackActions from './LocationFallbackActions'
import { searchFallbackLocations, searchGhanaLocations, type GhanaMapPlace } from '@/lib/serpApiMapsSearch'
import { hasRelevantLocationSuggestion, isClearlyOutsideGhana } from '@/lib/locationRelevance'

export interface PickupSelectModalTour {
  meetingMode?: 'meeting_point' | 'pickup' | 'none'
  meetingPoint?: string
  pickupDescription?: string
  referenceStartTime?: string
}

interface PickupSelectModalProps {
  open: boolean
  onClose: () => void
  tour: PickupSelectModalTour
  /** Points with every coordinate resolved (geocoded where missing). */
  points: ResolvedTourPoint[]
  /** The resolved points merged into a map-consumable tour object. */
  mapTour: ResolveTourSource | null
  contact: { location: string; pickupLater: boolean; pickupLat: number | null; pickupLng: number | null; pickupArea: string }
  onContactChange: (key: string, value: string | boolean | number | null) => void
  /** True while the geocode pipeline is resolving coordinates. */
  loading?: boolean
}

const compactTime = (t?: string): string => (t ? t.replace('-', '–') : '')

const pointDisplayName = (p: ResolvedTourPoint): string => p.name || p.address || 'Pickup point'

/**
 * The booking page's pickup/meeting selection modal. Browse the map (OSM-first
 * layered map) and the grouped list; tap a pin or a row to select a pickup
 * zone or pickup point. The selection is reverse-geocoded to an exact address.
 * "Select" writes the selection back into the form's contact state — on
 * multi-pickup tours it first asks "is this your pickup point?" in a popup.
 *
 * The modal content lives in a child component mounted only while `open`, so
 * the selection state is re-initialised from the form on every open.
 */
export default function PickupSelectModal(props: PickupSelectModalProps) {
  const { open, onClose } = props
  // Portal to <body>: the booking page has animated/contained ancestors that
  // can become the containing block for position:fixed, which leaves a strip
  // of the page visible above a "full-screen" mobile modal.
  if (typeof document === 'undefined') return null
  return createPortal(
    <AnimatePresence>
      {open && <PickupSelectModalContent {...props} onClose={onClose} />}
    </AnimatePresence>,
    document.body,
  )
}

function PickupSelectModalContent({
  onClose,
  tour,
  points,
  mapTour,
  contact,
  onContactChange,
  loading,
}: PickupSelectModalProps) {
  // Lock the page scroll while the modal is open (and during its exit
  // animation) so the page underneath never scrolls/taps through. BOTH the
  // root element and body must be locked: `html { overflow-x: clip }` in
  // index.css means body's overflow no longer propagates to the viewport,
  // so hiding body alone would leave the page scrollable under the modal.
  useEffect(() => {
    const root = document.documentElement
    const prevRootOverflow = root.style.overflow
    const prevBodyOverflow = document.body.style.overflow
    root.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      root.style.overflow = prevRootOverflow
      document.body.style.overflow = prevBodyOverflow
    }
  }, [])

  // The content mounts fresh on every open, so the initial state is seeded
  // from the form's confirmed pickup location (if any): the matching point is
  // pre-highlighted in the list and the map zooms to it — "Show on map"
  // reflects what the traveller actually chose, not a blank unchecked list.
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const pickupLat = contact.pickupLat
    const pickupLng = contact.pickupLng
    if (pickupLat == null || pickupLng == null) return null
    const match = points.find(
      (p) =>
        p.kind !== 'meeting' &&
        p.lat != null &&
        p.lng != null &&
        pinMatchesSelection(
          { lat: p.lat, lng: p.lng, label: p.name || p.address || null },
          { lat: pickupLat, lng: pickupLng, label: contact.location || null },
        ),
    )
    return match ? match.id : null
  })
  const [addressPreview, setAddressPreview] = useState('')
  /** Mobile-only: the pickup list lives in a top sheet overlaying the map.
      Collapsed by default so the map is the hero; desktop ignores this state
      (the list is a static left column there). */
  const [listOpen, setListOpen] = useState(false)

  // Geoapify-backed search — find a pickup address anywhere (even outside the
  // drawn zones) and pin it on the map. Same search hook as the booking form's
  // LocationPicker: Geoapify first, backend location service as fallback.
  const { search, retry, clear, results, loading: searching, error: searchError } = useLocationAutocomplete()
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchHighlight, setSearchHighlight] = useState(-1)
  const [searchMarker, setSearchMarker] = useState<{ lat: number; lng: number } | null>(null)
  const [searchCommitted, setSearchCommitted] = useState(false)
  /** True while the dropdown shows the "paste a Google Maps link" panel. */
  const [pasteOpen, setPasteOpen] = useState(false)
  /** Google Maps (SerpApi) fallback search state for the dropdown. `off`
      means the server has no SerpApi key configured — the option hides. */
  const [googleState, setGoogleState] = useState<'idle' | 'loading' | 'done' | 'error' | 'off'>('idle')
  const [googleResults, setGoogleResults] = useState<GhanaMapPlace[]>([])
  const [googleSource, setGoogleSource] = useState<'google' | 'fallback' | null>(null)
  const [googleNote, setGoogleNote] = useState<string | null>(null)
  /** True when the searched address falls outside the supplier's pickup zone. */
  const [searchOutOfRange, setSearchOutOfRange] = useState(false)
  /** True when the searched address is confirmed inside a pickup zone. */
  const [searchInZone, setSearchInZone] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  // Dragging the blue pin on the map asks the traveller to confirm the spot
  // before it becomes their pickup location.
  const [dragPreview, setDragPreview] = useState<{ lat: number; lng: number } | null>(null)
  const [dragAddress, setDragAddress] = useState('')
  /** True when the dropped pin is outside the supplier's pickup zone. */
  const [dragOutOfRange, setDragOutOfRange] = useState(false)

  // On multi-pickup tours, tapping a row/pin selects it and zooms the map;
  // the "is this your pickup point?" popup only appears when the footer
  // "Select" button is pressed.
  const [pendingPoint, setPendingPoint] = useState<ResolvedTourPoint | null>(null)
  /** Point clicked in the side list — the map flies to it (zoom in). Seeded
      from the form's confirmed pickup location so reopening the modal zooms
      straight to the traveller's chosen spot. */
  const [focusPoint, setFocusPoint] = useState<{ lat: number; lng: number } | null>(
    contact.pickupLat != null && contact.pickupLng != null
      ? { lat: contact.pickupLat, lng: contact.pickupLng }
      : null,
  )

  const selectable = useMemo(() => points.filter((p) => p.kind !== 'meeting'), [points])
  const meetingPoint = useMemo(() => points.find((p) => p.kind === 'meeting') || null, [points])
  const zones = useMemo(() => selectable.filter((p) => p.kind === 'zone'), [selectable])
  const spots = useMemo(() => selectable.filter((p) => p.kind === 'point'), [selectable])

  // Several specific pickup points: no free address search — the traveller
  // must choose from the listed options only. Zone-based tours keep the
  // search even when the supplier drew more than one pickup zone.
  const multiplePickups = spots.length > 1 && zones.length === 0

  // Origin for the Google Maps (SerpApi) fallback search: the meeting point,
  // or the first located pickup spot/zone — keeps results biased to the
  // tour's own area instead of the whole country.
  const googleSearchOrigin = useMemo<{ lat: number; lng: number } | null>(() => {
    if (meetingPoint?.lat != null && meetingPoint?.lng != null) {
      return { lat: meetingPoint.lat, lng: meetingPoint.lng }
    }
    const spot = selectable.find((p) => p.lat != null && p.lng != null)
    if (spot?.lat != null && spot?.lng != null) return { lat: spot.lat, lng: spot.lng }
    const vertex = selectable.find((p) => Array.isArray(p.polygon) && p.polygon.length >= 3)?.polygon?.[0]
    return vertex ? { lat: vertex[0], lng: vertex[1] } : null
  }, [meetingPoint, selectable])

  // Suggestions the search may act on: clearly non-Ghana matches (a Ghana
  // storefront never picks up abroad) are dropped so they can neither be
  // selected nor hide the Google Maps fallback. Unknown-country results stay.
  const visibleResults = results.filter((result) => !isClearlyOutsideGhana(result))

  // Supplier-set pickup area/zone — searches/drags outside it are cautioned.
  const zoneAreas = useMemo(
    () =>
      zones.map((z) => ({
        name: z.name,
        address: z.address,
        lat: z.lat,
        lng: z.lng,
        time: z.time,
        polygon: z.polygon,
        exclusions: z.exclusions,
        // Keep the supplier's configured radius for location-only areas.
        // Dropping it silently falls back to the backend's 1 km default, so
        // an address genuinely inside a 15 km zone is flagged as outside.
        radiusKm: z.radiusKm,
      })),
    [zones],
  )
  const zonesDrawn = zones.some((z) => Array.isArray(z.polygon) && z.polygon.length >= 3)
  const geofenced = zonesDrawn || hasLocationOnlyAreas(zoneAreas)
  // All selectable points (custom double-click points were removed).
  const allPoints = points

  const isInPickupArea = (lat: number, lng: number): boolean =>
    !geofenced || pickupZoneStatus({ name: '', lat, lng }, zoneAreas) === 'in_area'

  // Map pin verdict — an out-of-range search or a dragged drop outside the
  // zone shows the red × ("location not included") pin on the map.
  const mapUserOutOfRange = searchOutOfRange || (dragPreview ? dragOutOfRange : false)

  const selectPoint = (point: ResolvedTourPoint): void => {
    setSelectedId(point.id)
    setSearchMarker(null)
    setSearchCommitted(false)
    setSearchQuery('')
    setSearchOpen(false)
    // A listed point/zone supersedes any previous searched address, so its
    // out-of-zone caution must not linger over the new selection.
    setSearchOutOfRange(false)
    setSearchInZone(false)
    setDragPreview(null)
    setDragAddress('')
    setDragOutOfRange(false)
    // A picked location reveals the full map again on mobile — the bottom
    // sheet slides away so the chosen pin is front and centre.
    setListOpen(false)
    // The final location shows the same name as the pin's tooltip on the map
    // (name || address) — what the traveller sees on the map is what lands
    // on the booking form, no reverse-geocoded address drift.
    setAddressPreview(point.name || point.address || '')
    // Fly the map to the clicked location (zoom in) — for every side-list row.
    if (point.lat != null && point.lng != null) {
      setFocusPoint({ lat: point.lat, lng: point.lng })
    }
  }

  // "Yes" on the pickup-point popup — commit the choice to the form and close.
  const confirmPendingPoint = (): void => {
    const point = pendingPoint
    setPendingPoint(null)
    if (!point) return
    if (point.kind === 'zone') {
      onContactChange('pickupArea', point.name || point.address)
      onContactChange('location', '')
      // Keep coordinates so the blue pin shows the traveller's pickup spot.
      onContactChange('pickupLat', point.lat)
      onContactChange('pickupLng', point.lng)
    } else {
      onContactChange('pickupArea', '')
      onContactChange('location', addressPreview || point.address || point.name)
      onContactChange('pickupLat', point.lat)
      onContactChange('pickupLng', point.lng)
    }
    onClose()
  }

  // Picked a Geoapify search result: pin it on the map and treat it as the
  // pickup address (committed to the form on Confirm). The search box is
  // cleared — the selection lives in the left-panel "Your location" row.
  const selectSearchResult = (suggestion: LocationSuggestion): void => {
    // A searched address outside the supplier's pickup zone is still allowed —
    // the traveller is cautioned to pick an in-zone location before the tour
    // date, but the choice is committed so they can proceed.
    const outOfZone =
      suggestion.latitude != null &&
      suggestion.longitude != null &&
      !isInPickupArea(suggestion.latitude, suggestion.longitude)
    setSearchOutOfRange(outOfZone)
    // Only surface the "within the pickup zone" confirmation when the tour
    // actually has a geofenced zone the address could be inside.
    setSearchInZone(!outOfZone && geofenced)
    setSelectedId(null)
    setSearchQuery('')
    setSearchOpen(false)
    setPasteOpen(false)
    setSearchHighlight(-1)
    setSearchCommitted(true)
    resetGoogleSearch()
    setDragPreview(null)
    setDragAddress('')
    if (suggestion.latitude != null && suggestion.longitude != null) {
      // Pin the location on the map — the red × ("not included") pin when out
      // of zone — so the traveller sees exactly where it falls.
      setSearchMarker({ lat: suggestion.latitude, lng: suggestion.longitude })
      setAddressPreview(suggestion.formatted)
    } else {
      setSearchMarker(null)
      setAddressPreview(suggestion.formatted)
    }
  }

  // "Place Pin" from a pasted Google Maps link: apply the parsed coordinates
  // exactly like a search suggestion (pin + zone verdict on the map), with the
  // reverse-geocoded label (or place name inside the link) as its address.
  const applyPastedLocation = (location: PastedPinLocation): void => {
    selectSearchResult({
      formatted: location.label,
      latitude: location.lat,
      longitude: location.lng,
      city: '',
      country: '',
      region: '',
    })
  }

  const resetGoogleSearch = (): void => {
    setGoogleState('idle')
    setGoogleResults([])
    setGoogleSource(null)
    setGoogleNote(null)
  }

  // "Can't find your location? Search Google Maps" — a SerpApi-backed search
  // for Ghana places, run only on explicit request (each search can spend a
  // limited SerpApi credit). One search per click; results are cached.
  const runGoogleSearch = async (): Promise<void> => {
    const q = searchQuery.trim()
    if (q.length < 3 || googleState === 'loading') return
    setGoogleState('loading')
    setGoogleSource(null)
    setGoogleNote(null)
    let { status, results: places } = await searchGhanaLocations(q, googleSearchOrigin)
    let source: 'google' | 'fallback' = 'google'
    if (status === 'quota' || status === 'unavailable') {
      const fallback = await searchFallbackLocations(q)
      if (fallback.status === 'ok') {
        status = 'ok'
        places = fallback.results
        source = 'fallback'
      }
    }
    if (status === 'ok') {
      setGoogleResults(places)
      setGoogleSource(source)
      setGoogleState('done')
      return
    }
    setGoogleResults([])
    if (status === 'empty') {
      setGoogleState('done')
      setGoogleNote('No matching places found on Google Maps.')
      return
    }
    if (status === 'not_configured') {
      // No server key configured — hide the option entirely.
      setGoogleState('off')
      return
    }
    setGoogleState('error')
    setGoogleNote(
      status === 'quota'
        ? 'Google Maps search is temporarily unavailable. Paste a Google Maps link or pin your location on the map instead.'
        : 'Couldn’t reach Google Maps. Please try again.',
    )
  }

  // A chosen Google Maps place applies exactly like a search suggestion — its
  // exact coordinates pin on the map and the existing zone verdict runs. The
  // label is the place's Google Maps title.
  const commitGooglePlace = (place: GhanaMapPlace): void => {
    selectSearchResult({
      formatted: place.title,
      latitude: place.lat,
      longitude: place.lng,
      city: '',
      country: 'Ghana',
      region: '',
    })
  }

  // Manual fallback: commit exactly what the traveller typed (no coords → no pin).
  const commitSearchManual = (value: string): void => {
    const v = value.trim()
    setSelectedId(null)
    setSearchMarker(null)
    setSearchCommitted(true)
    setSearchQuery('')
    setSearchOpen(false)
    setPasteOpen(false)
    setSearchHighlight(-1)
    resetGoogleSearch()
    setSearchOutOfRange(false)
    setSearchInZone(false)
    setDragPreview(null)
    setDragAddress('')
    setAddressPreview(v)
  }

  const handleSearchInput = (v: string): void => {
    setSearchQuery(v)
    setSearchHighlight(-1)
    setPasteOpen(false)
    resetGoogleSearch()
    // Editing the text invalidates the previously pinned search result.
    setSearchMarker(null)
    setSearchCommitted(false)
    setSearchOutOfRange(false)
    setSearchInZone(false)
    setDragPreview(null)
    setDragAddress('')
    if (v.trim().length >= 3) {
      search(v)
      setSearchOpen(true)
    } else {
      clear()
      setSearchOpen(false)
    }
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent): void => {
    if (!searchOpen) {
      if (e.key === 'Enter' && searchQuery.trim().length >= 3) {
        e.preventDefault()
        commitSearchManual(searchQuery)
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown':
        if (visibleResults.length === 0) break
        e.preventDefault()
        setSearchHighlight((prev) => (prev < visibleResults.length - 1 ? prev + 1 : 0))
        break
      case 'ArrowUp':
        if (visibleResults.length === 0) break
        e.preventDefault()
        setSearchHighlight((prev) => (prev > 0 ? prev - 1 : visibleResults.length - 1))
        break
      case 'Enter':
        e.preventDefault()
        if (visibleResults.length > 0 && searchHighlight >= 0) {
          selectSearchResult(visibleResults[searchHighlight])
        } else if (searchQuery.trim().length >= 2) {
          commitSearchManual(searchQuery)
        }
        break
      case 'Escape':
        setSearchOpen(false)
        setPasteOpen(false)
        setSearchHighlight(-1)
        break
      default:
        break
    }
  }

  // Close the search dropdown on outside click.
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
        setPasteOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleClearSearch = (): void => {
    setSearchQuery('')
    setSearchOpen(false)
    setSearchHighlight(-1)
    setSearchMarker(null)
    setSearchCommitted(false)
    setSearchOutOfRange(false)
    setSearchInZone(false)
    setDragPreview(null)
    setDragAddress('')
    resetGoogleSearch()
    clear()
  }

  // Blue pin dragged on the map → hold the spot and ask for confirmation.
  // Drops outside the supplier's pickup zone are allowed but cautioned.
  const handleDragEnd = (lat: number, lng: number): void => {
    setDragPreview({ lat, lng })
    setDragAddress('')
    setDragOutOfRange(!isInPickupArea(lat, lng))
    // A fresh drag supersedes any previous searched-location caution.
    setSearchOutOfRange(false)
    setSearchInZone(false)
    void reverseGeocode(lat, lng).then((r) => {
      setDragAddress(r?.formatted ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`)
    })
  }

  // Traveller confirmed the dragged spot — it becomes their pickup location
  // and shows up in the left panel (blue "Your location" row). The search box
  // is cleared — the selection lives in the left panel.
  const confirmDrag = (): void => {
    if (!dragPreview) return
    const label = dragAddress || `${dragPreview.lat.toFixed(5)}, ${dragPreview.lng.toFixed(5)}`
    setSearchMarker(dragPreview)
    setSearchCommitted(true)
    setSelectedId(null)
    setSearchQuery('')
    setAddressPreview(label)
    // Keep the out-of-zone caution visible after confirming — the traveller may
    // proceed, but is reminded to pick an in-zone location before the tour.
    setSearchOutOfRange(dragOutOfRange)
    setSearchInZone(!dragOutOfRange && geofenced)
    setDragPreview(null)
    setDragAddress('')
    setDragOutOfRange(false)
    setSearchOpen(false)
  }

  // Traveller cancelled the drag — the pin reverts to the previous marker.
  const cancelDrag = (): void => {
    setDragPreview(null)
    setDragAddress('')
    setDragOutOfRange(false)
  }

  const handlePinClick = (label: string): void => {
    const point = allPoints.find((p) => p.name === label || p.address === label)
    if (point && point.kind !== 'meeting') selectPoint(point)
  }

  const handleConfirm = (): void => {
    const selected = allPoints.find((p) => p.id === selectedId)
    if (selected && selected.kind === 'zone') {
      onContactChange('pickupArea', selected.name || selected.address)
      onContactChange('location', '')
      // Keep coordinates so the blue pin shows the traveller's pickup spot.
      onContactChange('pickupLat', selected.lat)
      onContactChange('pickupLng', selected.lng)
    } else if (selected) {
      onContactChange('pickupArea', '')
      onContactChange('location', addressPreview || selected.address || selected.name)
      onContactChange('pickupLat', selected.lat)
      onContactChange('pickupLng', selected.lng)
    } else if (searchCommitted) {
      // A Geoapify search result — exact address (+ coordinates when pinned).
      onContactChange('pickupArea', '')
      onContactChange('location', addressPreview || searchQuery)
      onContactChange('pickupLat', searchMarker ? searchMarker.lat : null)
      onContactChange('pickupLng', searchMarker ? searchMarker.lng : null)
    }
    onClose()
  }

  // "Select" in the footer. Multi-pickup tours show the confirmation popup
  // ("is this your pickup point?") and only commit the choice when the
  // traveller says yes; every other tour writes the selection straight to
  // the form and closes.
  const handleSelect = (): void => {
    const selected = allPoints.find((p) => p.id === selectedId)
    if (multiplePickups && selected) {
      setPendingPoint(selected)
      return
    }
    handleConfirm()
  }

  const handlePickupLater = (): void => {
    onContactChange('pickupLater', true)
    onContactChange('location', '')
    onContactChange('pickupArea', '')
    onContactChange('pickupLat', null)
    onContactChange('pickupLng', null)
    onClose()
  }

  const selected = allPoints.find((p) => p.id === selectedId) || null
  /** A selected pickup POINT is already marked by its highlighted green pin —
      no blue user pin on top of it, and no blue "Your pickup location" legend
      entry (the "Selected pickup point" entry takes over). */
  const pointSelected = selected != null && selected.kind === 'point'
  const selectedPinLabel = pointSelected ? selected.name || selected.address || '' : null
  /** Coordinate + label of the selected pickup point — lets the map highlight
      the green-with-tick pin even if the label strings drift. */
  const selectedPin = useMemo<{ lat: number; lng: number; label?: string } | null>(() => {
    if (!pointSelected || selected == null || selected.lat == null || selected.lng == null) return null
    return { lat: selected.lat, lng: selected.lng, label: selectedPinLabel ?? undefined }
  }, [pointSelected, selected, selectedPinLabel])
  const canConfirm = !!selected || searchCommitted

  // The directions DESTINATION — the selected pickup point on MULTI-pickup
  // tours only (single-point tours keep the modal free of directions).
  const directionsDestination = useMemo(() => {
    if (!multiplePickups) return null
    const sel = allPoints.find((p) => p.id === selectedId)
    if (sel && sel.lat != null && sel.lng != null) {
      return { lat: sel.lat, lng: sel.lng, label: pointDisplayName(sel) }
    }
    return null
  }, [multiplePickups, allPoints, selectedId])

  // Highlights the traveller's selection in the left list — either picked live
  // in this session, or the previously confirmed location seeded from the
  // form on open ("Show on map" reflects the chosen spot).
  const isRowSelected = (p: ResolvedTourPoint): boolean => p.id === selectedId

  const group = (label: string, icon: 'car' | 'pin', items: ResolvedTourPoint[]) =>
    items.length > 0 ? (
      <div className="space-y-1.5">
        <p className="flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {icon === 'car' ? <Car className="size-3" /> : <MapPin className="size-3" />}
          {label}
          <span className="font-semibold text-slate-300">({items.length})</span>
        </p>
        <ul className="space-y-1">
          {items.map((p) => {
            const sel = isRowSelected(p)
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => selectPoint(p)}
                  aria-pressed={sel}
                  className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    sel
                      ? 'border-[#179237] bg-[#179237]/5 ring-1 ring-[#179237]/40'
                      : 'border-slate-200 bg-white hover:border-[#179237]/50'
                  }`}
                >
                  <span
                    className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border ${
                      sel ? 'border-[#179237] bg-[#179237] text-white' : 'border-slate-300 text-transparent'
                    }`}
                  >
                    <Check className="size-2.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-semibold ${sel ? 'text-[#179237]' : 'text-slate-800'}`}>
                      {pointDisplayName(p)}
                    </span>
                    {p.address && p.address !== p.name && (
                      <span className="block truncate text-xs text-slate-500">{p.address}</span>
                    )}
                    {p.unresolved && (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                        <RefreshCw className="size-3" /> Exact location pending
                      </span>
                    )}
                  </span>
                  {p.time && (
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      pickup {compactTime(p.time)}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    ) : null

  return (
    <motion.div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 p-0 sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="relative flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:max-w-4xl sm:rounded-2xl"
        initial={{ opacity: 0, y: -48 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -32 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Choose your pickup"
      >
        {/* Header — pinned above the scrollable body so the close button is
            always reachable, including on short mobile screens. */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-emerald-50 text-[#179237]">
              <MapPin className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-slate-900">Choose your pickup</h3>
              <p className="text-xs text-slate-400">
                {multiplePickups
                  ? 'Tap a pin or a location to select it.'
                  : 'Search your hotel or location, or choose from the list.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close pickup selector"
          >
            <X size={18} />
          </button>
        </div>

        {/* Multi-pickup tours: no free address search — choose from the
            listed pickup locations only. */}
        {multiplePickups ? (
          <div className="shrink-0 border-b border-slate-100 px-5 py-3">
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#179237]" />
              These are the available pickup locations — please choose from those options only.
            </p>
          </div>
        ) : (
        /* Search — full-width, right under the title. The dropdown overlays
            the content below (it is NOT inside the scrollable body, so it is
            never clipped and no scrollbar gutter shows beside it). */
        <div ref={searchRef} className="relative shrink-0 border-b border-slate-100 sm:px-5 sm:py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-slate-400 sm:left-3.5 sm:size-4" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchInput(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search your hotel or location"
              className="h-12 w-full border-0 bg-white pl-11 pr-11 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-0 sm:h-auto sm:rounded-xl sm:border sm:border-slate-200 sm:py-2.5 sm:pl-10 sm:pr-9 sm:text-sm sm:shadow-sm sm:focus:border-[#179237] sm:focus:ring-2 sm:focus:ring-[#179237]/15"
              aria-expanded={searchOpen}
              aria-autocomplete="list"
              aria-controls={searchOpen ? 'pickup-search-listbox' : undefined}
              aria-activedescendant={searchHighlight >= 0 ? `pickup-search-option-${searchHighlight}` : undefined}
            />
            {searching ? (
              <Loader2 className="absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin text-[#179237] sm:right-3" />
            ) : searchQuery ? (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 sm:right-2.5"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>

          {searchOpen && (
            pasteOpen ? (
              <PasteMapsLinkPanel
                className="absolute inset-x-0 top-full z-50 sm:inset-x-5 sm:mt-1"
                onApply={applyPastedLocation}
              />
            ) : (
            <div className="absolute inset-x-0 top-full z-50 max-h-[70dvh] overflow-hidden border-y border-slate-200 bg-white shadow-lg shadow-slate-200/60 sm:inset-x-5 sm:mt-1 sm:max-h-none sm:rounded-xl sm:border">
              <ul
                id="pickup-search-listbox"
                role="listbox"
                className="scrollbar-hide max-h-60 overflow-y-auto py-1"
              >
              {!searching && !searchError && searchQuery.trim().length === 0 && (
                <li className="px-4 py-3 text-xs text-slate-400">
                  Type a hotel, address, or landmark to search.
                </li>
              )}
              {searching && (
                <li className="flex items-center gap-2 px-4 py-3 text-sm text-slate-500">
                  <Loader2 size={14} className="animate-spin text-[#179237]" />
                  Searching locations…
                </li>
              )}
              {!searching && searchError && (
                <li className="px-4 py-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-rose-600">Could not load location suggestions.</p>
                      <p className="mt-0.5 text-xs text-slate-400">You can still type a location manually.</p>
                    </div>
                    <button
                      type="button"
                      onClick={retry}
                      className="flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                    >
                      <RefreshCw size={12} />
                      Retry
                    </button>
                  </div>
                </li>
              )}
              {!searching &&
                visibleResults.map((r, index) => (
                  <li
                    key={`${r.source}-${index}`}
                    id={`pickup-search-option-${index}`}
                    role="option"
                    aria-selected={index === searchHighlight}
                    onClick={() => selectSearchResult(r)}
                    onMouseEnter={() => setSearchHighlight(index)}
                    onMouseDown={(e) => e.preventDefault()}
                    className={`cursor-pointer px-4 py-2.5 text-sm ${
                      index === searchHighlight ? 'bg-emerald-50 text-emerald-900' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <MapPin size={14} className="mt-0.5 shrink-0 text-slate-400" />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{r.formatted}</div>
                        {[r.city, r.region, r.country].filter(Boolean).length > 0 && (
                          <div className="truncate text-xs text-slate-400">
                            {[r.city, r.region, r.country].filter(Boolean).join(', ')}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              {/* Google Maps fallback (SerpApi) — offered when the regular
                  autocomplete found nothing: one explicit, credit-cached search
                  for the typed place, hard-filtered to Ghana. */}
              {googleState === 'loading' && (
                <li className="flex items-center gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
                  <Loader2 size={14} className="animate-spin text-[#179237]" />
                  Searching Google Maps…
                </li>
              )}
              {googleState === 'done' && googleResults.length > 0 && (
                <>
                  <li className="border-t border-slate-100 px-4 pb-1 pt-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {googleSource === 'fallback' ? 'Other location results · Ghana' : 'Google Maps · Ghana'}
                  </li>
                  {googleResults.map((place, index) => (
                    <li
                      key={place.placeId || `${place.title}-${index}`}
                      id={`pickup-google-option-${index}`}
                      role="option"
                      aria-selected={false}
                      onClick={() => commitGooglePlace(place)}
                      onMouseDown={(e) => e.preventDefault()}
                      className="cursor-pointer px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <div className="flex items-start gap-2.5">
                        <MapPin size={14} className="mt-0.5 shrink-0 text-[#179237]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{place.title}</div>
                          {place.address && <div className="truncate text-xs text-slate-400">{place.address}</div>}
                        </div>
                        <span className="shrink-0 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600">
                          {googleSource === 'fallback' ? 'Location' : 'Google Maps'}
                        </span>
                      </div>
                    </li>
                  ))}
                </>
              )}
              {googleState === 'done' && googleResults.length === 0 && googleNote && (
                <li className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">{googleNote}</li>
              )}
              {googleState === 'error' && googleNote && (
                <li className="border-t border-slate-100 px-4 py-3">
                  <p className="text-xs leading-relaxed text-slate-500">{googleNote}</p>
                  <button
                    type="button"
                    onClick={() => void runGoogleSearch()}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#179237] hover:underline"
                  >
                    <RefreshCw size={11} />
                    Try again
                  </button>
                </li>
              )}
              {!searching && searchQuery.trim().length >= 3 && (
                <li
                  role="option"
                  aria-selected={searchHighlight === visibleResults.length}
                  onClick={() => commitSearchManual(searchQuery)}
                  onMouseEnter={() => setSearchHighlight(visibleResults.length)}
                  onMouseDown={(e) => e.preventDefault()}
                  className={`cursor-pointer border-t border-slate-100 px-4 py-3 text-sm ${
                    searchHighlight === visibleResults.length ? 'bg-emerald-50 text-emerald-900' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <Pencil size={14} className="mt-0.5 shrink-0 text-slate-400" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">Use “{searchQuery.trim()}” as your pickup location</div>
                      <div className="mt-0.5 text-xs text-slate-400">Not in the list? We’ll use exactly what you typed.</div>
                    </div>
                  </div>
                </li>
              )}
              </ul>
              <LocationFallbackActions
                query={searchQuery}
                showSearch={
                  googleState === 'idle' &&
                  !searching &&
                  !hasRelevantLocationSuggestion(searchQuery, visibleResults) &&
                  searchQuery.trim().length >= 3
                }
                onSearch={() => void runGoogleSearch()}
                onPaste={() => {
                  setPasteOpen(true)
                  setSearchHighlight(-1)
                }}
              />
            </div>
            )
          )}

          {/* Out-of-zone caution for the searched address — the choice is
              allowed, but the traveller is reminded to pick an in-zone spot. */}
          {searchOutOfRange && (
            <div className="mt-2 rounded-xl border border-amber-200/70 bg-amber-50/60 px-3.5 py-2.5">
              <p className="flex items-start gap-1.5 text-sm font-medium leading-relaxed text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                Your selected location is outside the pickup zone. You can still continue, but please choose an in-zone pickup location before your tour date.
              </p>
              <label className="mt-2 flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  onChange={() => handlePickupLater()}
                  className="mt-0.5 size-4 shrink-0 rounded border-slate-300 bg-white text-[#179237] accent-[#179237] [color-scheme:light] focus:ring-[#179237]/20"
                />
                <span className="text-sm font-medium text-slate-700">Choose a pickup location later instead</span>
              </label>
            </div>
          )}
        </div>
        )}

        {/* Body — on mobile the map owns the whole height and the list
            overlays it as a collapsible top sheet (never obstructing the
            map); on desktop the list is a static left column and the body may
            scroll when content exceeds the modal. */}
        <div className="scrollbar-hide relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:flex-row md:overflow-y-auto">
          {/* Mobile-only: reopen the pickup list — a button pinned under the
              modal header (hidden only while the top sheet is open or a
              dragged pin waits for confirmation — it stays visible after a
              pickup point is selected so the list can be reopened). */}
          {!listOpen && !dragPreview && (
            <button
              type="button"
              onClick={() => setListOpen(true)}
              className="flex shrink-0 items-center justify-between gap-1.5 border-b border-slate-100 bg-white px-4 py-2.5 text-xs font-semibold text-[#179237] md:hidden"
            >
              <span className="flex items-center gap-1.5">
                <List className="size-3.5" />
                Pickup locations ({selectable.length})
              </span>
              <ChevronDown className="size-3.5" />
            </button>
          )}
          {/* List panel — desktop: static left column; mobile: top sheet
              sliding down over the map (collapsed by default). */}
          <div
            className={`absolute inset-x-0 top-0 z-20 flex max-h-[60vh] flex-col overflow-hidden rounded-b-2xl border-b border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.18)] transition-transform duration-300 ease-out ${
              listOpen ? 'translate-y-0' : '-translate-y-full'
            } md:static md:z-auto md:max-h-none md:w-80 md:shrink-0 md:translate-y-0 md:rounded-none md:border-b-0 md:border-r md:border-slate-100 md:bg-transparent md:shadow-none`}
          >
            {/* Mobile-only sheet handle — collapses the sheet back over the map. */}
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 md:hidden">
              <button
                type="button"
                onClick={() => setListOpen(false)}
                aria-label="Hide pickup locations"
                className="flex w-full items-center justify-between py-1"
              >
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <List className="size-3.5" /> Pickup locations ({selectable.length})
                </span>
                <ChevronDown className="size-4 rotate-180 text-slate-400" />
              </button>
            </div>
            {/* Scrollable list — scrollbar hidden so the panel stays clean. */}
            <div className="scrollbar-hide min-h-0 flex-1 space-y-4 overflow-y-auto p-4 pt-2 md:p-5 md:pt-2">
            {selectable.length === 0 && meetingPoint && (
              <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                This is a meeting-point tour — travellers go to{' '}
                <strong className="font-semibold text-slate-700">
                  {meetingPoint.name || meetingPoint.address || 'the meeting point'}
                </strong>{' '}
                themselves.
              </p>
            )}
            {/* Searched/pinned location — mirrors the map pin, amber when the
                address falls outside the supplier's pickup zone. */}
            {searchCommitted && (
              <div className="space-y-1.5">
                <p
                  className={`flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider ${
                    searchOutOfRange ? 'text-amber-600' : 'text-blue-600'
                  }`}
                >
                  <MapPin className="size-3" /> Your location
                </p>
                <ul className="space-y-1">
                  <li>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={true}
                      data-tone={searchOutOfRange ? 'warning' : 'selected'}
                      onClick={() => selectSearchResult({ formatted: addressPreview || searchQuery, latitude: searchMarker?.lat ?? null, longitude: searchMarker?.lng ?? null, city: '', country: '', region: '' })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          selectSearchResult({ formatted: addressPreview || searchQuery, latitude: searchMarker?.lat ?? null, longitude: searchMarker?.lng ?? null, city: '', country: '', region: '' })
                        }
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left ring-1 ${
                        searchOutOfRange
                          ? 'border-amber-300 bg-amber-50 ring-amber-400/40'
                          : 'border-blue-300 bg-blue-50 ring-blue-400/40'
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border text-white ${
                          searchOutOfRange ? 'border-amber-500 bg-amber-500' : 'border-blue-500 bg-blue-500'
                        }`}
                      >
                        {searchOutOfRange ? <AlertTriangle className="size-2.5" /> : <Check className="size-2.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-semibold ${
                            searchOutOfRange ? 'text-amber-900' : 'text-blue-800'
                          }`}
                        >
                          {searchQuery || addressPreview}
                        </span>
                        {searchMarker && (
                          <span
                            className={`block truncate font-mono text-[10px] ${
                              searchOutOfRange ? 'text-amber-600/80' : 'text-blue-500/80'
                            }`}
                          >
                            {searchMarker.lat.toFixed(5)}, {searchMarker.lng.toFixed(5)}
                          </span>
                        )}
                        {searchOutOfRange && (
                          <span className="mt-0.5 block text-[11px] font-semibold text-amber-700">
                            Outside pickup zone
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleClearSearch()
                        }}
                        aria-label="Remove your location"
                        className={`shrink-0 rounded p-1 transition-colors ${
                          searchOutOfRange
                            ? 'text-amber-500 hover:bg-amber-100 hover:text-amber-700'
                            : 'text-blue-400 hover:bg-blue-100 hover:text-blue-600'
                        }`}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </li>
                </ul>
                {searchInZone && (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-emerald-200/60 bg-emerald-50/60 px-3 py-2 text-sm font-medium leading-relaxed text-emerald-800">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#179237]" />
                    Great, your location is within the pickup zone.
                  </p>
                )}
              </div>
            )}
            {group(zones.length > 0 ? 'Pickup zones' : 'Pickup points', 'car', zones)}
            {group('Pickup points', 'pin', spots)}
            {meetingPoint && (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/40 px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <Compass className="size-3" /> Meeting point
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">{pointDisplayName(meetingPoint)}</p>
                {meetingPoint.address && meetingPoint.address !== meetingPoint.name && (
                  <p className="truncate text-xs text-slate-500">{meetingPoint.address}</p>
                )}
              </div>
            )}
            {tour.pickupDescription && (
              <p className="px-1 text-xs leading-relaxed text-slate-400">{tour.pickupDescription}</p>
            )}
            </div>
          </div>

          {/* Map panel — min-w-0 so the row layout never overflows sideways.
              On mobile it fills the whole body height (the list sheet drops
              over it from the top); on desktop it keeps the fixed tall
              height. */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-slate-50/60">
            <div className="relative min-h-0 flex-1 md:min-h-[560px] md:p-4">
              {loading ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-400">
                  <Loader2 className="size-4 animate-spin" />
                  Loading pickup locations…
                </div>
              ) : mapTour ? (
                <MapErrorBoundary>
                <LocationMap
                  tour={mapTour as PickupZoneMapTour}
                  mapHeight="h-full md:h-[560px]"
                  userMarker={
                    dragPreview
                      ? { lat: dragPreview.lat, lng: dragPreview.lng }
                      : searchMarker
                        ? { lat: searchMarker.lat, lng: searchMarker.lng }
                        : pointSelected
                          ? null
                          : selected && selected.lat != null && selected.lng != null
                            ? { lat: selected.lat, lng: selected.lng }
                            : multiplePickups
                              ? null
                              : { lat: contact.pickupLat, lng: contact.pickupLng }
                  }
                  userOutOfRange={mapUserOutOfRange}
                  userChosen={!!(searchMarker || (selected && !pointSelected && selected.lat != null && selected.lng != null) || (contact.pickupLat != null && !pointSelected))}
                  selectedPin={selectedPin}
                  selectedPinLabel={selectedPinLabel}
                  suppressDraggablePin={multiplePickups}
                  focusPoint={focusPoint}
                  onUserPointChange={(lat, lng) => handleDragEnd(lat, lng)}
                  onPinClick={handlePinClick}
                />
                </MapErrorBoundary>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No pickup locations configured.
                </div>
              )}

              {/* Dragged blue pin → confirm before committing the location.
                  Drops outside the supplier's pickup zone show an amber
                  caution but can still be confirmed. */}
              {dragPreview && (
                <div className="pointer-events-none absolute inset-x-0 bottom-2 z-40 flex justify-center px-3">
                  <div
                    className={`pointer-events-auto w-full max-w-sm rounded-xl border bg-white/95 p-3 shadow-lg backdrop-blur-sm ${
                      dragOutOfRange ? 'border-amber-200 shadow-amber-900/10' : 'border-blue-200 shadow-blue-900/10'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-800">Use this as your pickup location?</p>
                    {dragOutOfRange ? (
                      <div>
                        <p className="mt-1.5 flex items-start gap-1.5 text-sm font-medium leading-relaxed text-amber-800">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                          Your selected location is outside the pickup zone. You can still continue, but please choose an in-zone pickup location before your tour date.
                        </p>
                        <label className="mt-2 flex cursor-pointer items-start gap-2">
                          <input
                            type="checkbox"
                            onChange={() => handlePickupLater()}
                            className="mt-0.5 size-4 shrink-0 rounded border-slate-300 bg-white text-[#179237] accent-[#179237] [color-scheme:light] focus:ring-[#179237]/20"
                          />
                          <span className="text-sm font-medium text-slate-700">Choose a pickup location later instead</span>
                        </label>
                      </div>
                    ) : (
                      <div>
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium break-words text-blue-700">
                          {dragAddress ? (
                            <>
                              <MapPin className="size-3.5 shrink-0" />
                              {dragAddress}
                            </>
                          ) : (
                            <>
                              <Loader2 className="size-3.5 shrink-0 animate-spin" />
                              Looking up address…
                            </>
                          )}
                        </p>
                        {geofenced && (
                          <p className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-emerald-200/60 bg-emerald-50/60 px-2.5 py-1.5 text-xs font-medium leading-relaxed text-emerald-800">
                            <Check className="mt-0.5 size-3.5 shrink-0 text-[#179237]" />
                            Great, your location is within the pickup zone.
                          </p>
                        )}
                      </div>
                    )}
                    <div className="mt-2.5 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelDrag}
                        aria-label="Cancel dragged location"
                        className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={confirmDrag}
                        aria-label="Confirm dragged location"
                        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors ${
                          dragOutOfRange
                            ? 'bg-amber-500 hover:bg-amber-600'
                            : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        <Check className="size-3.5" />
                        Confirm
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Selection preview */}
            {searchMarker && !selected && !searchOutOfRange && (
              <div className="flex items-start gap-2 border-t border-slate-100 bg-emerald-50/50 px-4 py-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-[#179237]" />
                <div className="min-w-0 flex-1 text-xs text-emerald-900">
                  <p className="font-semibold">{searchQuery || addressPreview}</p>
                  {addressPreview && (
                    <p className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-emerald-700/70">
                      <MapPin className="size-3" />
                      {searchMarker.lat.toFixed(5)}, {searchMarker.lng.toFixed(5)}
                    </p>
                  )}
                </div>
              </div>
            )}
            {selected && selected.lat != null && selected.lng != null && (
              <div className="flex items-start gap-2 border-t border-slate-100 bg-emerald-50/50 px-4 py-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-[#179237]" />
                <div className="min-w-0 flex-1 text-xs text-emerald-900">
                  <p className="font-semibold">{pointDisplayName(selected)}</p>
                  {addressPreview && addressPreview !== pointDisplayName(selected) ? (
                    <p className="truncate text-emerald-700">{addressPreview}</p>
                  ) : (
                    <p className="mt-0.5 font-mono text-[10px] text-emerald-700/70">
                      {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Directions to the chosen pickup point (multi-pickup tours) —
                Google/Apple Maps deep-links to the selection. */}
            {directionsDestination && <DirectionsPanel destination={directionsDestination} />}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5">
          <button
            type="button"
            onClick={handlePickupLater}
            className="text-sm font-medium text-slate-500 underline underline-offset-2 transition-colors hover:text-slate-700"
          >
            Choose pickup location later
          </button>
          <motion.button
            type="button"
            onClick={handleSelect}
            disabled={!canConfirm}
            whileTap={{ scale: canConfirm ? 0.97 : 1 }}
            className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold shadow-sm transition ${
              canConfirm
                ? 'bg-emerald-600 text-white hover:brightness-110 cursor-pointer'
                : 'cursor-not-allowed bg-slate-200 text-white'
            }`}
          >
            <Check className="size-4" />
            Select
          </motion.button>
        </div>

        {/* Pickup-point confirmation popup (multi-pickup tours) — the choice
            only lands on the booking form after the traveller says yes. */}
        {pendingPoint && (
          <motion.div
            className="absolute inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPendingPoint(null)}
          >
            <motion.div
              className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-5 shadow-2xl"
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-[#179237]">
                  <MapPin className="size-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">Do you want this to be your pickup point?</p>
                  {/* Full tooltip label (name || address), never truncated. */}
                  <p className="mt-1 text-sm font-medium break-words text-emerald-700">{pointDisplayName(pendingPoint)}</p>
                  {pendingPoint.address && pendingPoint.address !== pendingPoint.name && (
                    <p className="mt-0.5 text-xs leading-relaxed break-words text-slate-500">{pendingPoint.address}</p>
                  )}
                  {pendingPoint.time && (
                    <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      <Clock className="size-3" />
                      Pickup {compactTime(pendingPoint.time)}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingPoint(null)}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={confirmPendingPoint}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                >
                  <Check className="size-4" />
                  Yes, this is it
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  )
}
