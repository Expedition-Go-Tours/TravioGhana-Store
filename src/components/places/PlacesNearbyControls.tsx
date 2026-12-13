import { NEARBY_CITIES, type NearbyPlaceState } from '../../hooks/useNearbyPlace'
import './PlacesNearbyControls.css'

/**
 * The "Places Nearby" picker: which city the row is centred on.
 *
 * Deliberately no "Use my location" button — the position is resolved without
 * asking (see `useNearbyPlace`), the way GetYourGuide and Viator do it. This
 * picker is browse behaviour: it moves the row to another city, and "Near me"
 * puts it back on the traveller's own position when there is one.
 */
export default function PlacesNearbyControls({ nearby }: { nearby: NearbyPlaceState }) {
  const { city, setCity, nearMe } = nearby

  return (
    <div className="places-nearby-ctl">
      <label className="places-nearby-ctl__city">
        Showing
        <select
          value={nearMe ? 'near-me' : city}
          onChange={(event) => setCity(event.target.value === 'near-me' ? null : event.target.value)}
        >
          {nearMe && <option value="near-me">Near me</option>}
          {NEARBY_CITIES.map((entry) => (
            <option key={entry.name} value={entry.name}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
