import stay1 from '../assets/stays/stay-1.webp'
import stay2 from '../assets/stays/stay-2.webp'
import stay3 from '../assets/stays/stay-3.webp'
import stay4 from '../assets/stays/stay-4.webp'
import stay5 from '../assets/stays/stay-5.webp'
import stay6 from '../assets/stays/stay-6.webp'

/**
 * Stays catalogue.
 *
 * The reference prototype ships a fixed Ghana catalogue: real property names
 * and locations, with illustrative photos, prices, ratings and availability.
 * This file is the single source for that prototype data. `useStays` reads it
 * behind the same filter/sort signature a live catalogue endpoint will use, so
 * swapping in the supplier API later is a data-layer change, not a UI rewrite.
 */

export const STAY_PHOTOS = [stay1, stay2, stay3, stay4, stay5, stay6]

/** Reference prices are quoted in GHS; the storefront displays its own currency. */
export const STAY_GHS_PER_USD = 15.5

export function stayPriceUsd(stay: Pick<Stay, 'priceGhs'>): number {
  return Math.round(stay.priceGhs / STAY_GHS_PER_USD)
}

export type StayCategoryId =
  | 'hotels'
  | 'apartments'
  | 'beach-resorts'
  | 'guest-houses'
  | 'boutique-stays'
  | 'villas'

export interface StayCategory {
  id: StayCategoryId
  label: string
  image: string
}

export const STAY_CATEGORIES: StayCategory[] = [
  { id: 'hotels', label: 'Hotels', image: stay1 },
  { id: 'apartments', label: 'Apartments', image: stay2 },
  { id: 'beach-resorts', label: 'Beach Resorts', image: stay3 },
  { id: 'guest-houses', label: 'Guest Houses', image: stay4 },
  { id: 'boutique-stays', label: 'Boutique Stays', image: stay5 },
  { id: 'villas', label: 'Villas', image: stay6 },
]

export interface Stay {
  id: string
  slug: string
  name: string
  city: string
  area: string
  region: string
  type: string
  categories: StayCategoryId[]
  features: string[]
  priceGhs: number
  rating: number
  reviewCount: number
  description: string
  photos: string[]
}

/** Every stay carries a five-photo gallery, cycling through the reference set. */
function photosFor(index: number): string[] {
  return Array.from({ length: 5 }, (_, offset) => STAY_PHOTOS[(index + offset) % STAY_PHOTOS.length])
}

type StaySeed = Omit<Stay, 'photos'>

