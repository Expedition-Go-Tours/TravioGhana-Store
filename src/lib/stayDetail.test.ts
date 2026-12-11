import { describe, expect, it } from 'vitest'
import { STAYS, type Stay } from '../data/stays'
import {
  formatBookingDate,
  formatRoomSize,
  getStayAddress,
  getStayCategoryScores,
  getStayCoordinates,
  getStayFaqs,
  getStayFacilityGroups,
  getStayHighlights,
  getStayHouseRules,
  getStayNearby,
  getStayNights,
} from './stayDetail'
import type { BookingProperty } from './serpApiBooking'

const stay = STAYS.find((entry) => entry.id === 'kempinski-accra')!

const booking: BookingProperty = {
  propertyId: 1584216,
  name: stay.name,
  type: 'Hotel',
  hotelClass: 5,
  preferredPartner: true,
  link: 'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
  location: 'Accra',
  address: 'Ridge',
  distance: '1 mile from downtown',
  publicTransport: null,
  lat: 5.56,
  lng: -0.2,
  rating: 9.2,
  ratingText: 'Exceptional',
  reviews: 500,
  locationRating: 9.5,
  externalRating: null,
  externalReviews: null,
  price: 248,
  pricePerNight: 248,
  oldPrice: 280,
  taxesAndFees: 30,
  currency: 'USD',
  rooms: [{
    name: 'Deluxe Room',
    type: 'Room',
    beds: 1,
    bedOptions: ['1 king bed'],
    bedrooms: null,
    bathrooms: 1,
    kitchens: null,
    livingRooms: null,
    size: '400 ft²',
  }],
  mealPlan: 'Breakfast included',
  freeCancellation: true,
  freeCancellationUntil: '2026-12-10T00:00:00Z',
  noPrepayment: true,
  availability: 'We have 2 left at this price',
  soldOut: false,
  deals: ['Limited-time deal'],
  thumbnail: null,
}

