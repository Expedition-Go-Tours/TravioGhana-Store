/**
 * "See all" destinations for the nearby rails on Place and Restaurant detail
 * pages. Each link carries the anchor listing's name and coordinates so the
 * destination catalogue uses the same nearby logic as the rail it came from,
 * falling back to the honest city/region scope when coordinates are missing.
 */
export interface NearbyLinkAnchor {
  name: string
  lat?: number | null
  lng?: number | null
  city?: string | null
  town?: string | null
  region?: string | null
}

type AnchoredCoords = NearbyLinkAnchor & { lat: number; lng: number }

function hasCoords(anchor: NearbyLinkAnchor): anchor is AnchoredCoords {
  return (
    anchor.lat != null &&
    anchor.lng != null &&
    Number.isFinite(anchor.lat) &&
    Number.isFinite(anchor.lng)
  )
}

export function nearbyPlacesHref(anchor: NearbyLinkAnchor, radiusKm = 50): string {
  if (hasCoords(anchor)) {
    const params = new URLSearchParams({
      view: 'all',
      near: anchor.name,
      lat: String(anchor.lat),
      lng: String(anchor.lng),
      radiusKm: String(radiusKm),
    })
    return `/places?${params.toString()}`
  }
  const region = anchor.region?.trim()
  return region ? `/places?region=${encodeURIComponent(region)}` : '/places?view=all'
}

export function nearbyRestaurantsHref(anchor: NearbyLinkAnchor, radiusKm = 10): string {
  if (hasCoords(anchor)) {
    const params = new URLSearchParams({
      place: anchor.name,
      lat: String(anchor.lat),
      lng: String(anchor.lng),
      radiusKm: String(radiusKm),
    })
    return `/restaurants?${params.toString()}`
  }
  const city = (anchor.city || anchor.town || '').trim()
  return city ? `/restaurants?city=${encodeURIComponent(city)}` : '/restaurants?view=all'
}

export function nearbyToursHref(anchor: NearbyLinkAnchor): string {
  if (hasCoords(anchor)) {
    const params = new URLSearchParams({
      near: anchor.name,
      nearLat: String(anchor.lat),
      nearLng: String(anchor.lng),
    })
    return `/tours?${params.toString()}`
  }
  const city = (anchor.city || anchor.town || '').trim()
  return city ? `/tours?place=${encodeURIComponent(city)}` : '/tours'
}