const STAY_SEEDS: StaySeed[] = [
  {
    id: 'kempinski-accra',
    slug: 'kempinski-hotel-gold-coast-city',
    name: 'Kempinski Hotel Gold Coast City',
    city: 'Accra',
    area: 'Ridge',
    region: 'Greater Accra',
    type: 'Luxury Hotel',
    categories: ['hotels'],
    features: ['Outdoor pool', 'Spa', 'City centre'],
    priceGhs: 3850,
    rating: 4.8,
    reviewCount: 298,
    description:
      "A five-star city hotel in Accra's central business district, close to major cultural and government landmarks.",
  },
  {
    id: 'labadi-beach-hotel',
    slug: 'labadi-beach-hotel',
    name: 'Labadi Beach Hotel',
    city: 'Accra',
    area: 'La',
    region: 'Greater Accra',
    type: 'Beach Hotel',
    categories: ['hotels', 'beach-resorts'],
    features: ['Private beach', 'Pool', 'Breakfast available'],
    priceGhs: 2950,
    rating: 4.7,
    reviewCount: 426,
    description:
      'A landmark beachfront hotel in La with landscaped gardens, leisure facilities and convenient access to central Accra.',
  },
  {
    id: 'movenpick-accra',
    slug: 'movenpick-ambassador-hotel-accra',
    name: 'Mövenpick Ambassador Hotel Accra',
    city: 'Accra',
    area: 'Central Business District',
    region: 'Greater Accra',
    type: 'Luxury Hotel',
    categories: ['hotels'],
    features: ['Large pool', 'Spa', 'Executive lounge'],
    priceGhs: 3200,
    rating: 4.7,
    reviewCount: 351,
    description:
      "A five-star city-centre stay set among gardens, within easy reach of Makola Market and Accra's business district.",
  },
  {
    id: 'accra-marriott',
    slug: 'accra-marriott-hotel',
    name: 'Accra Marriott Hotel',
    city: 'Accra',
    area: 'Airport City',
    region: 'Greater Accra',
    type: 'Airport Hotel',
    categories: ['hotels'],
    features: ['Airport access', 'Pool', 'Fitness centre'],
    priceGhs: 3050,
    rating: 4.6,
    reviewCount: 214,
    description:
      'A modern hotel in Airport City, convenient for Kotoka International Airport and business travel.',
  },
  {
    id: 'kwarleyz-residence',
    slug: 'kwarleyz-residence',
    name: 'Kwarleyz Residence',
    city: 'Accra',
    area: 'Airport Residential',
    region: 'Greater Accra',
    type: 'Serviced Apartment',
    categories: ['apartments'],
    features: ['Apartment suites', 'Pool', 'Kitchenette'],
    priceGhs: 2100,
    rating: 4.7,
    reviewCount: 166,
    description:
      'Upscale serviced apartments in Airport Residential Area with hotel-style facilities for short and extended stays.',
  },
  {
    id: 'number-one-oxford',
    slug: 'number-one-oxford-street-hotel-suites',
    name: 'Number One Oxford Street Hotel & Suites',
    city: 'Accra',
    area: 'Osu',
    region: 'Greater Accra',
    type: 'Hotel & Suites',
    categories: ['hotels', 'apartments', 'boutique-stays'],
    features: ['Central location', 'Pool', 'Suite options'],
    priceGhs: 2450,
    rating: 4.6,
    reviewCount: 138,
    description:
      'Contemporary suites on Oxford Street in Osu, close to restaurants, nightlife and central Accra attractions.',
  },
  {
    id: 'alisa-north-ridge',
    slug: 'alisa-hotel-north-ridge',
    name: 'Alisa Hotel North Ridge',
    city: 'Accra',
    area: 'North Ridge',
    region: 'Greater Accra',
    type: 'City Hotel',
    categories: ['hotels'],
    features: ['Pool', 'Restaurant', 'Business facilities'],
    priceGhs: 1850,
    rating: 4.5,
    reviewCount: 242,
    description:
      'A well-known North Ridge hotel serving leisure, conference and business travellers in Accra.',
  },
  {
    id: 'aqua-safari',
    slug: 'aqua-safari-resort',
    name: 'Aqua Safari Resort',
    city: 'Ada',
    area: 'Big Ada',
    region: 'Greater Accra',
    type: 'River Resort',
    categories: ['hotels', 'beach-resorts'],
    features: ['Riverfront', 'Pool', 'Water activities'],
    priceGhs: 2300,
    rating: 4.7,
    reviewCount: 319,
    description:
      'A riverfront leisure resort in Ada offering waterside rooms, activities and a relaxed weekend setting.',
  },
  {
    id: 'lemon-beach',
    slug: 'lemon-beach-resort',
    name: 'Lemon Beach Resort',
    city: 'Elmina',
    area: 'Elmina',
    region: 'Central',
    type: 'Beach Resort',
    categories: ['beach-resorts'],
    features: ['Oceanfront', 'Pool', 'Near Elmina Castle'],
    priceGhs: 1650,
    rating: 4.7,
    reviewCount: 187,
    description:
      'An oceanfront resort near Elmina, suited to Central Region heritage trips and relaxed coastal stays.',
  },
  {
    id: 'oak-plaza-kumasi',
    slug: 'oak-plaza-suites',
    name: 'Oak Plaza Suites',
    city: 'Kumasi',
    area: 'Danyame',
    region: 'Ashanti',
    type: 'Hotel & Suites',
    categories: ['apartments'],
    features: ['Suite rooms', 'Pool', 'Central Kumasi'],
    priceGhs: 1450,
    rating: 4.5,
    reviewCount: 94,
    description:
      "A suite-style stay in Kumasi with access to the city's business, cultural and dining areas.",
  },
  {
    id: 'zaina-lodge',
    slug: 'zaina-lodge',
    name: 'Zaina Lodge',
    city: 'Mole',
    area: 'Mole National Park',
    region: 'Savannah',
    type: 'Safari Lodge',
    categories: ['boutique-stays'],
    features: ['Wildlife views', 'Pool', 'Safari access'],
    priceGhs: 4100,
    rating: 4.8,
    reviewCount: 173,
    description:
      'A safari lodge overlooking the landscape of Mole National Park, designed for wildlife and nature stays.',
  },
  {
    id: 'maaha-beach',
    slug: 'maaha-beach-resort',
    name: 'Maaha Beach Resort',
    city: 'Beyin',
    area: 'Western Region coast',
    region: 'Western',
    type: 'Beach Resort',
    categories: ['beach-resorts'],
    features: ['Beach access', 'Pool', 'Spa'],
    priceGhs: 1950,
    rating: 4.6,
    reviewCount: 129,
    description:
      "A coastal resort in Ghana's Western Region, convenient for beach holidays and Nzulezu-area excursions.",
  },
  {
    id: 'volta-serene',
    slug: 'volta-serene-hotel',
    name: 'Volta Serene Hotel',
    city: 'Ho',
    area: 'Ho',
    region: 'Volta',
    type: 'Hotel',
    categories: ['hotels'],
    features: ['Mountain views', 'Pool', 'Conference facilities'],
    priceGhs: 1350,
    rating: 4.6,
    reviewCount: 151,
    description:
      'A hotel in Ho offering leisure and business stays with views across the Volta Region landscape.',
  },
  {
    id: 'mac-dic-royal',
    slug: 'mac-dic-royal-plaza-hotel',
    name: 'Mac-Dic Royal Plaza Hotel',
    city: 'Koforidua',
    area: 'Koforidua',
    region: 'Eastern',
    type: 'Hotel',
    categories: ['hotels'],
    features: ['Pool', 'Restaurant', 'Conference facilities'],
    priceGhs: 1180,
    rating: 4.5,
    reviewCount: 104,
    description:
      'A full-service hotel in Koforidua serving visitors to the Eastern Region capital.',
  },
  {
    id: 'eusbett-sunyani',
    slug: 'eusbett-hotel',
    name: 'Eusbett Hotel',
    city: 'Sunyani',
    area: 'Sunyani',
    region: 'Bono',
    type: 'Hotel',
    categories: ['hotels'],
    features: ['Pool', 'Restaurant', 'Event facilities'],
    priceGhs: 1220,
    rating: 4.5,
    reviewCount: 138,
    description:
      'A well-known hotel in Sunyani with accommodation, dining and event facilities.',
  },
  {
    id: 'mariam-tamale',
    slug: 'mariam-hotel',
    name: 'Mariam Hotel',
    city: 'Tamale',
    area: 'Tamale',
    region: 'Northern',
    type: 'Hotel',
    categories: ['hotels'],
    features: ['Pool', 'Restaurant', 'Central location'],
    priceGhs: 980,
    rating: 4.4,
    reviewCount: 92,
    description:
      'A hotel in Tamale providing a convenient base for city stays and travel across northern Ghana.',
  },
  {
    id: 'akayet-bolgatanga',
    slug: 'akayet-hotel',
    name: 'Akayet Hotel',
    city: 'Bolgatanga',
    area: 'Bolgatanga',
    region: 'Upper East',
    type: 'Hotel',
    categories: ['hotels'],
    features: ['Pool', 'Restaurant', 'Conference facilities'],
    priceGhs: 1020,
    rating: 4.5,
    reviewCount: 88,
    description:
      'A hotel in Bolgatanga serving leisure and business travellers visiting the Upper East Region.',
  },
  {
    id: 'osu-garden-guest-house',
    slug: 'osu-garden-guest-house',
    name: 'Osu Garden Guest House',
    city: 'Accra',
    area: 'Osu',
    region: 'Greater Accra',
    type: 'Guest House',
    categories: ['guest-houses'],
    features: ['Garden', 'Breakfast available', 'Free Wi-Fi'],
    priceGhs: 850,
    rating: 4.5,
    reviewCount: 76,
    description:
      'A quiet garden guest house in Osu, walking distance from restaurants, nightlife and the Oxford Street shops.',
  },
  {
    id: 'cape-coast-heritage-inn',
    slug: 'cape-coast-heritage-inn',
    name: 'Cape Coast Heritage Inn',
    city: 'Cape Coast',
    area: 'Cape Coast',
    region: 'Central',
    type: 'Guest House',
    categories: ['guest-houses'],
    features: ['Breakfast available', 'Free Wi-Fi', 'Free parking'],
    priceGhs: 720,
    rating: 4.6,
    reviewCount: 88,
    description:
      'A welcoming guest house in Cape Coast, well placed for the castle, Elmina and the town centre.',
  },
  {
    id: 'aburi-hills-retreat',
    slug: 'aburi-hills-retreat',
    name: 'Aburi Hills Retreat',
    city: 'Aburi',
    area: 'Aburi',
    region: 'Eastern',
    type: 'Villa',
    categories: ['villas', 'boutique-stays'],
    features: ['Mountain views', 'Private garden', 'Breakfast available'],
    priceGhs: 1650,
    rating: 4.8,
    reviewCount: 64,
    description:
      'A private hillside retreat in Aburi with garden views, cool mountain air and easy access to the botanical gardens.',
  },
  {
    id: 'elmina-ocean-view',
    slug: 'elmina-ocean-view-hotel',
    name: 'Elmina Ocean View Hotel',
    city: 'Elmina',
    area: 'Elmina',
    region: 'Central',
    type: 'Beach Hotel',
    categories: ['hotels', 'beach-resorts'],
    features: ['Ocean views', 'Pool', 'Near Elmina Castle'],
    priceGhs: 1450,
    rating: 4.6,
    reviewCount: 112,
    description:
      'A relaxed coastal hotel in Elmina with ocean-facing rooms and a pool, close to the castle and harbour.',
  },
  {
    id: 'tamale-savannah-suites',
    slug: 'tamale-savannah-suites',
    name: 'Tamale Savannah Suites',
    city: 'Tamale',
    area: 'Tamale',
    region: 'Northern',
    type: 'Serviced Apartment',
    categories: ['apartments'],
    features: ['Kitchenette', 'Free Wi-Fi', 'Free parking'],
    priceGhs: 780,
    rating: 4.4,
    reviewCount: 57,
    description:
      'Comfortable serviced apartment suites in Tamale for longer stays and northern Ghana itineraries.',
  },
  {
    id: 'kumasi-royal-apartments',
    slug: 'kumasi-royal-apartments',
    name: 'Kumasi Royal Apartments',
    city: 'Kumasi',
    area: 'Danyame',
    region: 'Ashanti',
    type: 'Apartment',
    categories: ['apartments'],
    features: ['Entire apartment', 'Kitchenette', 'Free parking'],
    priceGhs: 920,
    rating: 4.5,
    reviewCount: 71,
    description:
      'Spacious self-contained apartments in a quiet Kumasi neighbourhood, ideal for families and longer visits.',
  },
  {
    id: 'volta-riverside-lodge',
    slug: 'volta-riverside-lodge',
    name: 'Volta Riverside Lodge',
    city: 'Ho',
    area: 'Ho',
    region: 'Volta',
    type: 'Lodge',
    categories: ['boutique-stays', 'villas'],
    features: ['River views', 'Private terrace', 'Breakfast available'],
    priceGhs: 1100,
    rating: 4.7,
    reviewCount: 83,
    description:
      'A small riverside lodge near Ho with private terraces and a quiet base for exploring the Volta Region.',
  },
  {
    id: 'airport-residential-hotel',
    slug: 'airport-residential-hotel',
    name: 'Airport Residential Hotel',
    city: 'Accra',
    area: 'Airport Residential',
    region: 'Greater Accra',
    type: 'Hotel',
    categories: ['hotels'],
    features: ['Airport shuttle', 'Pool', 'Free Wi-Fi'],
    priceGhs: 1750,
    rating: 4.5,
    reviewCount: 94,
    description:
      'A convenient Airport Residential hotel with shuttle access, a pool and easy connections across Accra.',
  },
  {
    id: 'east-legon-serviced-apartments',
    slug: 'east-legon-serviced-apartments',
    name: 'East Legon Serviced Apartments',
    city: 'Accra',
    area: 'East Legon',
    region: 'Greater Accra',
    type: 'Serviced Apartment',
    categories: ['apartments'],
    features: ['Entire apartment', 'Pool', 'Kitchenette'],
    priceGhs: 1250,
    rating: 4.6,
    reviewCount: 68,
    description:
      'Modern serviced apartments in East Legon with a shared pool and easy access to restaurants and shops.',
  },
  {
    id: 'cantonments-boutique-hotel',
    slug: 'cantonments-boutique-hotel',
    name: 'Cantonments Boutique Hotel',
    city: 'Accra',
    area: 'Cantonments',
    region: 'Greater Accra',
    type: 'Boutique Hotel',
    categories: ['hotels', 'boutique-stays'],
    features: ['Boutique rooms', 'Breakfast available', 'Free Wi-Fi'],
    priceGhs: 1950,
    rating: 4.7,
    reviewCount: 102,
    description:
      'An intimate boutique hotel in Cantonments with individually styled rooms and a quiet garden setting.',
  },
  {
    id: 'labone-villas',
    slug: 'labone-villas',
    name: 'Labone Villas',
    city: 'Accra',
    area: 'Labone',
    region: 'Greater Accra',
    type: 'Villa',
    categories: ['villas'],
    features: ['Entire villa', 'Private pool', 'Free parking'],
    priceGhs: 2200,
    rating: 4.9,
    reviewCount: 45,
    description:
      'A private villa in Labone with its own pool and outdoor living space, suited to families and small groups.',
  },
]