describe('stay detail helpers', () => {
  it('builds highlights from local features and live Booking.com facts', () => {
    const highlights = getStayHighlights(stay, booking)
    expect(highlights.length).toBeGreaterThan(0)
    expect(highlights.some((item) => item.title === '5-star Hotel')).toBe(true)
    expect(highlights.some((item) => item.title === 'Free cancellation')).toBe(true)
    expect(highlights.some((item) => item.title === 'Breakfast included')).toBe(true)
    expect(highlights.length).toBeLessThanOrEqual(6)

    // Highlight icons should reflect the feature, not a generic pin or sparkle.
    expect(highlights.find((item) => item.title === 'Outdoor pool')?.icon).toBe('pool')
    expect(highlights.find((item) => item.title === 'Spa')?.icon).toBe('spa')
    expect(highlights.find((item) => item.title === 'City centre')?.icon).toBe('city')
  })

  it('groups facilities and keeps every item once', () => {
    const groups = getStayFacilityGroups(stay)
    const items = groups.flatMap((group) => group.items)
    expect(groups.length).toBeGreaterThan(0)
    expect(new Set(items.map((item) => item.toLowerCase())).size).toBe(items.length)
    expect(items).toContain('Free Wi-Fi')
    expect(groups.some((group) => group.id === 'outdoors')).toBe(true)

    // "Key card access" used to match the `car` inside "card" and land under
    // Getting around. It belongs in Safety & security.
    const safety = groups.find((group) => group.id === 'safety')
    const transport = groups.find((group) => group.id === 'transport')
    expect(safety?.items).toContain('Key card access')
    expect(transport?.items ?? []).not.toContain('Key card access')
  })

  it('uses live cancellation and meal policy in house rules', () => {
    const rules = getStayHouseRules(stay, booking)
    const cancellation = rules.find((rule) => rule.id === 'cancellation')
    const meals = rules.find((rule) => rule.id === 'meals')
    expect(cancellation?.value).toContain('Free cancellation until')
    expect(cancellation?.value).toContain('no prepayment')
    expect(meals?.value).toBe('Breakfast included')

    const icons = new Map(rules.map((rule) => [rule.id, rule.icon]))
    expect(icons.get('check-in')).toBe('clock')
    expect(icons.get('check-out')).toBe('clock')
    expect(icons.get('cancellation')).toBe('cancel')
    expect(icons.get('age')).toBe('age')
    expect(icons.get('smoking')).toBe('noSmoking')
    expect(icons.get('pets')).toBe('pet')
    expect(icons.get('parties')).toBe('party')
    expect(icons.get('payment')).toBe('card')
  })

  it('uses unique Booking.com house rules for reference properties', () => {
    const kempinski = getStayHouseRules(stay, null)
    const rule = (rules: ReturnType<typeof getStayHouseRules>, id: string) =>
      rules.find((item) => item.id === id)

    expect(rule(kempinski, 'check-in')?.value).toBe('From 3:00 PM')
    expect(rule(kempinski, 'check-out')?.value).toBe('Until 12:00 PM')
    expect(rule(kempinski, 'children')?.note).toContain('6 - 12 years')
    expect(rule(kempinski, 'pets')?.value).toBe('Pets are not allowed.')
    expect(rule(kempinski, 'payment')?.value).toBe('Cash')
    expect(rule(kempinski, 'groups')?.value).toContain('more than 5 rooms')

    const peaceStay = STAYS.find((entry) => entry.id === 'peace-holiday-resort')!
    const peace = getStayHouseRules(peaceStay, null)
    expect(rule(peace, 'check-in')?.value).toBe('From 2:00 PM to 12:00 AM')
    expect(rule(peace, 'check-out')?.value).toBe('From 12:00 AM to 12:00 PM')
    expect(rule(peace, 'pets')?.value).toContain('Pets are allowed')
    expect(rule(peace, 'payment')?.value).toContain('Cash only')
    expect(rule(peace, 'parties')?.value).toContain('not allowed')

    const kelomaStay = STAYS.find((entry) => entry.id === 'keloma-homes')!
    const keloma = getStayHouseRules(kelomaStay, null)
    expect(rule(keloma, 'check-in')?.value).toBe('Available 24 hours')
    expect(rule(keloma, 'check-out')?.value).toBe('Until 1:00 PM')
    expect(rule(keloma, 'smoking')?.value).toBe('Smoking is not allowed.')
    expect(rule(keloma, 'pets')?.value).toContain('allowed')
  })

  it('derives category scores inside the rating scale', () => {
    const liveScores = getStayCategoryScores(8.4, 10, 9.1)
    expect(liveScores).toHaveLength(6)
    expect(liveScores.find((score) => score.label === 'Location')?.score).toBe(9.1)
    liveScores.forEach((score) => {
      expect(score.score).toBeGreaterThanOrEqual(1)
      expect(score.score).toBeLessThanOrEqual(10)
      expect(score.percent).toBeGreaterThanOrEqual(0)
      expect(score.percent).toBeLessThanOrEqual(100)
    })
  })

  it('generates property-specific FAQs from features and live policies', () => {
    const faqs = getStayFaqs(stay, booking, 9.2, 10)
    expect(faqs.some((faq) => faq.question.includes('pool'))).toBe(true)
    expect(faqs.some((faq) => faq.answer.includes('Breakfast included'))).toBe(true)
    expect(faqs.some((faq) => faq.answer.includes('Free cancellation'))).toBe(true)
  })

  it('does not mention Booking.com for live TravioGhana inventory', () => {
    const liveStay: Stay = { ...stay, source: 'live-api' }
    const faqs = getStayFaqs(liveStay, null, 0, 5)
    const highlights = getStayHighlights(liveStay, null)
    const rules = getStayHouseRules(liveStay, null)

    expect(faqs.every((faq) => !/Booking\.com/i.test(faq.answer))).toBe(true)
    expect(highlights.every((highlight) => !/Booking\.com/i.test(highlight.subtitle))).toBe(true)
    expect(
      rules.every((rule) => !/Booking\.com/i.test(`${rule.value} ${rule.note ?? ''}`)),
    ).toBe(true)
  })

  it('ignores a Booking.com payload passed for live TravioGhana inventory', () => {
    const liveStay: Stay = { ...stay, source: 'live-api' }
    const faqs = getStayFaqs(liveStay, booking, 9.2, 10)
    const highlights = getStayHighlights(liveStay, booking)
    const rules = getStayHouseRules(liveStay, booking)

    expect(faqs.every((faq) => !/Booking\.com/i.test(faq.answer))).toBe(true)
    expect(highlights.every((highlight) => !/Booking\.com/i.test(highlight.subtitle))).toBe(true)
    expect(
      rules.every((rule) => !/Booking\.com/i.test(`${rule.value} ${rule.note ?? ''}`)),
    ).toBe(true)
  })

  it('falls back to city coordinates and nearby data', () => {
    const coordinates = getStayCoordinates(stay)
    expect(coordinates).toEqual({ lat: 5.56, lng: -0.198 })
    const nearby = getStayNearby(stay)
    expect(nearby.airport.name).toBe('Kotoka International Airport')
    expect(nearby.landmarks.length).toBeGreaterThan(0)
  })

  it('formats dates, room sizes, addresses and nights', () => {
    expect(formatBookingDate('2026-12-11T00:00:00Z')).toBe('11 Dec 2026')
    expect(formatRoomSize('409 ft²')).toContain('38 m²')
    expect(getStayAddress(stay)).toContain('Ridge')
    expect(getStayNights('2026-12-12', '2026-12-15')).toBe(3)
    expect(getStayNights('2026-12-15', '2026-12-12')).toBe(0)
  })
})
