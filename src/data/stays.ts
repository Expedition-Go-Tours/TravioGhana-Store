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

export function stayPriceUsd(stay: Pick<Stay, 'priceGhs' | 'priceUsd'>): number {
  if (typeof stay.priceUsd === 'number' && Number.isFinite(stay.priceUsd) && stay.priceUsd > 0) {
    return Math.round(stay.priceUsd)
  }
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

/**
 * Where this property lives on Booking.com. The detail page uses this to ask
 * the server-side SerpApi route for live rates; the property id makes the
 * match reliable, while `query` is the fallback used by the city-first search.
 */
export interface StayBookingSource {
  propertyId?: number
  slug?: string
  query?: string
}

export interface StayRoomPlan {
  id: string
  name: string
  priceGhs?: number
  priceUsd?: number
  minStay?: number | null
  maxStay?: number | null
  cancellationPolicy?: Record<string, unknown>
}

export interface StayRoom {
  id: string
  name: string
  kind?: string
  count?: number
  adults?: number
  children?: number
  beds?: string | null
  size?: string | number | null
  bathroom?: string | null
  meal?: string | null
  amenities?: string[]
  priceGhs?: number
  priceUsd?: number
  cancellationPolicy?: Record<string, unknown>
  ratePlans?: StayRoomPlan[]
}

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
  /** Live USD price for a Stays API listing; mock stays only carry GHS. */
  priceUsd?: number
  rating: number
  reviewCount: number
  description: string
  photos: string[]
  /** Booking.com thumbnail used as the card image for replaced match entries. */
  coverPhoto?: string
  /** Reference catalogue entries are not Travio live inventory. */
  source?: 'reference' | 'live-api'
  /** Optional street address; the Booking.com API provides the live one. */
  address?: string
  /** Local fallback policies until the partner confirms them. */
  checkInTime?: string
  checkOutTime?: string
  /** City/area-level fallback pin; live coordinates override it. */
  coordinates?: { lat: number; lng: number }
  booking?: StayBookingSource
  /** Live Travio inventory details; reference catalogue entries leave these unset. */
  roomCount?: number
  maxGuests?: number
  rooms?: StayRoom[]
  /** Live API timestamps; reference catalogue entries leave these unset. */
  createdAt?: string | null
  updatedAt?: string | null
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
    booking: {
      propertyId: 1584216,
      slug: 'kempinski-gold-coast-city',
      query: 'Kempinski Hotel Gold Coast City',
    },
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
    booking: {
      propertyId: 548232,
      slug: 'labadi-beach',
      query: 'Labadi Beach Hotel',
    },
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
    booking: {
      propertyId: 724161,
      slug: 'mapvenpick-ambassador-accra-accra',
      query: 'Mövenpick Ambassador Hotel Accra',
    },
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
    booking: {
      propertyId: 3426771,
      slug: 'accra-marriott',
      query: 'Accra Marriott Hotel',
    },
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
    booking: {
      propertyId: 3972545,
      slug: 'kwarleyz-residence',
      query: 'Kwarleyz Residence',
    },
  },
  {
    id: 'roots-hotel-apartment',
    slug: 'roots-hotel-apartment',
    name: 'Roots Hotel Apartment',
    city: 'Accra',
    area: 'Osu',
    region: 'Greater Accra',
    type: 'Condo Hotel',
    categories: ['apartments', 'hotels'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 1076,
    priceUsd: 69.45,
    rating: 4.4,
    reviewCount: 78,
    description: 'A condo hotel off Oxford Street in Osu, Accra.',
    address: 'Osu, Off Oxford street',
    coordinates: { lat: 5.56417315156175, lng: -0.180011570955685 },
    booking: {
      propertyId: 548083,
      slug: 'roots-apartment',
      query: 'Roots Hotel Apartment',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/16859659.jpg?k=08afa078c49b9b2783bb1f529a5488e63047acb362d440e5cecc85b07bb5978b&o=',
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
    booking: {
      propertyId: 548075,
      slug: 'alisa',
      query: 'Alisa Hotel North Ridge',
    },
  },
  {
    id: 'peace-holiday-resort',
    slug: 'peace-holiday-resort',
    name: 'Peace Holiday Resort',
    city: 'Ada',
    area: 'Big Ada',
    region: 'Greater Accra',
    type: 'River Resort',
    categories: ['beach-resorts', 'hotels'],
    features: [
      'Pool',
      'Free Wi-Fi',
      'Breakfast available',
    ],
    priceGhs: 1334,
    priceUsd: 86.09,
    rating: 0,
    reviewCount: 0,
    description: 'A river resort in Ada, Greater Accra.',
    address: 'Soli Korpe/ Ada Foah 147',
    coordinates: { lat: 5.7827261, lng: 0.6271722 },
    booking: {
      propertyId: 17612135,
      slug: 'peace-holiday-resort-ada-accra',
      query: 'Peace Holiday Resort',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/936688548.jpg?k=f82d93dffd950a27da403f4246a76d1198916506140ab7388fa9e691e3c85a6d&o=',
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
    booking: {
      propertyId: 3517748,
      slug: 'lemon-beach-resort-elmina',
      query: 'Lemon Beach Resort',
    },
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
    booking: {
      propertyId: 2681280,
      slug: 'oak-plaza-suites',
      query: 'Oak Plaza Suites',
    },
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
    booking: {
      propertyId: 1534692,
      slug: 'zaina-lodge',
      query: 'Zaina Lodge',
    },
  },
  {
    id: 'maaha-beach',
    slug: 'maaha-beach-resort',
    name: 'Maaha Beach Resort',
    city: 'Ellembelle',
    area: 'Ellembelle',
    region: 'Western',
    type: 'Beach Resort',
    categories: ['beach-resorts'],
    features: [
      'Beach access',
      'Free Wi-Fi',
      'Restaurant',
    ],
    priceGhs: 2018,
    priceUsd: 130.21,
    rating: 3.5,
    reviewCount: 1,
    description: 'A beach resort on the Western Region coast near Beyin and Nzulezu.',
    address: 'Wasoi',
    coordinates: { lat: 5.0969934, lng: -2.4208713 },
    booking: {
      propertyId: 16553427,
      slug: 'maaha-beach-resort-anokyi',
      query: 'Maaha Beach Resort',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/875006254.jpg?k=706e3b7cb72011e131daa70860f9d809f619145c9c4dabbeaa47ce9929951ffd&o=',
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
    booking: {
      propertyId: 15239826,
      slug: 'volta-serene-ho',
      query: 'Volta Serene Hotel',
    },
  },
  {
    id: 'brymac-hotel',
    slug: 'brymac-hotel',
    name: 'BryMac Hotel',
    city: 'Koforidua',
    area: 'Koforidua',
    region: 'Eastern',
    type: 'Hotel',
    categories: ['hotels'],
    features: [
      'Free Wi-Fi',
      'Breakfast available',
      'Free parking',
    ],
    priceGhs: 532,
    priceUsd: 34.31,
    rating: 4.5,
    reviewCount: 48,
    description: 'A hotel in Koforidua, Eastern Region.',
    address: 'WAEC, Old Estate',
    coordinates: { lat: 6.09306683989, lng: -0.271352543978 },
    booking: {
      propertyId: 11205579,
      slug: 'brymac',
      query: 'BryMac Hotel',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/512284973.jpg?k=7b7a19effceb2e5b67f8c72588979957b88ed2219bfaf5f949e8fff107834904&o=',
  },
  {
    id: 'mvh-apartment-sunyani',
    slug: 'mvh-apartment-sunyani',
    name: 'MVH Apartment - 2 Bedroom Unit',
    city: 'Sunyani',
    area: 'Sunyani',
    region: 'Bono',
    type: 'Apartment',
    categories: ['apartments'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 447,
    priceUsd: 28.82,
    rating: 4.9,
    reviewCount: 33,
    description: 'A two-bedroom apartment in Sunyani, Bono Region.',
    address: 'Baaniaba Rd, near Veterinary Office',
    coordinates: { lat: 7.330665542562, lng: -2.331867132555 },
    booking: {
      propertyId: 9099542,
      slug: '2-bedroom-vacation-home-with-free-parking-space',
      query: 'MVH Apartment - 2 Bedroom Unit',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/645764344.jpg?k=f97705ba96589f3171d205765d8a2e213caa1ff07a95507b5f3bc9ec2836d31e&o=',
  },
  {
    id: 'jeyads-lodge',
    slug: 'jeyads-lodge',
    name: 'Jeyads Lodge',
    city: 'Tamale',
    area: 'Tamale',
    region: 'Northern',
    type: 'Hotel',
    categories: ['hotels'],
    features: [
      'Free Wi-Fi',
      'Breakfast available',
      'Free parking',
    ],
    priceGhs: 790,
    priceUsd: 50.94,
    rating: 4.0,
    reviewCount: 44,
    description: 'A hotel in Tamale, Northern Region.',
    address: 'Salaga Road about 200 metres from the Vittin Police Barrier and behind Naagamni (Legacy Service Station), Tamale',
    coordinates: { lat: 9.390712, lng: -0.816132 },
    booking: {
      propertyId: 3738889,
      slug: 'jeyads-lodge',
      query: 'Jeyads Lodge',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/186055007.jpg?k=7302430dfd107236cf71d5b44e99b008733c204fbc5b273471a77233641d5df8&o=',
  },
  {
    id: 'keloma-homes',
    slug: 'keloma-homes',
    name: 'Keloma Homes',
    city: 'Bolgatanga',
    area: 'Bolgatanga',
    region: 'Upper East',
    type: 'Apartment',
    categories: ['apartments'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 1781,
    priceUsd: 114.89,
    rating: 4.3,
    reviewCount: 3,
    description: 'A Booking.com-listed apartment in Bolgatanga, Upper East Region.',
    address: 'R434+VXQ Keloma Guesthouse, Bolgatanga Keloma Guesthouse, Yikene',
    coordinates: { lat: 10.8047175, lng: -0.8935867 },
    booking: {
      propertyId: 14937784,
      slug: 'keloma-homes',
      query: 'Keloma Homes',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/747274552.jpg?k=50a9cdde32985c2c4a52fb9e21e9a960efe8d3ffba69ebaf65091576f7084562&o=',
  },
  {
    id: 'the-ritzz-exclusive-guest-house',
    slug: 'the-ritzz-exclusive-guest-house',
    name: 'The Ritzz Exclusive Guest House',
    city: 'Accra',
    area: 'Osu',
    region: 'Greater Accra',
    type: 'Guest House',
    categories: ['guest-houses'],
    features: [
      'Free Wi-Fi',
      'Breakfast available',
      'Free parking',
    ],
    priceGhs: 1046,
    priceUsd: 67.51,
    rating: 4.2,
    reviewCount: 81,
    description: 'A guest house in Osu, Accra, just off Oxford Street.',
    address: 'F530/1 Dr Ester Ocloo St, Osu, Off Oxford Street, Ghana',
    coordinates: { lat: 5.56245847962327, lng: -0.184644633868402 },
    booking: {
      propertyId: 2733319,
      slug: 'the-ritzz-exclusive-guest-house',
      query: 'The Ritzz Exclusive Guest House',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/853890180.jpg?k=310233ba1fac2d286dcfebc2c14ee577d4cf6f708b683699895269b2a382e000&o=',
  },
  {
    id: 'cape-coast-travellers-inn',
    slug: 'cape-coast-travellers-inn',
    name: 'Cape Coast Travellers\' Inn',
    city: 'Cape Coast',
    area: 'Cape Coast',
    region: 'Central',
    type: 'Guest House',
    categories: ['guest-houses'],
    features: [
      'Free Wi-Fi',
      'Breakfast available',
      'Free parking',
    ],
    priceGhs: 1009,
    priceUsd: 65.11,
    rating: 4.2,
    reviewCount: 39,
    description: 'A guest house in Cape Coast, Central Region.',
    address: 'Third Ridge Cape Coast',
    coordinates: { lat: 5.13534335923406, lng: -1.24456286184167 },
    booking: {
      propertyId: 12784844,
      slug: 'cape-coast-travellers-inn',
      query: 'Cape Coast Travellers\' Inn',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/596241124.jpg?k=084dfa9476bc9588bb4840d17bfd23e34421838dc498e428d4da5a23e9ea081d&o=',
  },
  {
    id: 'aburi-emerald-garden-retreat',
    slug: 'aburi-emerald-garden-retreat',
    name: 'Aburi Emerald Garden Retreat',
    city: 'Aburi',
    area: 'Aburi',
    region: 'Eastern',
    type: 'Garden Retreat',
    categories: ['apartments', 'boutique-stays'],
    features: [
      'Free Wi-Fi',
      'Garden',
      'Free parking',
    ],
    priceGhs: 1128,
    priceUsd: 72.77,
    rating: 4.4,
    reviewCount: 4,
    description: 'A garden retreat in Aburi, Eastern Region.',
    address: 'Q99 Quaynor Road',
    coordinates: { lat: 5.8511836, lng: -0.1729106 },
    booking: {
      propertyId: 15912052,
      slug: 'aburi-emerald-garden-retreat',
      query: 'Aburi Emerald Garden Retreat',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/830885406.jpg?k=d6ed0cf0352c28412af0797c7d1ab150ffa9951a254feaefdd4250c2a5b59712&o=',
  },
  {
    id: 'anomansa-beach-resort-elmina',
    slug: 'anomansa-beach-resort-at-elmina-bay',
    name: 'AnoMansa Beach Resort at Elmina Bay',
    city: 'Elmina',
    area: 'Elmina',
    region: 'Central',
    type: 'Beach Resort',
    categories: ['beach-resorts', 'hotels'],
    features: [
      'Beach access',
      'Pool',
      'Free Wi-Fi',
    ],
    priceGhs: 2836,
    priceUsd: 182.98,
    rating: 4.4,
    reviewCount: 25,
    description: 'A beach resort at Elmina Bay, Central Region.',
    address: 'AnoMansa Beach Resort at Elmina Bay',
    coordinates: { lat: 5.0751899, lng: -1.3783505 },
    booking: {
      propertyId: 14919373,
      slug: 'anomansa-beach-resort-at-elmina-bay',
      query: 'AnoMansa Beach Resort at Elmina Bay',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/748477546.jpg?k=80882191ecf5df24f06aab11f95d4e39609564012b911b850927e5be1cd7423a&o=',
  },
  {
    id: 'maatambaba-homes',
    slug: 'maatambaba-homes',
    name: 'Maatambaba Homes',
    city: 'Tamale',
    area: 'Tamale',
    region: 'Northern',
    type: 'Apartment',
    categories: ['apartments'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 1794,
    priceUsd: 115.74,
    rating: 4.0,
    reviewCount: 4,
    description: 'An apartment in Tamale, Northern Region.',
    address: 'Education Ridge Road',
    coordinates: { lat: 9.44904244329559, lng: -0.865409327616753 },
    booking: {
      propertyId: 16629012,
      slug: 'maatambaba-homes',
      query: 'Maatambaba Homes',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/889114082.jpg?k=e21cb6da63553dffbf476518b4579e248fe5bc04efcde1dbbf5055a4d786b193&o=',
  },
  {
    id: 'kumasi-luxury-apartments-fairview',
    slug: 'kumasi-luxury-apartments-the-fairview',
    name: 'Kumasi Luxury Apartments @ The Fairview',
    city: 'Kumasi',
    area: 'Kumasi',
    region: 'Ashanti',
    type: 'Apartment',
    categories: ['apartments'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 3300,
    priceUsd: 212.92,
    rating: 4.8,
    reviewCount: 199,
    description: 'Luxury apartments in Kumasi, Ashanti Region.',
    address: 'Samuel Kofi Asiedu Road',
    coordinates: { lat: 6.665118479146, lng: -1.620907321724 },
    booking: {
      propertyId: 10652866,
      slug: 'kumasi-luxury-apartments-the-fairview',
      query: 'Kumasi Luxury Apartments @ The Fairview',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/486832785.jpg?k=2194ab21b8aba5e39b455761655cf50eeab92e7e2a63a19d89790ebcf17b79f4&o=',
  },
  {
    id: 'villa-fafa',
    slug: 'villa-fafa',
    name: 'Villa Fafa',
    city: 'Ho',
    area: 'Ho',
    region: 'Volta',
    type: 'Apartment',
    categories: ['apartments', 'villas'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 1353,
    priceUsd: 87.32,
    rating: 4.2,
    reviewCount: 14,
    description: 'A Booking.com-listed apartment in Ho, Volta Region.',
    address: '6 Allaye street',
    coordinates: { lat: 6.59164700142523, lng: 0.486602057594285 },
    booking: {
      propertyId: 13301313,
      slug: 'villa-fafa-ho',
      query: 'Villa Fafa',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/783013853.jpg?k=3456f73137f386da0de822916fece255ef312276eabea3d8e77f411ecd55dece&o=',
  },
  {
    id: 'the-cabin-hotel',
    slug: 'the-cabin-hotel',
    name: 'The Cabin Hotel',
    city: 'Accra',
    area: 'Airport Residential',
    region: 'Greater Accra',
    type: 'Hotel',
    categories: ['hotels'],
    features: [
      'Free Wi-Fi',
      'Breakfast available',
      'Free parking',
    ],
    priceGhs: 1582,
    priceUsd: 102.07,
    rating: 4.0,
    reviewCount: 230,
    description: 'A Booking.com-listed hotel in the Airport Residential Area of Accra.',
    address: '83 Akosombo Street Airport Residential Area',
    coordinates: { lat: 5.611484, lng: -0.180471 },
    booking: {
      propertyId: 4195780,
      slug: 'the-cabin',
      query: 'The Cabin Hotel',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/482606216.jpg?k=a8b2aaccb4f28998ac190e66d8839ceff73978b31550e7ad9a4c1094b4f4623d&o=',
  },
  {
    id: 'accra-luxury-apartments-gallery',
    slug: 'accra-luxury-apartments-at-the-gallery',
    name: 'Accra Luxury Apartments at The Gallery',
    city: 'Accra',
    area: 'East Legon',
    region: 'Greater Accra',
    type: 'Apartment',
    categories: ['apartments'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 1517,
    priceUsd: 97.88,
    rating: 4.2,
    reviewCount: 988,
    description: 'A Booking.com-listed apartment in East Legon, Accra, opposite Accra Mall.',
    address: 'Tettey Quarshie ( Opposite Accra Mall), East Legon',
    coordinates: { lat: 5.62560444775348, lng: -0.171464067484521 },
    booking: {
      propertyId: 1686974,
      slug: 'clifton-place-luxury-apartment',
      query: 'Accra Luxury Apartments at The Gallery',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/92263621.jpg?k=a04db7d77cade5e9ab8ee4b6339efe9e749f7d75087306713a1ca7133fb2877d&o=',
  },
  {
    id: 'fiesta-residences-boutique-hotel',
    slug: 'fiesta-residences-boutique-hotel-and-serviced-apartments',
    name: 'Fiesta Residences Boutique Hotel and Serviced Apartments',
    city: 'Accra',
    area: 'Cantonments',
    region: 'Greater Accra',
    type: 'Boutique Hotel',
    categories: ['hotels', 'boutique-stays'],
    features: [
      'Free Wi-Fi',
      'Breakfast available',
      'Pool',
    ],
    priceGhs: 2511,
    priceUsd: 162.03,
    rating: 4.3,
    reviewCount: 150,
    description: 'A boutique hotel and serviced apartments in West Cantonments, Accra.',
    address: 'Fifth Avenue, West Cantonments',
    coordinates: { lat: 5.57607113782489, lng: -0.185040235519409 },
    booking: {
      propertyId: 1232720,
      slug: 'fiesta-residences',
      query: 'Fiesta Residences Boutique Hotel and Serviced Apartments',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/54491174.jpg?k=bd6e916fe5b9e4a8fe8cc25b8cbe96e80b71e2ab05c757cbd47d8300b026391e&o=',
  },
  {
    id: 'accra-luxury-apartments-the-edge',
    slug: 'accra-luxury-apartments-at-the-edge',
    name: 'Accra Luxury Apartments at The Edge',
    city: 'Accra',
    area: 'Labone',
    region: 'Greater Accra',
    type: 'Apartment',
    categories: ['apartments'],
    features: [
      'Entire apartment',
      'Kitchenette',
      'Free Wi-Fi',
    ],
    priceGhs: 1725,
    priceUsd: 111.27,
    rating: 4.5,
    reviewCount: 47,
    description: 'A Booking.com-listed apartment in Labone, Accra.',
    address: '100 Ndabaningi Sithole Road',
    coordinates: { lat: 5.5710429, lng: -0.1763166 },
    booking: {
      propertyId: 13465367,
      slug: 'accra-luxury-apartments-at-the-edge',
      query: 'Accra Luxury Apartments at The Edge',
    },
    coverPhoto: 'https://cf.bstatic.com/xdata/images/hotel/square600/641407454.jpg?k=af4fd35aba425fed194e5b9089b98f2154591eea9648254d51e1fbd2b134c8e7&o=',
  },
  {
    id: 'signature-hotel-apartment',
    slug: 'the-signature-apartment-accra-ghana',
    name: 'The Signature Hotel Apartment Accra Ghana',
    city: 'Accra',
    area: 'East Legon',
    region: 'Greater Accra',
    type: 'Aparthotel',
    categories: ['apartments'],
    features: [
      'Private kitchen',
      'Kitchenette',
      'Breakfast available',
      '2 swimming pools',
      'Free parking',
      'Free Wi-Fi',
      'Fitness centre',
      'Airport shuttle',
      'Family rooms',
      'Bar',
      'Restaurant',
      'City views',
    ],
    priceGhs: 1300,
    rating: 4.1,
    reviewCount: 512,
    description:
      'A four-star aparthotel in East Legon with self-contained studios and apartments, two outdoor pools, a fitness centre, restaurant and easy access to Kotoka International Airport.',
    address: '10 Boundary Road',
    checkInTime: '15:00',
    checkOutTime: '11:00',
    coordinates: { lat: 5.626349993811, lng: -0.17446982617 },
    booking: {
      propertyId: 11780306,
      slug: 'the-signature-apartment-accra-ghana',
    },
  },
]

export const STAYS: Stay[] = STAY_SEEDS.map((stay, index) => ({
  ...stay,
  photos: photosFor(index),
  source: 'reference',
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

/**
 * Matching stay names for the destination autocomplete. Places remain the
 * primary lookup, but a traveller who types a property name should see it
 * without having to submit a free-text search first.
 */
export function searchStaySuggestions(
  query: string,
  stays: Stay[],
  limit = 5,
): Stay[] {
  const needle = normalise(query)
  if (!needle) return []

  return stays
    .map((stay) => {
      const name = normalise(stay.name)
      const location = normalise([stay.area, stay.city, stay.region].filter(Boolean).join(' '))
      let score = 0
      if (name === needle) score = 120
      else if (name.startsWith(needle)) score = 100
      else if (name.includes(needle)) score = 80
      else if (location.includes(needle)) score = 35
      return { stay, score }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.stay.name.localeCompare(b.stay.name))
    .slice(0, limit)
    .map((entry) => entry.stay)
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
  /** Topic tags used by the review filter chips. */
  topics?: string[]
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
    topics: ['Location', 'Facilities', 'Staff'],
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
    topics: ['Staff', 'Breakfast', 'Location'],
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
    topics: ['Location', 'Cleanliness', 'Facilities'],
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
    topics: ['Staff', 'Comfort', 'Cleanliness'],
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
    topics: ['Cleanliness', 'Value', 'Location'],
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
