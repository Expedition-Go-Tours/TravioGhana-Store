import {
  Anchor,
  Award,
  BadgeCheck,
  Bird,
  Building2,
  Castle,
  Church,
  Coffee,
  Compass,
  Croissant,
  Crown,
  Droplets,
  Dumbbell,
  Fish,
  Flame,
  FlaskConical,
  Flower2,
  Gamepad2,
  GraduationCap,
  Hotel,
  House,
  IceCreamBowl,
  Landmark,
  Leaf,
  MapPin,
  Martini,
  Mountain,
  Palette,
  Pizza,
  Plane,
  Sandwich,
  Ship,
  Soup,
  Sparkles,
  Star,
  Store,
  Trees,
  TrendingUp,
  UtensilsCrossed,
  Waves,
  Wine,
  type LucideIcon,
} from 'lucide-react'
import type { PlaceKind, PlaceTag } from '../hooks/usePlaces'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'

export type ExploreBadgeTone =
  | 'nature'
  | 'history'
  | 'water'
  | 'scenic'
  | 'trending'
  | 'rating'
  | 'featured'
  | 'family'
  | 'place'

export interface ExploreBadge {
  label: string
  tone: ExploreBadgeTone
  icon: LucideIcon
}

const MAX_BADGES = 3

function push(list: ExploreBadge[], badge: ExploreBadge) {
  if (list.length >= MAX_BADGES) return
  const key = badge.label.toLowerCase()
  if (list.some((item) => item.label.toLowerCase() === key)) return
  list.push(badge)
}

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

const PLACE_TAG_BADGES: Record<PlaceTag, ExploreBadge> = {
  popular: { label: 'Trending place', tone: 'trending', icon: TrendingUp },
  'top-rated': { label: 'Top rated', tone: 'rating', icon: Award },
  'hidden-gem': { label: 'Hidden gem', tone: 'featured', icon: Sparkles },
  featured: { label: 'Featured', tone: 'featured', icon: BadgeCheck },
  family: { label: 'Family-friendly', tone: 'family', icon: Trees },
  scenic: { label: 'Scenic views', tone: 'scenic', icon: Mountain },
}

function placeCategoryBadge(category: string | null | undefined): ExploreBadge | null {
  const value = (category || '').toLowerCase()
  if (!value) return null
  if (/nature|wildlife|forest|park/.test(value)) {
    return { label: 'Nature', tone: 'nature', icon: Leaf }
  }
  if (/heritage|history|historic/.test(value)) {
    return { label: 'History & culture', tone: 'history', icon: Landmark }
  }
  if (/arts?|craft|culture|music/.test(value)) {
    return { label: 'Arts & culture', tone: 'history', icon: Sparkles }
  }
  if (/scenic|landscape|view/.test(value)) {
    return { label: 'Scenic', tone: 'scenic', icon: Mountain }
  }
  if (/family|recreation/.test(value)) {
    // Matches PLACE_TAG_BADGES.family so a place with both the category and
    // the tag shows one Family-friendly pill instead of two near-duplicates.
    return { label: 'Family-friendly', tone: 'family', icon: Trees }
  }
  if (/beach|coast|water/.test(value)) {
    return { label: 'Beach', tone: 'water', icon: Waves }
  }
  if (/city|town|urban/.test(value)) {
    return { label: 'City', tone: 'place', icon: Building2 }
  }
  if (/adventure|outdoor/.test(value)) {
    return { label: 'Adventure', tone: 'nature', icon: Compass }
  }
  return { label: titleCase(category || ''), tone: 'place', icon: MapPin }
}

