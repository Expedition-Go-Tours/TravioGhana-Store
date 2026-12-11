import { describe, expect, it } from 'vitest'
import type { TourDetailData } from '../../hooks/useExpeditionTours'
import { buildTourItineraryPdfModel } from './tourItineraryModel'

function makeTour(overrides: Partial<TourDetailData> = {}): TourDetailData {
  return {
    id: 'tour-1',
    slug: 'cape-coast-tour',
    title: 'Cape Coast Castle & Kakum Tour',
    location: 'Cape Coast, Ghana',
    price: 90,
    currency: 'USD',
    duration: '11 hours',
    groupSize: 20,
    languages: ['English'],
    rating: 4.8,
    reviewCount: 814,
    images: [],
    description: 'A full day exploring the castles and the rainforest.',
    shortDescription: 'Visit the castles and walk above the rainforest canopy.',
    highlights: ['Explore Kakum National Park', 'Discover Elmina Castle'],
    included: ['Bottled water', 'Dedicated guide'],
    excluded: ['Lunch', 'Accommodation'],
    itinerary: [
      {
        day: 1,
        title: 'Cape Coast Castle',
        locationCity: 'Cape Coast',
        locationCountry: 'Ghana',
        description: 'A guided walk through the castle courtyards and dungeons.',
        duration: 2,
        durationUnit: 'hour',
        admissionIncluded: 'yes',
      },
      {
        day: 1,
        title: 'Kakum National Park',
        locationCity: 'Assin South District',
        locationCountry: 'Ghana',
        description: 'Cross the canopy walkway above the rainforest.',
        duration: 2,
        durationUnit: 'hour',
        admissionIncluded: 'no',
      },
    ],
    faqs: [],
    coordinates: { lat: 0, lng: 0 },
    tourType: 'Tour',
    availability: [],
    ...overrides,
  } as unknown as TourDetailData
}

describe('buildTourItineraryPdfModel', () => {
  it('builds numbered stops, meta chips and summary for a day tour', () => {
    const model = buildTourItineraryPdfModel(makeTour())

    expect(model.title).toBe('Cape Coast Castle & Kakum Tour')
    expect(model.intro).toContain('canopy')
    expect(model.meta).toContain('11 hours')
    expect(model.meta).toContain('English')
    expect(model.meta).toContain('From $90')
    expect(model.isMultiDay).toBe(false)
    expect(model.days).toHaveLength(1)
    expect(model.days[0].stops.map((stop) => stop.number)).toEqual(['1', '2'])
    expect(model.days[0].stops[0].meta).toContain('2h')
    expect(model.days[0].stops[0].meta).toContain('Admission included')
    expect(model.days[0].stops[1].meta).toContain('Admission paid separately')
    expect(model.included).toEqual(['Bottled water', 'Dedicated guide'])
    expect(model.excluded).toEqual(['Lunch', 'Accommodation'])
    expect(model.summary.find((item) => item.label === 'Supplier')).toBeUndefined()
    expect(model.bookingUrl).toBe('https://www.travioghana.com/tour/tour-1/cape-coast-tour')
  })

  it('uses the displayed combined rating when provided', () => {
    const model = buildTourItineraryPdfModel(
      makeTour({ rating: 0, reviewCount: 0 }),
      { rating: 4.8, reviewCount: 814 },
    )
    expect(model.meta).toContain('4.8/5 (814)')
  })

  it('groups multi-day stops and adds per-day accommodation and meals', () => {
    const model = buildTourItineraryPdfModel(makeTour({
      accommodationIncluded: true,
      dayLogistics: {
        1: { accommodation: 'midrange', meals: [{ type: 'Breakfast', format: 'Buffet' }] },
      },
      itinerary: [
        { day: 1, title: 'Arrival in Cape Coast', description: 'Check in.', duration: 1, durationUnit: 'hour' },
        { day: 2, title: 'Kakum National Park', description: 'Canopy walk.', duration: 3, durationUnit: 'hour' },
      ],
    }))

    expect(model.isMultiDay).toBe(true)
    expect(model.days.map((day) => day.day)).toEqual([1, 2])
    expect(model.days[0].logistics).toEqual([
      'Overnight: Midrange hotel (3 stars)',
      'Meals: Breakfast (Buffet)',
    ])
    expect(model.days[1].logistics).toEqual(['Overnight accommodation included'])
    expect(model.days[1].stops[0].number).toBe('1')
  })

  it('builds meeting-point and different drop-off nodes', () => {
    const model = buildTourItineraryPdfModel(makeTour({
      meetingMode: 'meeting_point',
      meetingPoint: 'Independence Square',
      meetingPointAddress: 'Osu, Accra',
      arrivalTimeType: '15min',
      dropoffOption: 'different_location',
      dropoffLocation: 'Kotoka International Airport',
      dropoffDescription: 'Drop-off at Terminal 3.',
    }))

    expect(model.start).toEqual({
      title: 'Meeting point',
      lines: ['Independence Square', 'Osu, Accra'],
      note: 'Arrive 15 minutes before the start',
    })
    expect(model.end).toEqual({
      title: 'Drop-off',
      lines: ['Kotoka International Airport'],
      note: 'Drop-off at Terminal 3.',
    })
  })

  it('lists pickup areas and folds the overflow into a count', () => {
    const model = buildTourItineraryPdfModel(makeTour({
      meetingMode: 'pickup',
      pickupType: 'area',
      pickupIncluded: true,
      pickupAreas: [
        { name: 'Cantonments', address: 'Cantonments, Accra' },
        { name: 'East Legon', address: 'East Legon, Accra' },
        { name: 'Airport', address: 'Airport, Accra' },
        { name: 'Osu', address: 'Osu, Accra' },
        { name: 'Labadi', address: 'Labadi, Accra' },
      ] as TourDetailData['pickupAreas'],
    }))

    expect(model.start?.title).toBe('Pickup')
    expect(model.start?.lines).toEqual(['Cantonments', 'East Legon', 'Airport', 'Osu', '+ 1 more pickup area'])
    expect(model.summary.find((item) => item.label === 'Pickup')?.value).toBe('Cantonments, East Legon')
  })

  it('strips markup/newlines and truncates very long descriptions for the intro', () => {
    const longDescription = `<p>${'Explore Ghana. '.repeat(60)}</p>`
    const model = buildTourItineraryPdfModel(makeTour({
      shortDescription: undefined,
      description: longDescription,
    }))

    expect(model.intro.endsWith('…')).toBe(true)
    expect(model.intro.length).toBeLessThanOrEqual(320)
    expect(model.intro).not.toContain('<p>')
  })

  it('returns an empty day list when there is no itinerary', () => {
    const model = buildTourItineraryPdfModel(makeTour({ itinerary: [] }))
    expect(model.days).toEqual([])
    expect(model.isMultiDay).toBe(false)
  })
})
