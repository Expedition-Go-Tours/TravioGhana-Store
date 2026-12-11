import { describe, expect, it } from 'vitest'
import manifest from '../data/stayHouseRules.json'
import { lookupStayHouseRules } from './stayHouseRules'

describe('stay house-rules manifest', () => {
  it('has complete Booking.com policies for every reference property', () => {
    const properties = Object.values(
      (manifest as { properties: Record<string, Record<string, unknown>> }).properties,
    )

    expect(properties.length).toBe(29)
    for (const property of properties) {
      expect(property.checkIn).toEqual(expect.any(String))
      expect(property.checkOut).toEqual(expect.any(String))
      expect(property.children).toEqual(expect.any(String))
      expect(property.age).toEqual(expect.any(String))
      expect(property.pets).toEqual(expect.any(String))
      expect(String(property.checkIn).length).toBeGreaterThan(0)
      expect(String(property.checkOut).length).toBeGreaterThan(0)
      expect(String(property.children).length).toBeGreaterThan(0)
      expect(String(property.age).length).toBeGreaterThan(0)
      expect(String(property.pets).length).toBeGreaterThan(0)
    }
  })

  it('keeps genuinely different check-in and check-out times', () => {
    const properties = Object.values(
      (manifest as { properties: Record<string, Record<string, unknown>> }).properties,
    )
    const checkIns = new Set(properties.map((property) => String(property.checkIn)))
    const checkOuts = new Set(properties.map((property) => String(property.checkOut)))

    expect(checkIns.size).toBeGreaterThan(5)
    expect(checkOuts.size).toBeGreaterThan(5)
  })

  it('returns the matched reference rules and null for unknown/missing ids', () => {
    const kempinski = lookupStayHouseRules('kempinski-accra')
    expect(kempinski?.checkIn).toBe('From 3:00 PM')
    expect(kempinski?.payment).toBe('Cash')
    expect(lookupStayHouseRules('not-a-stay')).toBeNull()
    expect(lookupStayHouseRules(null)).toBeNull()
  })
})
