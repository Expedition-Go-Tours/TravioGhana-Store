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
  Landmark,
  Leaf,
  MapPin,
  Mountain,
  Sparkles,
  Star,
  Store,
  Trees,
  TrendingUp,
  UtensilsCrossed,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import type { PlaceTag } from '../hooks/usePlaces'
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

export interface PlaceBadgeInput {
  name: string
  category?: string | null
  placeType?: string | null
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

  if (input.placeType) {
    push(badges, { label: titleCase(input.placeType), tone: 'place', icon: MapPin })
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
