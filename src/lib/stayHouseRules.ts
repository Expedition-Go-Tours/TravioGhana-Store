import rulesManifest from '../data/stayHouseRules.json'

export interface StayHouseRulesEntry {
  propertyName: string
  bookingUrl: string
  checkIn: string
  checkInNote?: string
  checkOut: string
  cancellation?: string
  children?: string
  beds?: string
  age?: string
  smoking?: string | null
  pets?: string | null
  parties?: string | null
  groups?: string | null
  payment?: string | null
  paymentNote?: string | null
  scrapedAt?: string
}

interface StayHouseRulesManifest {
  generatedAt: string
  source: string
  properties: Record<string, StayHouseRulesEntry>
}

const manifest = rulesManifest as StayHouseRulesManifest

/**
 * Booking.com house rules for a reference stay. Live Travio inventory never
 * borrows a Booking.com property's rules.
 */
export function lookupStayHouseRules(
  stayId: string | null | undefined,
): StayHouseRulesEntry | null {
  if (!stayId) return null
  return manifest.properties[stayId] ?? null
}
