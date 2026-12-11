import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { jsPDF } from 'jspdf'
import type { TourDetailData } from '../../hooks/useExpeditionTours'
import { buildTourItineraryPdfModel } from './tourItineraryModel'
import { itineraryPdfFilename, renderItineraryPdf, type ItineraryPdfAssets } from './tourItineraryPdf'

const asset = (path: string) =>
  readFileSync(new URL(path, import.meta.url)).toString('base64')

const assets: ItineraryPdfAssets = {
  dmSansRegular: asset('../../assets/fonts/pdf/DMSans-Regular.ttf'),
  dmSansBold: asset('../../assets/fonts/pdf/DMSans-Bold.ttf'),
  manropeBold: asset('../../assets/fonts/pdf/Manrope-Bold.ttf'),
  logoDataUrl: `data:image/png;base64,${asset('../../assets/pdf/travio-ghana-wordmark.png')}`,
}

function makeTour(itineraryCount: number): TourDetailData {
  const itinerary = Array.from({ length: itineraryCount }, (_, index) => ({
    day: Math.floor(index / 3) + 1,
    title: index % 2 === 0 ? `Cape Coast Castle stop ${index + 1}` : `Kakum rainforest stop ${index + 1}`,
    locationCity: 'Cape Coast',
    locationCountry: 'Ghana',
    description: 'A detailed stop description that explains the history, the guided walk and what travellers will see. '.repeat(2),
    duration: 2,
    durationUnit: 'hour' as const,
    admissionIncluded: index % 2 === 0 ? ('yes' as const) : ('no' as const),
  }))

  return {
    id: 'tour-1',
    slug: 'cape-coast-tour',
    title: 'Cape Coast Castle, Elmina Castle & Kakum National Park Tour',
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
    itinerary,
    accommodationsIncluded: true,
    accommodationIncluded: true,
    dayLogistics: {
      1: { accommodation: 'midrange', meals: [{ type: 'Breakfast', format: 'Buffet' }] },
    },
    meetingMode: 'pickup',
    pickupType: 'area',
    pickupIncluded: true,
    pickupAreas: [{ name: 'Cantonments', address: 'Cantonments, Accra' }],
    dropoffOption: 'same_location',
    faqs: [],
    coordinates: { lat: 0, lng: 0 },
    tourType: 'Tour',
    availability: [],
  } as unknown as TourDetailData
}

describe('renderItineraryPdf', () => {
  it('renders a complete day-tour PDF with the brand assets', () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const model = buildTourItineraryPdfModel(makeTour(3))

    renderItineraryPdf(doc, model, assets)

    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1)
    const output = doc.output('arraybuffer')
    expect(output.byteLength).toBeGreaterThan(20_000)
  })

  it('adds pages and footers for a long multi-day itinerary', () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const model = buildTourItineraryPdfModel(makeTour(15))

    renderItineraryPdf(doc, model, assets)

    expect(model.isMultiDay).toBe(true)
    expect(doc.getNumberOfPages()).toBeGreaterThan(2)
  })
})

describe('itineraryPdfFilename', () => {
  it('strips characters that are invalid in filenames', () => {
    expect(itineraryPdfFilename('Cape Coast: Castle / Kakum?'))
      .toBe('Travio Ghana - Cape Coast Castle Kakum - Itinerary.pdf')
  })

  it('falls back for an empty title', () => {
    expect(itineraryPdfFilename('   ')).toBe('Travio Ghana - Tour - Itinerary.pdf')
  })
})