function placeNameFeatureBadge(name: string): ExploreBadge | null {
  const value = name.toLowerCase()
  if (/waterfall|falls\b/.test(value)) return { label: 'Waterfall', tone: 'water', icon: Waves }
  if (/national park|reserve|rainforest|forest/.test(value)) {
    return { label: 'National park', tone: 'nature', icon: Trees }
  }
  if (/castle/.test(value)) return { label: 'Castle', tone: 'history', icon: Castle }
  if (/fort\b|fortress/.test(value)) return { label: 'Fort', tone: 'history', icon: Castle }
  if (/museum|gallery/.test(value)) return { label: 'Museum', tone: 'history', icon: Landmark }
  if (/beach|shore|coast/.test(value)) return { label: 'Beach', tone: 'water', icon: Waves }
  if (/market/.test(value)) return { label: 'Market', tone: 'place', icon: Store }
  if (/palace/.test(value)) return { label: 'Palace', tone: 'history', icon: Crown }
  if (/garden|botanical/.test(value)) return { label: 'Garden', tone: 'nature', icon: Flower2 }
  if (/lake|lagoon|river|estuary/.test(value)) {
    return { label: 'Waterfront', tone: 'water', icon: Waves }
  }
  if (/mountain|hill|peak|ridge/.test(value)) {
    return { label: 'Mountain', tone: 'scenic', icon: Mountain }
  }
  if (/bridge|walkway/.test(value)) return { label: 'Walkway', tone: 'scenic', icon: Compass }
  return null
}

const PLACE_KIND_BADGES: Record<PlaceKind, ExploreBadge | null> = {
  // Generic "Attraction" is intentionally retired: every catalogue place carries
  // a specific classification badge from placeTypeBadge below.
  attraction: null,
  city: { label: 'City', tone: 'place', icon: Building2 },
  town: { label: 'Town', tone: 'place', icon: House },
  nightlife: { label: 'Nightlife', tone: 'trending', icon: Sparkles },
  transport: { label: 'Transport', tone: 'place', icon: Plane },
  landmark: { label: 'Landmark', tone: 'history', icon: Landmark },
  shopping: { label: 'Shopping', tone: 'place', icon: Store },
  leisure: { label: 'Leisure', tone: 'featured', icon: Hotel },
  other: null,
}

const KNOWN_PLACE_KINDS = new Set<PlaceKind>([
  'attraction',
  'city',
  'town',
  'nightlife',
  'transport',
  'landmark',
  'shopping',
  'leisure',
  'other',
])

const CULTURE_OR_NATURE_GROUP = /^(?:historical\s*&\s*cultural\s+attractions|nature\s*&\s*outdoor\s+attractions)$/i
const ACTIVITIES_GROUP = /^activities\s*&\s*experiences$/i
const ARTS_GROUP = /^arts,\s*education\s*&\s*entertainment$/i
const SHOPPING_GROUP = /^shopping$/i
const LEISURE_GROUP = /^resorts?\s*&\s*leisure$/i
const TRANSPORT_CIVIC_GROUP = /^transport\s*&\s*civic\s+landmarks$/i

/**
 * Normalise a place's semantic kind. Prefers the API's `placeKind`, then
 * mirrors the backend's curated rules as a fallback for pre-existing history
 * entries and older API payloads that only carry `type`/`placeType`.
 */
export function placeKindOf(place: {
  placeKind?: string | null
  type?: string | null
  category?: string | null
  name?: string | null
  listingGroup?: string | null
  primaryCategory?: string | null
  placeType?: string | null
}): PlaceKind {
  const explicit = String(place.placeKind || '').trim().toLowerCase()
  if (KNOWN_PLACE_KINDS.has(explicit as PlaceKind)) return explicit as PlaceKind

  const type = String(place.type || '').trim().toLowerCase()
  if (type === 'city' || type === 'major city') return 'city'
  if (type === 'town') return 'town'

  const category = String(place.category || '').trim()
  const name = String(place.name || '').trim()
  if (/^city\s*\/\s*town$/i.test(category)) {
    return /major city|regional capital/i.test(type) ? 'city' : 'town'
  }

  const listingGroup = String(place.listingGroup || '').trim()
  const primaryCategory = String(place.primaryCategory || '').trim()
  const cataloguePlaceType = String(place.placeType || '').trim()
  if (listingGroup) {
    if (/^nightlife\s*&\s*entertainment$/i.test(primaryCategory)) return 'nightlife'
    if (SHOPPING_GROUP.test(listingGroup)) return 'shopping'
    if (LEISURE_GROUP.test(listingGroup)) return 'leisure'
    if (TRANSPORT_CIVIC_GROUP.test(listingGroup)) {
      return /airport|airfield|transport hub|international airport/i.test(`${cataloguePlaceType} ${name}`)
        ? 'transport'
        : 'landmark'
    }
    if (ARTS_GROUP.test(listingGroup) || ACTIVITIES_GROUP.test(listingGroup) || CULTURE_OR_NATURE_GROUP.test(listingGroup)) {
      return 'attraction'
    }
  }

  if (/^(?:bar\s*&\s*grill|bars?\s*&\s*clubs?|night\s*club|nightlife)$/i.test(category)) {
    return 'nightlife'
  }
  if (/\bairport\b/i.test(name)) return 'transport'
  if (
    !/^(?:game it up|silverbird cinemas)\b/i.test(name) &&
    (/\b(?:mall|hypermarket|retail cent(?:re|er)|shopping cent(?:re|er)|supermarket)\b/i.test(name) ||
      /^the shop\b/i.test(name))
  ) {
    return 'shopping'
  }
  return 'attraction'
}

