import googleMatches from '../data/stayGoogleMatches.json'
import { allowsBookingCom } from './stayBookingMatch'

export interface StayGoogleMatch {
  localId: string
  localName: string
  city: string
  googleName: string
  propertyToken: string
  rating: number | null
  reviews: number | null
  matchScore: number
}

interface StayGoogleMatchManifest {
  generatedAt: string
  source: string
  matches: StayGoogleMatch[]
}

const manifest = googleMatches as StayGoogleMatchManifest
const byLocalId = new Map(manifest.matches.map((match) => [match.localId, match]))

/**
 * Google Hotels identity for a reference stay. Live Travio inventory is
 * supplier-owned and never borrows a Google property.
 */
export function lookupStayGoogleMatch(
  stay: { id?: string; name?: string; source?: 'reference' | 'live-api' } | null | undefined,
): StayGoogleMatch | null {
  if (!stay?.id || !allowsBookingCom(stay)) return null
  return byLocalId.get(stay.id) ?? null
}

/** User-facing Google Maps page for the matched property's reviews. */
export function googleReviewsUrl(match: StayGoogleMatch): string {
  const includesCity = match.googleName.toLowerCase().includes(match.city.toLowerCase())
  const query = includesCity
    ? `${match.googleName}, Ghana`
    : `${match.googleName}, ${match.city}, Ghana`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