export const STAYS: Stay[] = STAY_SEEDS.map((stay, index) => ({
  ...stay,
  photos: photosFor(index),
}))

export const STAYS_BY_SLUG = new Map(STAYS.map((stay) => [stay.slug, stay]))
export const STAYS_BY_ID = new Map(STAYS.map((stay) => [stay.id, stay]))

export interface StayPlace {
  name: string
  subtitle: string
  region: string
  kind: 'city' | 'area' | 'region'
}

function buildStayPlaces(): StayPlace[] {
  const places = new Map<string, StayPlace>()

  for (const stay of STAYS) {
    const regionName = `${stay.region} Region`
    if (!places.has(regionName)) {
      places.set(regionName, {
        name: regionName,
        subtitle: 'Region in Ghana',
        region: stay.region,
        kind: 'region',
      })
    }
    if (!places.has(stay.city)) {
      places.set(stay.city, {
        name: stay.city,
        subtitle: `${stay.region} Region, Ghana`,
        region: stay.region,
        kind: 'city',
      })
    }
    if (stay.area !== stay.city && !places.has(stay.area)) {
      places.set(stay.area, {
        name: stay.area,
        subtitle: `Area in ${stay.city}, ${stay.region} Region`,
        region: stay.region,
        kind: 'area',
      })
    }
  }

  const kindOrder: Record<StayPlace['kind'], number> = { city: 0, area: 1, region: 2 }
  return Array.from(places.values()).sort(
    (a, b) => kindOrder[a.kind] - kindOrder[b.kind] || a.name.localeCompare(b.name),
  )
}

