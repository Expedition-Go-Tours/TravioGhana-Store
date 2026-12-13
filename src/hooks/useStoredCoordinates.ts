import { useEffect, useState } from 'react'
import { getStoredLocation } from '../lib/analytics'
import { subscribeConsent } from '../lib/cookieConsent'
import { subscribeLocationSharing } from '../lib/locationSharing'

export interface StoredCoordinates {
  lat: number
  lng: number
}

function readCoordinates(): StoredCoordinates | null {
  const location = getStoredLocation()
  return location ? { lat: location.lat, lng: location.lng } : null
}

/**
 * The traveller's saved position, re-rendering when it appears or expires.
 *
 * `getStoredLocation()` is a plain read, so a query keyed on it never changes
 * when the traveller turns location sharing on: the request keeps going out
 * without coordinates and the "Nearby" sections stay national. This hook
 * subscribes to the sharing preference, other tabs and cookie consent, so the
 * moment coordinates land every location-aware query switches to them.
 *
 * It is a read-only view of an opted-in position — it never prompts.
 */
export function useStoredCoordinates(): StoredCoordinates | null {
  const [coords, setCoords] = useState<StoredCoordinates | null>(readCoordinates)

  useEffect(() => {
    const sync = () => {
      const next = readCoordinates()
      setCoords((previous) => (
        previous?.lat === next?.lat && previous?.lng === next?.lng ? previous : next
      ))
    }
    sync()
    const unsubscribeSharing = subscribeLocationSharing(sync)
    const unsubscribeConsent = subscribeConsent(sync)
    return () => {
      unsubscribeSharing()
      unsubscribeConsent()
    }
  }, [])

  return coords
}
