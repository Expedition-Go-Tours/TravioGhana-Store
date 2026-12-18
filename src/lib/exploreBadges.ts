import {
  Award,
  BadgeCheck,
  Building2,
  Castle,
  Coffee,
  Compass,
  Crown,
  Flame,
  Flower2,
  Hotel,
  House,
  Landmark,
  Leaf,
  MapPin,
  Mountain,
  Plane,
  Sparkles,
  Star,
  Store,
  Ticket,
  Trees,
  TrendingUp,
  UtensilsCrossed,
  Waves,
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
    return { label: 'Family', tone: 'family', icon: Trees }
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
  attraction: { label: 'Attraction', tone: 'place', icon: Ticket },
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

/** The single type badge for a semantic place kind. */
export function placeKindBadge(kind: PlaceKind): ExploreBadge | null {
  return PLACE_KIND_BADGES[kind] ?? null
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

  // Type is a first-class badge: every attraction gets "Attraction" regardless
  // of how many category/tag pills also apply. Non-attractions carry their own
  // kind (City, Town, Shopping, Transport, Nightlife) or none.
  const rawKind = input.placeKind ?? input.placeType
  if (rawKind) {
    const kindBadge = placeKindBadge(
      placeKindOf({
        placeKind: input.placeKind,
        type: input.placeType,
        category: input.category,
        name: input.name,
        listingGroup: input.listingGroup,
        primaryCategory: input.primaryCategory,
        placeType: input.cataloguePlaceType,
      }),
    )
    if (kindBadge) push(badges, kindBadge)
  }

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
