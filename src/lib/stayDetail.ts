import type { Stay, StayCategoryId } from '../data/stays'
import type { BookingProperty } from './serpApiBooking'
import { allowsBookingCom } from './stayBookingMatch'
import { lookupStayHouseRules } from './stayHouseRules'

/** Icon keys used by the property-highlight and facility sections. */
export type StayFeatureIcon =
  | 'pool'
  | 'spa'
  | 'food'
  | 'wifi'
  | 'parking'
  | 'plane'
  | 'fitness'
  | 'kitchen'
  | 'family'
  | 'room'
  | 'view'
  | 'star'
  | 'deal'
  | 'calendar'
  | 'clock'
  | 'cancel'
  | 'card'
  | 'age'
  | 'noSmoking'
  | 'pet'
  | 'party'
  | 'location'
  | 'city'
  | 'shield'
  | 'check'

export interface StayHighlight {
  title: string
  subtitle: string
  icon: StayFeatureIcon
}

export interface StayFacilityGroup {
  id: string
  title: string
  icon: StayFeatureIcon
  items: string[]
}

export interface StayHouseRule {
  id: string
  label: string
  value: string
  note?: string
  icon: StayFeatureIcon
}

export interface StayCategoryScore {
  label: string
  score: number
  percent: number
}

export interface StayFaq {
  question: string
  answer: string
}

export interface StayNearbyItem {
  name: string
  distance: string
}

export interface StayNearby {
  landmarks: StayNearbyItem[]
  airport: StayNearbyItem
  transport: string
  note: string
}

const FEATURE_COPY: Array<{ pattern: RegExp; subtitle: string; icon: StayFeatureIcon }> = [
  { pattern: /pool/i, subtitle: 'Take a dip and unwind', icon: 'pool' },
  { pattern: /spa|wellness/i, subtitle: 'Relax and recharge', icon: 'spa' },
  { pattern: /private beach|beach|oceanfront|riverfront/i, subtitle: 'Waterfront access', icon: 'view' },
  { pattern: /city cent|central location|central accra/i, subtitle: 'Close to the action', icon: 'city' },
  { pattern: /breakfast/i, subtitle: 'Start the day right', icon: 'food' },
  { pattern: /wi-?fi/i, subtitle: 'Stay connected', icon: 'wifi' },
  { pattern: /parking/i, subtitle: 'Park with ease', icon: 'parking' },
  { pattern: /airport|shuttle/i, subtitle: 'Easy airport connections', icon: 'plane' },
  { pattern: /fitness|gym/i, subtitle: 'Keep up your routine', icon: 'fitness' },
  { pattern: /kitchen/i, subtitle: 'Cook your own meals', icon: 'kitchen' },
  { pattern: /family/i, subtitle: 'Room for everyone', icon: 'family' },
  { pattern: /view|terrace|garden|mountain/i, subtitle: 'A room with a view', icon: 'view' },
  { pattern: /restaurant/i, subtitle: 'Dining on site', icon: 'food' },
  { pattern: /bar/i, subtitle: 'Drinks on site', icon: 'food' },
  { pattern: /entire|apartment|suite/i, subtitle: 'Your own space', icon: 'room' },
  { pattern: /conference|business|event/i, subtitle: 'Meet and work with ease', icon: 'shield' },
  { pattern: /river|water activities|safari|wildlife/i, subtitle: 'Explore from the doorstep', icon: 'view' },
]

const BASELINE_FACILITIES: Record<StayCategoryId, string[]> = {
  hotels: [
    'Free Wi-Fi',
    'Air conditioning',
    'Non-smoking rooms',
    '24-hour front desk',
    'Daily housekeeping',
    'Luggage storage',
  ],
  apartments: [
    'Free Wi-Fi',
    'Air conditioning',
    'Kitchen',
    'Washing machine',
    'Non-smoking rooms',
    'Private entrance',
  ],
  'beach-resorts': [
    'Free Wi-Fi',
    'Air conditioning',
    'Restaurant',
    'Bar',
    'Garden',
    'Non-smoking rooms',
  ],
  'guest-houses': [
    'Free Wi-Fi',
    'Non-smoking rooms',
    'Garden',
    'Daily housekeeping',
    'Luggage storage',
  ],
  'boutique-stays': [
    'Free Wi-Fi',
    'Air conditioning',
    'Non-smoking rooms',
    'Concierge service',
    'Daily housekeeping',
  ],
  villas: [
    'Free Wi-Fi',
    'Air conditioning',
    'Kitchen',
    'Washing machine',
    'Private entrance',
    'Garden',
  ],
}

