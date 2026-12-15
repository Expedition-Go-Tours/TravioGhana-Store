import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Car, ExternalLink, MapPin, Navigation, Plane, Star } from 'lucide-react'
import type { StayNearby } from '../../lib/stayDetail'
import type { StayDetailView } from '../../lib/stayDetailView'
import { googleMapsUrlForStay, useStayMapPlace } from './useStayMapPlace'
import './StayLocation.css'

// MapLibre and the shared map utilities are a large chunk. Load them only when
// the location section approaches the viewport so the property page can render
// without waiting on the map bundle.
const StayLocationMap = lazy(() => import('./StayLocationMap'))

export default function StayLocation({
  view,
  nearby,
}: {
  view: StayDetailView
  nearby: StayNearby
}) {
  const location = view.location
  const hasCoordinates = location.lat !== null && location.lng !== null
  const sectionRef = useRef<HTMLElement>(null)
  const [mapActive, setMapActive] = useState(
    () => typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    if (mapActive) return
    const element = sectionRef.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect()
          setMapActive(true)
        }
      },
      { rootMargin: '400px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [mapActive])

  const { query: mapQuery, place: mapPlace } = useStayMapPlace(
    view,
    mapActive && hasCoordinates,
  )
  const mapLat = mapPlace?.lat ?? location.lat
  const mapLng = mapPlace?.lng ?? location.lng
  const googleMapsUrl = googleMapsUrlForStay(
    mapPlace,
    mapQuery,
    location.lat,
    location.lng,
  )
  const mapFallback = (
    <div className="sd-location-map-placeholder" role="status">
      <MapPin size={24} aria-hidden="true" />
      <span>Loading map…</span>
    </div>
  )

  return (
    <section
      ref={sectionRef}
      className="sd-location"
      id="stay-location"
      aria-labelledby="stay-location-title"
    >
      <div className="sd-location-heading">
        <div>
          <h2 id="stay-location-title">Location &amp; surroundings</h2>
          <p>
            {location.source === 'Booking.com'
              ? 'Address and location details are live from Booking.com.'
              : 'Location details are curated by Travio Ghana.'}
          </p>
        </div>
        {googleMapsUrl && (
          <a className="sd-text-link" href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
            Open map
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="sd-location-grid">
        <div className="sd-location-left">
          {mapLat !== null && mapLng !== null && googleMapsUrl ? (
            mapActive ? (
              <Suspense fallback={mapFallback}>
                <StayLocationMap
                  lat={mapLat}
                  lng={mapLng}
                  label={view.stay.name}
                  googleMapsUrl={googleMapsUrl}
                  active={mapActive}
                />
              </Suspense>
            ) : (
              mapFallback
            )
          ) : (
            <div className="sd-location-map-placeholder">
              <MapPin size={24} aria-hidden="true" />
              <span>Map coordinates are confirmed by the property.</span>
            </div>
          )}

          <div className="sd-location-address">
            <div className="sd-location-address-row">
              <span className="sd-location-icon" aria-hidden="true">
                <MapPin size={17} />
              </span>
              <div>
                <b>{location.address}</b>
                <span>
                  {location.source === 'Booking.com'
                    ? 'Live address from Booking.com'
                    : 'Curated property location'}
                </span>
              </div>
            </div>

            <div className="sd-location-facts">
              {location.distance && (
                <span>
                  <Navigation size={14} aria-hidden="true" />
                  {location.distance}
                </span>
              )}
              {location.locationRating !== null && (
                <span>
                  <Star size={14} aria-hidden="true" />
                  {location.locationRating.toFixed(1)}/10 location score
                </span>
              )}
              {location.publicTransport && (
                <span>
                  <Car size={14} aria-hidden="true" />
                  {location.publicTransport}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="sd-location-right">
          <div className="sd-nearby-group">
            <h3>
              <MapPin size={18} aria-hidden="true" />
              What&apos;s nearby
            </h3>
            <ul>
              {nearby.landmarks.map((item) => (
                <li key={item.name}>
                  <span>{item.name}</span>
                  <b>{item.distance}</b>
                </li>
              ))}
            </ul>
          </div>

          <div className="sd-nearby-group">
            <h3>
              <Plane size={18} aria-hidden="true" />
              Closest airport
            </h3>
            <ul>
              <li>
                <span>{nearby.airport.name}</span>
                <b>{nearby.airport.distance}</b>
              </li>
            </ul>
          </div>

          <div className="sd-nearby-group">
            <h3>
              <Car size={18} aria-hidden="true" />
              Getting around
            </h3>
            <p>{nearby.transport}</p>
          </div>

          <p className="sd-location-note">{nearby.note}</p>
        </div>
      </div>
    </section>
  )
}
