import type { TourDetailData } from '../../hooks/useExpeditionTours'
import { ACCOMMODATION_TYPE_LABELS, formatItineraryDuration, type ItineraryDay } from '../tourTypes'

export interface ItineraryPdfStop {
  /** 1-based position within its day. */
  number: string
  title: string
  location: string
  description: string
  meta: string[]
}

export interface ItineraryPdfDay {
  day: number
  stops: ItineraryPdfStop[]
  /** Overnight / meals lines for the day (already formatted). */
  logistics: string[]
}

export interface ItineraryPdfNode {
  title: string
  lines: string[]
  note: string
}

export interface ItineraryPdfSummaryItem {
  label: string
  value: string
}

export interface ItineraryPdfModel {
  title: string
  intro: string
  meta: string[]
  summary: ItineraryPdfSummaryItem[]
  highlights: string[]
  start: ItineraryPdfNode | null
  days: ItineraryPdfDay[]
  end: ItineraryPdfNode | null
  included: string[]
  excluded: string[]
  priceLabel: string | null
  bookingUrl: string
  isMultiDay: boolean
}

/** Collapse API newlines/markup into plain prose for the PDF. */
function plainText(value: string | null | undefined): string {
  return (value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanList(values: string[] | null | undefined): string[] {
  return (values || []).map((value) => plainText(value)).filter(Boolean)
}

function titleCase(value: string | null | undefined): string {
  const raw = (value || '').trim()
  if (!raw) return ''
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
}

function arrivalNote(tour: TourDetailData): string {
  if (tour.arrivalTimeType === 'custom') {
    return tour.arrivalTimeCustom ? `Arrive by ${tour.arrivalTimeCustom}` : ''
  }
  switch (tour.arrivalTimeType) {
    case '5min':
      return 'Arrive 5 minutes before the start'
    case '10min':
      return 'Arrive 10 minutes before the start'
    case '15min':
      return 'Arrive 15 minutes before the start'
    case '30min':
      return 'Arrive 30 minutes before the start'
    case 'notified':
      return 'Arrival time will be confirmed'
    default:
      return ''
  }
}

function buildStartNode(tour: TourDetailData): ItineraryPdfNode | null {
  if (tour.meetingMode === 'pickup') {
    const names = (tour.pickupType === 'area' ? tour.pickupAreas : tour.pickupLocations)
      ?.map((place) => plainText(place.name || place.address))
      .filter(Boolean) ?? []
    const lines = names.slice(0, 4)
    if (names.length > 4) lines.push(`+ ${names.length - 4} more pickup area${names.length - 4 === 1 ? '' : 's'}`)
    return {
      title: 'Pickup',
      lines: lines.length > 0 ? lines : ['Pickup details are confirmed after booking.'],
      note: plainText(tour.pickupDescription),
    }
  }

  if (tour.meetingMode === 'meeting_point') {
    const point = plainText(tour.meetingPoint)
    const address = plainText(tour.meetingPointAddress)
    const lines = [
      point,
      address && address !== point && !point.includes(address) ? address : '',
    ].filter(Boolean)
    return {
      title: 'Meeting point',
      lines: lines.length > 0 ? lines : ['Meeting point details are confirmed after booking.'],
      note: arrivalNote(tour) || plainText(tour.meetingPointDescription),
    }
  }

  if (tour.pickupIncluded) {
    return {
      title: 'Pickup',
      lines: ['Pickup is included. The exact time and place are confirmed after booking.'],
      note: '',
    }
  }

  return null
}

function buildEndNode(tour: TourDetailData): ItineraryPdfNode | null {
  switch (tour.dropoffOption) {
    case 'same_location':
      return {
        title: 'End point',
        lines: [
          tour.meetingMode === 'pickup'
            ? 'Returns to the pickup point'
            : 'Returns to the meeting point',
        ],
        note: '',
      }
    case 'different_location': {
      const place = plainText(tour.dropoffLocation)
      const address = plainText(tour.dropoffLocationAddress)
      const lines = [
        place,
        address && address !== place && !place.includes(address) ? address : '',
      ].filter(Boolean)
      if (lines.length === 0) return null
      return {
        title: 'Drop-off',
        lines,
        note: plainText(tour.dropoffDescription),
      }
    }
    default:
      return null
  }
}

function stopMeta(stop: ItineraryDay): string[] {
  const meta: string[] = []
  const duration = formatItineraryDuration(stop.duration, stop.durationUnit)
  if (duration) meta.push(duration)

  if (stop.activityName) {
    meta.push(plainText(stop.activityName))
  } else if (stop.admissionIncluded === 'no') {
    meta.push('Admission paid separately')
  } else if (stop.admissionIncluded === 'passby') {
    meta.push('Pass by')
  } else if (!stop.additionalFee) {
    meta.push('Admission included')
  }

  if (stop.accommodation) meta.push(`Accommodation: ${plainText(stop.accommodation)}`)
  if (Array.isArray(stop.meals) && stop.meals.length > 0) {
    meta.push(`Meals: ${stop.meals.map((meal) => plainText(meal)).filter(Boolean).join(', ')}`)
  }
  return meta.filter(Boolean)
}

function dayLogistics(tour: TourDetailData, day: number, isMultiDay: boolean): string[] {
  const entry = tour.dayLogistics?.[String(day)]
  const lines: string[] = []

  if (isMultiDay && tour.accommodationIncluded) {
    const type = entry?.accommodation
      ? ACCOMMODATION_TYPE_LABELS[entry.accommodation] || ''
      : ''
    lines.push(type ? `Overnight: ${type}` : 'Overnight accommodation included')
  }

  const meals = (entry?.meals ?? [])
    .map((meal) => [meal.type, meal.format ? `(${meal.format})` : ''].filter(Boolean).join(' '))
    .filter(Boolean)
  if (meals.length > 0) lines.push(`Meals: ${meals.join(', ')}`)

  return lines
}

function buildIntro(tour: TourDetailData): string {
  const short = plainText(tour.shortDescription)
  if (short) return short
  const description = plainText(tour.description)
  if (description.length <= 320) return description
  return `${description.slice(0, 317).trimEnd()}…`
}

function buildSummary(tour: TourDetailData): ItineraryPdfSummaryItem[] {
  const pickupAreas = (tour.pickupAreas ?? []).map((area) => plainText(area.name || area.address)).filter(Boolean)
  const pickupLabel = tour.meetingMode === 'pickup'
    ? (pickupAreas.length > 0 ? pickupAreas.slice(0, 2).join(', ') : 'Hotel pickup included')
    : tour.meetingMode === 'meeting_point'
      ? plainText(tour.meetingPoint) || 'Meeting point'
      : ''
  const languages = cleanList(tour.languages).join(', ') || 'English'

  const items: ItineraryPdfSummaryItem[] = []
  if (pickupLabel) items.push({ label: tour.meetingMode === 'pickup' ? 'Pickup' : 'Meeting point', value: pickupLabel })
  if (tour.supplierName) items.push({ label: 'Supplier', value: plainText(tour.supplierName) })
  const cancellation = plainText(tour.cancellationPolicy)
  if (cancellation) items.push({ label: 'Cancellation', value: cancellation })
  items.push({ label: 'Languages', value: languages })
  return items
}

export interface ItineraryPdfStats {
  rating?: number
  reviewCount?: number
}

export function buildTourItineraryPdfModel(
  tour: TourDetailData,
  stats: ItineraryPdfStats = {},
): ItineraryPdfModel {
  const rating = stats.rating ?? tour.rating
  const reviewCount = stats.reviewCount ?? tour.reviewCount
  const itinerary = (tour.itinerary ?? []).filter((stop) => (stop?.title || stop?.locationName || stop?.description))
  const dayNumbers = Array.from(new Set(itinerary.map((stop) => stop.day || 1))).sort((a, b) => a - b)
  const isMultiDay = dayNumbers.some((day) => day > 1)

  const days: ItineraryPdfDay[] = dayNumbers.map((day) => {
    let position = 0
    const stops = itinerary
      .filter((stop) => (stop.day || 1) === day)
      .map<ItineraryPdfStop>((stop) => ({
        number: String(++position),
        title: plainText(stop.locationName || stop.title) || 'Stop',
        location: [plainText(stop.locationCity), plainText(stop.locationCountry)].filter(Boolean).join(', '),
        description: plainText(stop.description),
        meta: stopMeta(stop),
      }))
    return {
      day,
      stops,
      logistics: dayLogistics(tour, day, isMultiDay),
    }
  })

  const meta = [
    plainText(tour.duration),
    plainText(tour.location),
    cleanList(tour.languages).join(', ') || 'English',
    titleCase(tour.difficulty),
    rating > 0
      ? `${rating.toFixed(1)}/5${reviewCount > 0 ? ` (${reviewCount})` : ''}`
      : '',
    tour.price > 0 ? `From $${Math.round(tour.price)}` : '',
  ].filter(Boolean)

  const bookingUrl = `https://www.travioghana.com/tour/${encodeURIComponent(tour.id)}${
    tour.slug ? `/${encodeURIComponent(tour.slug)}` : ''
  }`

  return {
    title: plainText(tour.title) || 'Tour itinerary',
    intro: buildIntro(tour),
    meta,
    summary: buildSummary(tour),
    highlights: cleanList(tour.highlights).slice(0, 6),
    start: buildStartNode(tour),
    days,
    end: buildEndNode(tour),
    included: cleanList(tour.included),
    excluded: cleanList(tour.excluded),
    priceLabel: tour.price > 0 ? `From $${Math.round(tour.price)} per adult` : null,
    bookingUrl,
    isMultiDay,
  }
}
