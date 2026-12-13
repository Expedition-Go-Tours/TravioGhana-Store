import { useMemo } from 'react'
import CardRail from './CardRail'
import PlaceCard from '../PlaceCard'
import PlaceContinuePlanningCard from './PlaceContinuePlanningCard'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useRecentPlaces, type RecentPlace } from '../../lib/placeHistory'
import type { PlaceSummary } from '../../hooks/usePlaces'

/**
 * The phone card width, in px. Matches what the discovery rails give a card at
 * a 375px screen (PlaceRail.css lays 1.4 cards across the column), so a place
 * card is the same width wherever it appears on the page.
 */
const MOBILE_CARD_WIDTH = 242

function toPlaceSummary(item: RecentPlace): PlaceSummary {
  return {
    id: item.id,
    name: item.name,
    type: item.placeType || 'attraction',
    city: item.town,
    region: item.region,
    lat: null,
    lng: null,
    slug: item.slug,
    image: item.image,
    about: null,
    category: item.category,
    tourCount: 0,
    avgRating: item.avgRating ?? null,
    startingPrice: null,
  }
}

/**
 * "Continue Exploring" for places — the same section pattern the other
 * verticals run: a Continue Planning card on desktop and the standard vertical
 * card on mobile, driven by the places a traveller actually opened. Hidden
 * until there is history, and there is no "see all" because the list is
 * personal.
 */
export default function PlaceHistorySection() {
  const recent = useRecentPlaces()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const isTablet = useMediaQuery('(min-width: 769px) and (max-width: 1024px)')
  const places = useMemo(() => recent.map(toPlaceSummary), [recent])

  if (places.length === 0) return null

  return (
    <CardRail
      title="Continue Exploring"
      className="recently-explored-rail"
      headingVariant="places"
      cardWidth={isMobile ? MOBILE_CARD_WIDTH : isTablet ? 420 : 460}
    >
      {places.map((place, index) => (
        <div className="card-rail__item" key={place.slug ?? place.name}>
          {isMobile ? (
            <PlaceCard place={place} section="recently-explored" position={index} />
          ) : (
            <PlaceContinuePlanningCard place={place} />
          )}
        </div>
      ))}
    </CardRail>
  )
}