/** The single type badge for a semantic place kind (legacy fallback). */
export function placeKindBadge(kind: PlaceKind): ExploreBadge | null {
  return PLACE_KIND_BADGES[kind] ?? null
}

export interface PlaceTypeInput {
  name: string
  /** Legacy semantic type ('attraction' | 'city' | 'town'). */
  type?: string | null
  category?: string | null
  placeKind?: string | null
  listingGroup?: string | null
  primaryCategory?: string | null
  /** Raw official catalogue Place Type (e.g. "Historic castle"). */
  placeType?: string | null
}

/**
 * One specific type badge per place, derived from the official 356-place
 * catalogue classification (Primary Category, then Listing Group) and never
 * the generic "Attraction" label. City/Town destinations keep their own badge.
 */
const PLACE_PRIMARY_CATEGORY_BADGES = new Map<string, ExploreBadge>(
  (
    [
      ['History, Heritage & Monuments', { label: 'History & heritage', tone: 'history', icon: Landmark }],
      ['Museums', { label: 'Museum', tone: 'history', icon: Landmark }],
      ['Religious & Spiritual Sites', { label: 'Religious sites', tone: 'history', icon: Church }],
      ['Traditional Culture, Crafts & Community Experiences', { label: 'Culture & crafts', tone: 'history', icon: Sparkles }],
      ['Art Galleries & Creative Spaces', { label: 'Art & galleries', tone: 'history', icon: Palette }],
      ['Events, Festivals & Performing Arts', { label: 'Events & arts', tone: 'trending', icon: Sparkles }],
      ['Family Recreation, Amusement & Games', { label: 'Family fun', tone: 'family', icon: Gamepad2 }],
      ['Beaches & Coastal Escapes', { label: 'Beach & coast', tone: 'water', icon: Waves }],
      ['Waterfalls', { label: 'Waterfall', tone: 'water', icon: Droplets }],
      ['Wildlife, Sanctuaries & Conservation', { label: 'Wildlife', tone: 'nature', icon: Bird }],
      ['National Parks', { label: 'National park', tone: 'nature', icon: Trees }],
      ['Parks, Gardens & Green Spaces', { label: 'Parks & gardens', tone: 'nature', icon: Flower2 }],
      ['Mountains, Caves & Natural Landmarks', { label: 'Mountains & caves', tone: 'scenic', icon: Mountain }],
      ['Lakes, Rivers & Lagoons', { label: 'Lakes & rivers', tone: 'water', icon: Waves }],
      ['Fishing Villages & Waterfronts', { label: 'Waterfront', tone: 'water', icon: Anchor }],
      ['Adventure & Outdoor Sports', { label: 'Adventure', tone: 'nature', icon: Compass }],
      ['Water Sports & Surfing', { label: 'Water sports', tone: 'water', icon: Waves }],
      ['Food, Drink & Hands-on Workshops', { label: 'Food & workshops', tone: 'history', icon: Coffee }],
      ['Sports & Fitness', { label: 'Sports & fitness', tone: 'place', icon: Dumbbell }],
      ['Science, Education & Learning', { label: 'Science & learning', tone: 'place', icon: FlaskConical }],
      ['Farms & Agro-Tourism', { label: 'Farm & agro-tourism', tone: 'nature', icon: Leaf }],
      ['Campus & Institutional Visits', { label: 'Campus visits', tone: 'place', icon: GraduationCap }],
      ['Nightlife & Entertainment', { label: 'Nightlife', tone: 'trending', icon: Sparkles }],
      ['Markets, Shopping & Fashion', { label: 'Shopping', tone: 'place', icon: Store }],
      ['Resorts, Wellness & Day Escapes', { label: 'Resort & wellness', tone: 'featured', icon: Hotel }],
    ] as const
  ).map(([key, badge]) => [key.toLowerCase(), badge]),
)