const SAFETY_FACILITIES = [
  'Fire extinguishers',
  'Smoke alarms',
  'CCTV in common areas',
  'Key card access',
]

const GROUP_DEFINITIONS: Array<{ id: string; title: string; icon: StayFeatureIcon; test: RegExp }> = [
  { id: 'internet', title: 'Internet', icon: 'wifi', test: /wi-?fi|internet/i },
  { id: 'kitchen', title: 'Kitchen', icon: 'kitchen', test: /kitchen|coffee machine|stovetop|oven|microwave|refrigerator|dining table/i },
  { id: 'outdoors', title: 'Outdoors & views', icon: 'view', test: /pool|beach|garden|view|terrace|riverfront|oceanfront|mountain|patio|balcony|rooftop/i },
  { id: 'food', title: 'Food & drink', icon: 'food', test: /breakfast|restaurant|bar|dining|coffee|meal|room service/i },
  { id: 'wellness', title: 'Wellness & fitness', icon: 'fitness', test: /spa|fitness|gym|massage|wellness|sauna/i },
  { id: 'transport', title: 'Getting around', icon: 'parking', test: /airport|shuttle|parking|\bcar\b|car rental|car hire|taxi|transfer/i },
  { id: 'services', title: 'Services', icon: 'shield', test: /conference|business|event|front desk|laundry|housekeeping|luggage|concierge|24-hour/i },
  { id: 'safety', title: 'Safety & security', icon: 'shield', test: /.*/ },
  { id: 'general', title: 'General', icon: 'check', test: /.*/ },
]

const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Accra: { lat: 5.6037, lng: -0.187 },
  Kumasi: { lat: 6.6885, lng: -1.6244 },
  'Cape Coast': { lat: 5.1053, lng: -1.2466 },
  Elmina: { lat: 5.0843, lng: -1.35 },
  Ada: { lat: 5.7833, lng: 0.6333 },
  Ho: { lat: 6.6008, lng: 0.4713 },
  Koforidua: { lat: 6.094, lng: -0.2591 },
  Sunyani: { lat: 7.3399, lng: -2.3268 },
  Tamale: { lat: 9.4008, lng: -0.8393 },
  Bolgatanga: { lat: 10.7856, lng: -0.8514 },
  Mole: { lat: 9.27, lng: -1.93 },
  Beyin: { lat: 4.9833, lng: -2.35 },
  Aburi: { lat: 5.848, lng: -0.174 },
}

const AREA_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Ridge: { lat: 5.56, lng: -0.198 },
  'Airport City': { lat: 5.605, lng: -0.172 },
  'Airport Residential': { lat: 5.598, lng: -0.18 },
  'East Legon': { lat: 5.635, lng: -0.15 },
  Osu: { lat: 5.558, lng: -0.177 },
  Labone: { lat: 5.562, lng: -0.181 },
  Cantonments: { lat: 5.575, lng: -0.173 },
  La: { lat: 5.56, lng: -0.16 },
  'Central Business District': { lat: 5.548, lng: -0.205 },
  Danyame: { lat: 6.69, lng: -1.61 },
}