export const STAY_PLACES = buildStayPlaces()

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function searchStayPlaces(query: string, limit = 8): StayPlace[] {
  const needle = normalise(query)
  if (!needle) return STAY_PLACES.slice(0, limit)

  const scored = STAY_PLACES.map((place) => {
    const name = normalise(place.name)
    let score = 0
    if (name === needle) score = 100
    else if (name.startsWith(needle)) score = 80
    else if (name.includes(needle)) score = 60
    else if (normalise(place.subtitle).includes(needle)) score = 40
    return { place, score }
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name))

  return scored.slice(0, limit).map((entry) => entry.place)
}

export interface StayReview {
  id: string
  stayId: string
  author: string
  date: string
  headline: string
  body: string
  rating: number
  source: 'TripAdvisor' | 'Booking.com' | 'Google'
}

export const STAY_REVIEWS: StayReview[] = [
  {
    id: 'review-kempinski',
    stayId: 'kempinski-accra',
    author: 'Heights B',
    date: 'Aug 2026',
    headline: 'A beautiful stay',
    body: 'The property was comfortable, well located and exactly what we needed for our stay in Ghana.',
    rating: 5,
    source: 'TripAdvisor',
  },
  {
    id: 'review-labadi',
    stayId: 'labadi-beach-hotel',
    author: 'Simone J',
    date: 'Jul 2026',
    headline: 'Comfortable and welcoming',
    body: 'From check-in to departure, the team was warm, organised and helpful throughout.',
    rating: 5,
    source: 'Booking.com',
  },
  {
    id: 'review-zaina',
    stayId: 'zaina-lodge',
    author: 'Jeanine D',
    date: 'Jul 2026',
    headline: 'Excellent location',
    body: 'The room, facilities and location made it very easy to explore the area.',
    rating: 5,
    source: 'TripAdvisor',
  },
  {
    id: 'review-kwarleyz',
    stayId: 'kwarleyz-residence',
    author: 'Reg T',
    date: 'Jun 2026',
    headline: 'Wonderful service',
    body: 'A welcoming stay with thoughtful service and comfortable spaces.',
    rating: 5,
    source: 'Google',
  },
  {
    id: 'review-lemon',
    stayId: 'lemon-beach',
    author: 'Jennifer B',
    date: 'Jun 2026',
    headline: 'Would stay again',
    body: 'Everything was smooth and the property matched the description. We would book again.',
    rating: 5,
    source: 'Booking.com',
  },
]

/** Amenities offered as search filters. Matched case-insensitively. */
export const STAY_AMENITIES = [
  'Pool',
  'Breakfast available',
  'Free Wi-Fi',
  'Airport shuttle',
  'Free parking',
  'Spa',
  'Fitness centre',
  'Kitchenette',
] as const