const PLACE_LISTING_GROUP_BADGES = new Map<string, ExploreBadge>(
  (
    [
      ['Historical & Cultural Attractions', { label: 'History & heritage', tone: 'history', icon: Landmark }],
      ['Nature & Outdoor Attractions', { label: 'Nature & outdoors', tone: 'nature', icon: Leaf }],
      ['Activities & Experiences', { label: 'Activities', tone: 'nature', icon: Compass }],
      ['Arts, Education & Entertainment', { label: 'Arts & entertainment', tone: 'history', icon: Sparkles }],
      ['Shopping', { label: 'Shopping', tone: 'place', icon: Store }],
      ['Resorts & Leisure', { label: 'Resort & wellness', tone: 'featured', icon: Hotel }],
    ] as const
  ).map(([key, badge]) => [key.toLowerCase(), badge]),
)

function isCataloguePlaceType(value: string): boolean {
  const lower = value.toLowerCase()
  return Boolean(value) && lower !== 'attraction' && lower !== 'city' && lower !== 'town'
    && lower !== 'major city' && !lower.includes('city / town')
}

function civicLandmarkBadge(name: string, placeType: string, kind: PlaceKind): ExploreBadge {
  const type = isCataloguePlaceType(placeType) ? placeType : ''
  const source = `${type} ${name}`.toLowerCase()
  if (/\b(?:airport|airfield)\b/.test(source)) {
    return { label: 'Airport', tone: 'place', icon: Plane }
  }
  if (/\blighthouse\b/.test(source)) {
    return { label: 'Lighthouse', tone: 'water', icon: Anchor }
  }
  if (/\bport\b/.test(source)) {
    return { label: 'Port', tone: 'water', icon: Ship }
  }
  if (/\bbridge\b/.test(source)) {
    return { label: 'Bridge', tone: 'scenic', icon: Landmark }
  }
  if (/\b(?:dam|hydroelectric)\b/.test(source)) {
    return { label: 'Dam', tone: 'place', icon: Landmark }
  }
  if (/\b(?:parliament|government|court|public gallery)\b/.test(source)) {
    return { label: 'Civic landmark', tone: 'history', icon: Landmark }
  }
  return kind === 'transport'
    ? { label: 'Transport', tone: 'place', icon: Plane }
    : { label: 'Landmark', tone: 'history', icon: Landmark }
}

export function placeTypeBadge(place: PlaceTypeInput): ExploreBadge | null {
  const kind = placeKindOf(place)
  if (kind === 'city') return { label: 'City', tone: 'place', icon: Building2 }
  if (kind === 'town') return { label: 'Town', tone: 'place', icon: House }
  if (kind === 'other') return null

  const primaryCategory = String(place.primaryCategory || '').trim().toLowerCase()
  if (primaryCategory) {
    if (primaryCategory === 'civic, transport & infrastructure landmarks') {
      return civicLandmarkBadge(place.name, String(place.placeType || ''), kind)
    }
    const mapped = PLACE_PRIMARY_CATEGORY_BADGES.get(primaryCategory)
    if (mapped) return mapped
  }

  const listingGroup = String(place.listingGroup || '').trim().toLowerCase()
  if (listingGroup) {
    if (listingGroup === 'transport & civic landmarks') {
      return civicLandmarkBadge(place.name, String(place.placeType || ''), kind)
    }
    const mapped = PLACE_LISTING_GROUP_BADGES.get(listingGroup)
    if (mapped) return mapped
  }

  // Legacy payloads without catalogue classification: keep a grounded badge
  // from the name/category instead of falling back to generic "Attraction".
  if (kind !== 'attraction') return PLACE_KIND_BADGES[kind] ?? null
  return placeNameFeatureBadge(place.name) ?? placeCategoryBadge(place.category)
}