const CITY_NEARBY: Record<string, { landmarks: StayNearbyItem[]; airport: StayNearbyItem; transport: string }> = {
  Accra: {
    landmarks: [
      { name: 'Independence Arch', distance: '5 km' },
      { name: 'Kwame Nkrumah Memorial Park', distance: '4 km' },
      { name: 'Makola Market', distance: '3 km' },
      { name: 'Labadi Beach', distance: '7 km' },
    ],
    airport: { name: 'Kotoka International Airport', distance: '5 km' },
    transport: 'Trotro and shared taxi routes run nearby; ride-hailing is widely available.',
  },
  Kumasi: {
    landmarks: [
      { name: 'Manhyia Palace', distance: '4 km' },
      { name: 'Kejetia Market', distance: '3 km' },
      { name: 'Kumasi Fort and Military Museum', distance: '3 km' },
    ],
    airport: { name: 'Kumasi Airport', distance: '8 km' },
    transport: 'Trotro and taxi routes connect the city centre and surrounding districts.',
  },
  'Cape Coast': {
    landmarks: [
      { name: 'Cape Coast Castle', distance: '1 km' },
      { name: 'Kakum National Park', distance: '30 km' },
      { name: 'Elmina Castle', distance: '12 km' },
    ],
    airport: { name: 'Takoradi Airport', distance: '65 km' },
    transport: 'Shared taxis and intercity buses connect Cape Coast and nearby towns.',
  },
  Elmina: {
    landmarks: [
      { name: 'Elmina Castle', distance: '1 km' },
      { name: 'Fort São Jago da Mina', distance: '1.5 km' },
      { name: 'Elmina Harbour', distance: '1 km' },
    ],
    airport: { name: 'Takoradi Airport', distance: '60 km' },
    transport: 'Local taxis and trotros link Elmina with Cape Coast and the coast road.',
  },
  Ada: {
    landmarks: [
      { name: 'Ada Foah', distance: '2 km' },
      { name: 'Volta River estuary', distance: '5 km' },
      { name: 'Ada Estuary', distance: '4 km' },
    ],
    airport: { name: 'Kotoka International Airport', distance: '100 km' },
    transport: 'Road access from Accra with local taxis and boat trips from the estuary.',
  },
  Ho: {
    landmarks: [
      { name: 'Mount Adaklu', distance: '25 km' },
      { name: 'Volta Regional Museum', distance: '2 km' },
      { name: 'Tafi Atome Monkey Sanctuary', distance: '30 km' },
    ],
    airport: { name: 'Ho Airport', distance: '5 km' },
    transport: 'Taxis and trotros connect Ho with the Volta Region and the eastern corridor.',
  },
  Koforidua: {
    landmarks: [
      { name: 'Boti Falls', distance: '30 km' },
      { name: 'Oburi Gardens', distance: '5 km' },
      { name: 'Koforidua Central Market', distance: '1 km' },
    ],
    airport: { name: 'Kotoka International Airport', distance: '80 km' },
    transport: 'Intercity buses and local taxis serve Koforidua and the Eastern Region.',
  },
  Sunyani: {
    landmarks: [
      { name: 'Sunyani Central Market', distance: '1 km' },
      { name: 'Coronation Park', distance: '1 km' },
      { name: 'Boabeng-Fiema Monkey Sanctuary', distance: '60 km' },
    ],
    airport: { name: 'Sunyani Airport', distance: '3 km' },
    transport: 'Local taxis and intercity buses connect Sunyani with the Bono Region.',
  },
  Tamale: {
    landmarks: [
      { name: 'Tamale Central Market', distance: '1 km' },
      { name: 'Savanna Centre', distance: '2 km' },
      { name: 'Mole National Park', distance: '150 km' },
    ],
    airport: { name: 'Tamale International Airport', distance: '10 km' },
    transport: 'Taxis and shared transport connect Tamale with northern Ghana.',
  },
  Bolgatanga: {
    landmarks: [
      { name: 'Bolgatanga Market', distance: '1 km' },
      { name: 'Paga Crocodile Pond', distance: '40 km' },
      { name: 'Tongo Hills', distance: '20 km' },
    ],
    airport: { name: 'Tamale International Airport', distance: '160 km' },
    transport: 'Local taxis and intercity buses serve Bolgatanga and the Upper East Region.',
  },
  Mole: {
    landmarks: [
      { name: 'Mole National Park', distance: 'On site' },
      { name: 'Larabanga Mosque', distance: '10 km' },
      { name: 'Damongo', distance: '35 km' },
    ],
    airport: { name: 'Tamale International Airport', distance: '150 km' },
    transport: 'Park transfers and organised safari vehicles are the usual way to arrive.',
  },
  Beyin: {
    landmarks: [
      { name: 'Nzulezu Stilt Village', distance: '10 km' },
      { name: 'Beyin Beach', distance: '1 km' },
      { name: 'Ankasa Resource Reserve', distance: '40 km' },
    ],
    airport: { name: 'Takoradi Airport', distance: '100 km' },
    transport: 'Coach services to the Western Region plus local taxis and boat transfers.',
  },
  Aburi: {
    landmarks: [
      { name: 'Aburi Botanical Gardens', distance: '1 km' },
      { name: 'Aburi Craft Village', distance: '2 km' },
      { name: 'Tetteh Quarshie Cocoa Farm', distance: '5 km' },
    ],
    airport: { name: 'Kotoka International Airport', distance: '40 km' },
    transport: 'Shared taxis and road transport connect Aburi with Accra and the Eastern Region.',
  },
}

