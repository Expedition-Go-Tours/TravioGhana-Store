import { Car, ExternalLink, MapPin, Navigation, Plane, Star } from 'lucide-react'
import type { StayNearby } from '../../lib/stayDetail'
import type { StayDetailView } from '../../lib/stayDetailView'
import StayLocationMap from './StayLocationMap'
import './StayLocation.css'

export default function StayLocation({
  view,
  nearby,
}: {
  view: StayDetailView
  nearby: StayNearby
}) {
  const location = view.location
  const hasCoordinates = location.lat !== null && location.lng !== null
  const googleMapsUrl = hasCoordinates
    ? `https://www.google.com/maps?q=${location.lat},${location.lng}`
    : null

  return (
    <section className="sd-location" id="stay-location" aria-labelledby="stay-location-title">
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
          {hasCoordinates ? (
            <StayLocationMap lat={location.lat as number} lng={location.lng as number} label={view.stay.name} />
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
              <MapPin size={16} aria-hidden="true" />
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
              <Plane size={16} aria-hidden="true" />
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
              <Car size={16} aria-hidden="true" />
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