export interface PlaceBadgeInput {
  name: string
  category?: string | null
  /** Legacy computed type / kind (attraction, city, town). */
  placeType?: string | null
  placeKind?: string | null
  listingGroup?: string | null
  primaryCategory?: string | null
  /** Raw catalogue Place Type from the official CSV (e.g. "Historic castle"). */
  cataloguePlaceType?: string | null
  tags?: PlaceTag[]
  tourCount?: number
  region?: string | null
  score?: number | null
}

/**
 * Derive up to three grounded badges for a recently viewed place from its
 * category, name, stored tags/properties and region. Never invents a label:
 * every fallback comes from data the storefront already holds for the place.
 */
export function derivePlaceBadges(input: PlaceBadgeInput): ExploreBadge[] {
  const badges: ExploreBadge[] = []

  // Type is a first-class badge: every place gets its one specific catalogue
  // badge (never generic "Attraction") regardless of how many supporting
  // category/tag pills also apply.
  const typeBadge = placeTypeBadge({
    name: input.name,
    type: input.placeType,
    category: input.category,
    placeKind: input.placeKind,
    listingGroup: input.listingGroup,
    primaryCategory: input.primaryCategory,
    placeType: input.cataloguePlaceType,
  })
  if (typeBadge) push(badges, typeBadge)

  const category = placeCategoryBadge(input.category)
  if (category) push(badges, category)

  const feature = placeNameFeatureBadge(input.name)
  if (feature) push(badges, feature)

  for (const tag of input.tags ?? []) {
    const badge = PLACE_TAG_BADGES[tag]
    if (badge) push(badges, badge)
  }

  if (input.score != null && input.score >= 4.5) {
    push(badges, { label: 'Top rated', tone: 'rating', icon: Star })
  }

  if ((input.tourCount ?? 0) > 0) {
    push(badges, {
      label: `${input.tourCount} ${input.tourCount === 1 ? 'tour' : 'tours'}`,
      tone: 'place',
      icon: Compass,
    })
  }

  if (input.region) {
    push(badges, { label: input.region, tone: 'place', icon: MapPin })
  }
  push(badges, { label: 'Ghana', tone: 'place', icon: MapPin })
  push(badges, { label: 'Sightseeing', tone: 'place', icon: Compass })

  return badges
}

const PRICE_BAND_LABELS: Record<number, string> = {
  1: 'Budget',
  2: 'Mid-range',
  3: 'Upscale',
  4: 'Fine dining',
}

function cuisineTone(cuisine: string): ExploreBadgeTone {
  const value = cuisine.toLowerCase()
  if (/seafood|fish|grill|barbecue/.test(value)) return 'water'
  if (/ghanaian|african|nigerian|ethiopian|indian|asian|chinese|thai|japanese/.test(value)) {
    return 'history'
  }
  if (/vegetarian|vegan|healthy|salad|organic/.test(value)) return 'nature'
  if (/cafe|coffee|breakfast|bakery|dessert|pastry/.test(value)) return 'featured'
  if (/bar|pub|wine|cocktail|lounge/.test(value)) return 'trending'
  if (/italian|french|mediterranean|european|fusion/.test(value)) return 'scenic'
  return 'place'
}

function cuisineIcon(cuisine: string): LucideIcon {
  const value = cuisine.toLowerCase()
  if (/seafood|fish/.test(value)) return Waves
  if (/vegetarian|vegan|healthy|salad/.test(value)) return Leaf
  if (/cafe|coffee|breakfast|bakery|dessert/.test(value)) return Coffee
  if (/bar|pub|wine|cocktail/.test(value)) return Sparkles
  return UtensilsCrossed
}

function displayedScore(venue: RestaurantVenue): number | null {
  if (venue.external?.rating != null && venue.external.rating > 0) return venue.external.rating
  if (venue.rating != null && venue.rating > 0 && venue.reviewCount > 0) return venue.rating
  return null
}

export interface RestaurantTypeInput {
  name?: string | null
  listingGroup?: string | null
  primaryCategory?: string | null
  venueType?: string | null
  cuisines?: string[] | null
}