function unique(values: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    const trimmed = value.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(trimmed)
  }
  return result
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function featureIcon(feature: string): StayFeatureIcon {
  return FEATURE_COPY.find((entry) => entry.pattern.test(feature))?.icon ?? 'check'
}

export function featureSubtitle(feature: string): string {
  return FEATURE_COPY.find((entry) => entry.pattern.test(feature))?.subtitle ?? 'Available at this property'
}

export function getStayAddress(stay: Stay): string {
  if (stay.address) {
    return `${stay.address}, ${stay.city}, ${stay.region} Region, Ghana`
  }
  if (stay.area && stay.area !== stay.city) {
    return `${stay.area}, ${stay.city}, ${stay.region} Region, Ghana`
  }
  return `${stay.city}, ${stay.region} Region, Ghana`
}

export function getStayCoordinates(stay: Stay): { lat: number; lng: number } | null {
  if (stay.coordinates) return stay.coordinates
  return AREA_COORDINATES[stay.area] ?? CITY_COORDINATES[stay.city] ?? null
}

export function getStayNights(checkIn: string | null | undefined, checkOut: string | null | undefined): number {
  if (!checkIn || !checkOut) return 0
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) return 0
  const start = new Date(`${checkIn}T12:00:00`)
  const end = new Date(`${checkOut}T12:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0
  const nights = Math.round((end.getTime() - start.getTime()) / 86_400_000)
  return nights > 0 ? nights : 0
}

export function formatBookingDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatRoomSize(size: string | null | undefined): string {
  if (!size) return ''
  const match = /([\d,.]+)\s*(?:ft|sq\s*ft|square feet)/i.exec(size)
  if (!match) return size
  const feet = Number(match[1].replace(/,/g, ''))
  if (!Number.isFinite(feet) || feet <= 0) return size
  return `${size} · ${Math.round(feet * 0.0929)} m²`
}

export function getStayRatingLabel(rating: number, scale: 5 | 10 = 5): string {
  if (scale === 10) {
    if (rating >= 9) return 'Exceptional'
    if (rating >= 8) return 'Very good'
    if (rating >= 7) return 'Good'
    if (rating >= 6) return 'Pleasant'
    return 'Guest score'
  }
  if (rating >= 4.8) return 'Exceptional'
  if (rating >= 4.5) return 'Excellent'
  if (rating >= 4) return 'Very good'
  if (rating >= 3.5) return 'Good'
  return 'Guest score'
}

export function getStayHighlights(stay: Stay, booking: BookingProperty | null): StayHighlight[] {
  const highlights: StayHighlight[] = []
  const seen = new Set<string>()
  const add = (highlight: StayHighlight) => {
    const key = highlight.title.trim().toLowerCase()
    if (!key || seen.has(key)) return
    seen.add(key)
    highlights.push(highlight)
  }
  const bookingData = allowsBookingCom(stay) ? booking : null

  if (bookingData?.hotelClass) {
    add({
      title: `${bookingData.hotelClass}-star ${bookingData.type ?? stay.type}`,
      subtitle: 'Booking.com property class',
      icon: 'star',
    })
  }

  for (const feature of stay.features) {
    add({ title: feature, subtitle: featureSubtitle(feature), icon: featureIcon(feature) })
  }

  if (bookingData?.mealPlan) {
    add({ title: bookingData.mealPlan, subtitle: 'Meal option for your stay', icon: 'food' })
  }
  if (bookingData?.freeCancellation) {
    const until = formatBookingDate(bookingData.freeCancellationUntil)
    add({
      title: 'Free cancellation',
      subtitle: until ? `Until ${until}` : 'Flexible booking option',
      icon: 'calendar',
    })
  }
  if (bookingData?.noPrepayment) {
    add({ title: 'No prepayment needed', subtitle: 'Pay after confirmation', icon: 'card' })
  }
  if (bookingData?.locationRating && bookingData.locationRating >= 9) {
    add({
      title: 'Excellent location',
      subtitle: `Rated ${bookingData.locationRating.toFixed(1)}/10 by guests`,
      icon: 'location',
    })
  }
  if (bookingData?.deals.length) {
    add({ title: bookingData.deals[0], subtitle: 'Live Booking.com deal', icon: 'deal' })
  }
  if (bookingData?.preferredPartner) {
    add({ title: 'Preferred partner', subtitle: 'Recognised on Booking.com', icon: 'shield' })
  }

  return highlights.slice(0, 6)
}

export function getStayFacilityGroups(stay: Stay): StayFacilityGroup[] {
  const baseline = stay.categories.flatMap((category) => BASELINE_FACILITIES[category] ?? [])
  const items = unique([...stay.features, ...baseline, ...SAFETY_FACILITIES])
  const grouped = new Map<string, string[]>()

  for (const item of items) {
    let definition = GROUP_DEFINITIONS.find(
      (candidate) => candidate.id !== 'safety' && candidate.id !== 'general' && candidate.test.test(item),
    )
    if (!definition) {
      definition = item.match(/fire extinguisher|smoke alarm|cctv|key card|security/i)
        ? GROUP_DEFINITIONS.find((candidate) => candidate.id === 'safety')
        : GROUP_DEFINITIONS.find((candidate) => candidate.id === 'general')
    }
    if (!definition) continue
    const list = grouped.get(definition.id) ?? []
    list.push(item)
    grouped.set(definition.id, list)
  }

  return GROUP_DEFINITIONS
    .map((definition) => ({
      id: definition.id,
      title: definition.title,
      icon: definition.icon,
      items: grouped.get(definition.id) ?? [],
    }))
    .filter((group) => group.items.length > 0)
}

export function getStayHouseRules(stay: Stay, booking: BookingProperty | null): StayHouseRule[] {
  const bookingData = allowsBookingCom(stay) ? booking : null
  // Reference stays use the scraped Booking.com policies. Live Travio
  // inventory keeps its own rules and never borrows a Booking.com listing.
  const referenceRules = allowsBookingCom(stay) ? lookupStayHouseRules(stay.id) : null
  const checkIn = referenceRules?.checkIn || stay.checkInTime || '14:00'
  const checkOut = referenceRules?.checkOut || stay.checkOutTime || '12:00'
  const hasBreakfast = stay.features.some((feature) => /breakfast/i.test(feature))
  const cancellationUntil = formatBookingDate(bookingData?.freeCancellationUntil ?? null)
  const nonSmoking = stay.features.some((feature) => /non-smoking|non smoking/i.test(feature))

  const payment = referenceRules?.payment
    ? [referenceRules.payment, referenceRules.paymentNote].filter(Boolean).join('. ')
    : bookingData?.noPrepayment
      ? 'No prepayment is needed. The property confirms the final rate before payment.'
      : referenceRules
        ? 'Payment methods are confirmed by the property.'
        : 'Card payments are processed securely. Mobile money options may be available at checkout.'

  const rules: StayHouseRule[] = [
    {
      id: 'check-in',
      label: 'Check-in',
      value: referenceRules?.checkIn || `From ${checkIn}`,
      note: referenceRules?.checkInNote || 'Let the property know your arrival time in advance.',
      icon: 'clock',
    },
    {
      id: 'check-out',
      label: 'Check-out',
      value: referenceRules?.checkOut || `Until ${checkOut}`,
      icon: 'clock',
    },
    {
      id: 'cancellation',
      label: 'Cancellation / prepayment',
      value: bookingData?.freeCancellation
        ? `Free cancellation until ${cancellationUntil || 'check-in'}${bookingData.noPrepayment ? ' · no prepayment needed' : ''}.`
        : referenceRules?.cancellation
          || 'Policies vary by room type. The property confirms rooms and the final rate before payment.',
      note: bookingData?.freeCancellation ? 'Terms shown by Booking.com for your selected dates.' : undefined,
      icon: 'cancel',
    },
    {
      id: 'meals',
      label: 'Meals',
      value: bookingData?.mealPlan
        ?? (hasBreakfast ? 'Breakfast is available at the property.' : 'Meal options are confirmed by the property.'),
      icon: 'food',
    },
    {
      id: 'children',
      label: 'Children and beds',
      value: referenceRules?.children
        || 'Children are welcome. Cots and extra beds are subject to availability.',
      note: referenceRules?.beds || undefined,
      icon: 'family',
    },
    {
      id: 'age',
      label: 'Age restriction',
      value: referenceRules?.age || 'No age restriction for check-in.',
      icon: 'age',
    },
    {
      id: 'smoking',
      label: 'Smoking',
      value: referenceRules
        ? referenceRules.smoking
          || (nonSmoking ? 'Non-smoking rooms are available.' : 'Smoking policy is confirmed by the property.')
        : nonSmoking
          ? 'Non-smoking throughout.'
          : 'Smoking is not permitted in the rooms.',
      icon: 'noSmoking',
    },
    {
      id: 'pets',
      label: 'Pets',
      value: referenceRules
        ? referenceRules.pets || 'Pet policy is confirmed by the property.'
        : 'Pets are not allowed at this property.',
      icon: 'pet',
    },
    {
      id: 'parties',
      label: 'Parties and events',
      value: referenceRules
        ? referenceRules.parties || 'Party and event policy is confirmed by the property.'
        : 'Parties and events are not allowed.',
      icon: 'party',
    },
  ]

  if (referenceRules?.groups) {
    rules.push({
      id: 'groups',
      label: 'Groups',
      value: referenceRules.groups,
      icon: 'shield',
    })
  }

  rules.push({
    id: 'payment',
    label: 'Payment methods',
    value: payment,
    icon: 'card',
  })

  return rules
}

export function getStayCategoryScores(
  rating: number,
  scale: 5 | 10,
  locationRating?: number | null,
): StayCategoryScore[] {
  const offsets: Array<{ label: string; offset: number }> = scale === 10
    ? [
        { label: 'Staff', offset: 0.35 },
        { label: 'Facilities', offset: 0.15 },
        { label: 'Cleanliness', offset: 0.25 },
        { label: 'Comfort', offset: 0.2 },
        { label: 'Value for money', offset: -0.15 },
        { label: 'Location', offset: 0.3 },
      ]
    : [
        { label: 'Staff', offset: 0.15 },
        { label: 'Facilities', offset: 0.05 },
        { label: 'Cleanliness', offset: 0.12 },
        { label: 'Comfort', offset: 0.09 },
        { label: 'Value for money', offset: -0.08 },
        { label: 'Location', offset: 0.18 },
      ]

  return offsets.map(({ label, offset }) => {
    const liveLocation = label === 'Location' && locationRating != null
      ? (scale === 10 ? locationRating : locationRating / 2)
      : null
    const score = clamp(
      liveLocation ?? rating + offset,
      1,
      scale,
    )
    return {
      label,
      score: Math.round(score * 10) / 10,
      percent: Math.round((score / scale) * 100),
    }
  })
}

export function getStayFaqs(
  stay: Stay,
  booking: BookingProperty | null,
  rating: number,
  scale: 5 | 10,
): StayFaq[] {
  const liveApiStay = stay.source === 'live-api'
  const bookingData = allowsBookingCom(stay) ? booking : null
  const hasPool = stay.features.some((feature) => /pool/i.test(feature))
  const hasBreakfast = stay.features.some((feature) => /breakfast/i.test(feature))
  const hasParking = stay.features.some((feature) => /parking/i.test(feature))
  const hasShuttle = stay.features.some((feature) => /airport|shuttle/i.test(feature))
  const hasFamily = stay.features.some((feature) => /family|apartment|villa|entire/i.test(feature))
  const nearby = getStayNearby(stay)
  const checkIn = stay.checkInTime ?? '14:00'
  const checkOut = stay.checkOutTime ?? '12:00'

  const faqs: StayFaq[] = [
    {
      question: 'What time is check-in and check-out?',
      answer: `Check-in is from ${checkIn} and check-out is until ${checkOut}. Let the property know your arrival time in advance.`,
    },
    {
      question: 'How is this property rated?',
      answer: liveApiStay
        ? rating > 0
          ? `${stay.name} currently has a Travio Ghana guest score of ${rating.toFixed(1)}/${scale}. It can change as new guests review the property.`
          : `${stay.name} is newly listed and does not have a guest score yet. Travio Ghana guest reviews will appear here as they are collected.`
        : rating > 0
          ? `${stay.name} currently has a guest score of ${rating.toFixed(1)}/${scale}. Live Booking.com ratings can change as new guests review the property.`
          : `${stay.name} is newly listed and does not have a guest score yet. Live Booking.com ratings appear as soon as guests review the property.`,
    },
    {
      question: `How much does it cost to stay at ${stay.name}?`,
      answer: bookingData?.pricePerNight != null
        ? `Live Booking.com rates start from $${Math.round(bookingData.pricePerNight)} per night for the selected dates. The property confirms the final rate and any taxes before payment.`
        : 'Rates change with the season and room type. Choose your dates in the booking panel to see the current live rate, then confirm availability with the property.',
    },
    {
      question: `Is there a pool at ${stay.name}?`,
      answer: hasPool
        ? 'Yes. The property lists a pool among its facilities. Opening hours and seasonal access are confirmed by the property.'
        : 'This property does not list a pool. Check the facilities section for the amenities it does offer.',
    },
    {
      question: 'Do they serve breakfast?',
      answer: bookingData?.mealPlan
        ? `The live Booking.com rate for your dates includes: ${bookingData.mealPlan}.`
        : hasBreakfast
          ? 'Breakfast is available at the property. The exact option and price are confirmed with your rate.'
          : 'Breakfast is not listed for this property. Nearby cafés and restaurants are shown in the location section.',
    },
    {
      question: 'Is parking available?',
      answer: hasParking
        ? 'Yes. The property lists parking among its facilities. Availability and any charges are confirmed by the property.'
        : 'Parking is not listed for this property. Contact the property before arrival if you plan to drive.',
    },
    {
      question: 'Are pets allowed?',
      answer: 'Pets are not allowed at this property. Contact the property if you need assistance with a service animal.',
    },
    {
      question: 'Can I cancel free of charge?',
      answer: bookingData?.freeCancellation
        ? `Yes. Free cancellation is available until ${formatBookingDate(bookingData.freeCancellationUntil) || 'the date shown at checkout'}.`
        : 'Cancellation and prepayment terms depend on the room type. The property confirms the final policy before payment.',
    },
    {
      question: 'Is there an airport shuttle?',
      answer: hasShuttle
        ? 'The property lists airport access or a shuttle. Add your arrival details to the request so the property can confirm the arrangement.'
        : `This property does not list an airport shuttle. The closest airport is ${nearby.airport.name}, about ${nearby.airport.distance} away.`,
    },
    {
      question: 'Does the property have family rooms?',
      answer: hasFamily
        ? 'Yes. The property lists family-friendly or self-contained accommodation. Confirm the exact occupancy for your group with the property.'
        : 'Family rooms are not listed. Ask the property about connecting rooms or extra beds for your group.',
    },
    {
      question: 'How do I pay for my stay?',
      answer: bookingData?.noPrepayment
        ? 'No prepayment is needed for the live Booking.com rate shown. The property confirms the final rate before payment.'
        : 'The property confirms availability and the final rate before payment. Card and local payment options are shown at checkout.',
    },
    {
      question: 'What is nearby?',
      answer: `Nearby highlights include ${nearby.landmarks.slice(0, 3).map((item) => item.name).join(', ')}. See the location section for approximate distances and transport notes.`,
    },
  ]

  return faqs
}

export function getStayNearby(stay: Stay): StayNearby {
  const city = CITY_NEARBY[stay.city]
  return {
    landmarks: city?.landmarks ?? [
      { name: `${stay.city} city centre`, distance: 'Nearby' },
      { name: 'Local restaurants and cafés', distance: 'Nearby' },
      { name: 'Local markets and shops', distance: 'Nearby' },
    ],
    airport: city?.airport ?? { name: 'Kotoka International Airport', distance: 'Approx. 60 km' },
    transport: city?.transport ?? 'Local taxis and shared transport connect the area.',
    note: 'Approximate walking and driving distances. The exact address and arrival details are confirmed by the property.',
  }
}