/**
 * One specific type badge per restaurant from the official 940-row catalogue
 * classification (Primary Category, then Listing Group, then first cuisine).
 * Falls back to a neutral Restaurant badge only for legacy/unclassified rows.
 */
const RESTAURANT_PRIMARY_CATEGORY_BADGES = new Map<string, ExploreBadge>(
  (
    [
      ['Bars, Pubs & Lounges', { label: 'Bar & lounge', tone: 'trending', icon: Martini }],
      ['Multi-Cuisine Restaurants', { label: 'Multi-cuisine', tone: 'place', icon: UtensilsCrossed }],
      ['Cafés & Coffee Shops', { label: 'Café & coffee', tone: 'featured', icon: Coffee }],
      ['African Cuisine', { label: 'African', tone: 'history', icon: UtensilsCrossed }],
      ['General Restaurants & Eateries', { label: 'Eatery', tone: 'place', icon: UtensilsCrossed }],
      ['International & Fusion', { label: 'International', tone: 'scenic', icon: UtensilsCrossed }],
      ['Ghanaian & Local Food', { label: 'Ghanaian', tone: 'history', icon: Flame }],
      ['Fast Food & Quick Bites', { label: 'Fast food', tone: 'trending', icon: Sandwich }],
      ['Italian & Pizza', { label: 'Italian & pizza', tone: 'scenic', icon: Pizza }],
      ['Hotel & Resort Dining', { label: 'Hotel dining', tone: 'featured', icon: Hotel }],
      ['Grills, Barbecue & Steakhouses', { label: 'Grills & BBQ', tone: 'trending', icon: Flame }],
      ['Chinese Food', { label: 'Chinese', tone: 'history', icon: Soup }],
      ['Desserts & Ice Cream', { label: 'Desserts', tone: 'featured', icon: IceCreamBowl }],
      ['Indian & South Asian Food', { label: 'Indian & South Asian', tone: 'history', icon: UtensilsCrossed }],
      ['Bakeries & Pastries', { label: 'Bakery & pastries', tone: 'featured', icon: Croissant }],
      ['Beach & Waterfront Dining', { label: 'Beach & waterfront', tone: 'water', icon: Waves }],
      ['European & Mediterranean Food', { label: 'European & Med', tone: 'scenic', icon: Wine }],
      ['Seafood Restaurants', { label: 'Seafood', tone: 'water', icon: Fish }],
      ['Caribbean Food', { label: 'Caribbean', tone: 'water', icon: UtensilsCrossed }],
      ['West African Food', { label: 'West African', tone: 'history', icon: UtensilsCrossed }],
      ['Healthy & Plant-Based Food', { label: 'Healthy & plant-based', tone: 'nature', icon: Leaf }],
      ['Middle Eastern Food', { label: 'Middle Eastern', tone: 'history', icon: UtensilsCrossed }],
      ['American & North American Food', { label: 'American', tone: 'place', icon: UtensilsCrossed }],
      ['Asian & Pan-Asian Food', { label: 'Asian & Pan-Asian', tone: 'history', icon: UtensilsCrossed }],
      ['Japanese & Sushi', { label: 'Japanese & sushi', tone: 'history', icon: UtensilsCrossed }],
      ['Delivery & Takeaway Kitchens', { label: 'Takeaway', tone: 'place', icon: Sandwich }],
      ['East African Food', { label: 'East African', tone: 'history', icon: UtensilsCrossed }],
      ['Latin American & Mexican Food', { label: 'Latin & Mexican', tone: 'trending', icon: Flame }],
      ['Fine Dining', { label: 'Fine dining', tone: 'featured', icon: Wine }],
    ] as const
  ).map(([key, badge]) => [key.toLowerCase(), badge]),
)

const RESTAURANT_LISTING_GROUP_BADGES = new Map<string, ExploreBadge>(
  (
    [
      ['Bars & Nightlife', { label: 'Bar & nightlife', tone: 'trending', icon: Martini }],
      ['Cafés & Coffee', { label: 'Café & coffee', tone: 'featured', icon: Coffee }],
      ['Bakeries & Desserts', { label: 'Bakery & desserts', tone: 'featured', icon: Croissant }],
      ['Quick-Service Dining', { label: 'Quick bites', tone: 'trending', icon: Sandwich }],
      ['Speciality Dining', { label: 'Speciality dining', tone: 'featured', icon: UtensilsCrossed }],
      ['Hotel & Special Setting Dining', { label: 'Hotel dining', tone: 'featured', icon: Hotel }],
      ['General Dining', { label: 'Dining', tone: 'place', icon: UtensilsCrossed }],
    ] as const
  ).map(([key, badge]) => [key.toLowerCase(), badge]),
)

export function restaurantTypeBadge(venue: RestaurantTypeInput): ExploreBadge | null {
  const primary = String(venue.primaryCategory || '').trim().toLowerCase()
  if (primary) {
    const mapped = RESTAURANT_PRIMARY_CATEGORY_BADGES.get(primary)
    if (mapped) return mapped
  }

  const group = String(venue.listingGroup || '').trim().toLowerCase()
  if (group) {
    const mapped = RESTAURANT_LISTING_GROUP_BADGES.get(group)
    if (mapped) return mapped
  }

  const firstCuisine = (venue.cuisines || [])
    .map((cuisine) => titleCase(String(cuisine)))
    .find(Boolean)
  if (firstCuisine) {
    return {
      label: firstCuisine,
      tone: cuisineTone(firstCuisine),
      icon: cuisineIcon(firstCuisine),
    }
  }
  return { label: 'Restaurant', tone: 'place', icon: UtensilsCrossed }
}

/**
 * Restaurant counterpart to derivePlaceBadges. Uses the venue's own cuisines,
 * price band, offers, demand/featured flags and displayed score so every pill
 * is backed by data.
 */
export interface RestaurantBadgeOptions {
  /**
   * Result cards already carry their own offer / demand badge on the photo,
   * so they can ask for the remaining supporting badges only.
   */
  includeProminence?: boolean
}

export function deriveRestaurantBadges(
  venue: RestaurantVenue,
  options: RestaurantBadgeOptions = {},
): ExploreBadge[] {
  const badges: ExploreBadge[] = []
  const includeProminence = options.includeProminence ?? true
  const cuisines = (venue.cuisines || [])
    .map((cuisine) => titleCase(String(cuisine)))
    .filter(Boolean)

  const firstCuisine = cuisines[0]
  if (firstCuisine) {
    push(badges, {
      label: firstCuisine,
      tone: cuisineTone(firstCuisine),
      icon: cuisineIcon(firstCuisine),
    })
  }

  if (includeProminence) {
    if ((venue.offers?.length ?? 0) > 0) {
      push(badges, { label: 'Special offer', tone: 'trending', icon: Sparkles })
    }
    if (venue.highDemand) {
      push(badges, { label: 'Most visited', tone: 'trending', icon: TrendingUp })
    }
    if (venue.featured) {
      push(badges, { label: 'Featured', tone: 'featured', icon: Flame })
    }
  }

  const score = displayedScore(venue)
  if (score != null && score >= 4.5) {
    push(badges, { label: 'Top rated', tone: 'rating', icon: Star })
  }

  const priceLabel = venue.priceBand != null ? PRICE_BAND_LABELS[venue.priceBand] : null
  if (priceLabel) {
    push(badges, { label: priceLabel, tone: 'place', icon: Award })
  }

  const secondCuisine = cuisines[1]
  if (secondCuisine) {
    push(badges, {
      label: secondCuisine,
      tone: cuisineTone(secondCuisine),
      icon: cuisineIcon(secondCuisine),
    })
  }

  const dietary = (venue.dietary || [])
    .map((item) => titleCase(String(item)))
    .filter(Boolean)
  if (dietary[0]) {
    push(badges, { label: dietary[0], tone: 'nature', icon: Leaf })
  }

  if (venue.city) {
    push(badges, { label: venue.city, tone: 'place', icon: MapPin })
  }
  if (venue.region) {
    push(badges, { label: venue.region, tone: 'place', icon: MapPin })
  }
  push(badges, { label: 'Restaurant', tone: 'place', icon: UtensilsCrossed })
  push(badges, { label: venue.country || 'Ghana', tone: 'place', icon: MapPin })
  push(badges, { label: 'Dining', tone: 'place', icon: UtensilsCrossed })

  return badges
}
