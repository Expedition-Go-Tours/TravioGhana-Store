import { useNavigate } from 'react-router-dom'
import MoodCarousel, { type MoodCarouselItem } from './MoodCarousel'
import { trackPlaceFilter } from '../lib/analytics'
import type { PlaceMood } from '../hooks/usePlaces'

const FALLBACK_IMAGES: Record<string, string> = {
  heritage: 'https://commons.wikimedia.org/wiki/Special:FilePath/Cape_Coast_Castle.jpg?width=800',
  nature: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=600&q=80',
  beaches: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
  scenic: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=600&q=80',
  culture: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=600&q=80',
  family: 'https://images.unsplash.com/photo-1506466010722-395aa2bef877?auto=format&fit=crop&w=600&q=80',
  cities: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=600&q=80',
  gardens: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=600&q=80',
}

const DEFAULT_FALLBACK =
  'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=600&q=80'

const KEY_BY_LABEL: Record<string, string> = {
  'Heritage & History': 'heritage',
  'Nature & Wildlife': 'nature',
  'Beaches & Coast': 'beaches',
  'Scenic Landscapes': 'scenic',
  'Culture & Markets': 'culture',
  'Family-Friendly': 'family',
  'Cities & Towns': 'cities',
  'Gardens & Parks': 'gardens',
}

function fallbackImage(value: string): string {
  return FALLBACK_IMAGES[value] ?? FALLBACK_IMAGES[KEY_BY_LABEL[value]] ?? DEFAULT_FALLBACK
}

/**
 * Places counterpart of the tours mood rail. Consumes the shared MoodCarousel
 * so the card, arrows and spacing are the same component, not a copy.
 */
export default function PlacesMoodSection({ moods }: { moods: PlaceMood[] }) {
  const navigate = useNavigate()

  const items: MoodCarouselItem[] | null = moods.length
    ? moods.map((mood) => ({
        key: mood.key,
        label: mood.label,
        image: mood.image || fallbackImage(mood.key),
        count: mood.count,
        href: `/places?category=${encodeURIComponent(mood.key)}`,
      }))
    : null

  return (
    <MoodCarousel
      title="What do you want to explore?"
      items={items}
      countLabel={(count) => `${count} place${count === 1 ? '' : 's'}`}
      fallbackImage={(label) => fallbackImage(label)}
      onSelect={(item) => {
        trackPlaceFilter({ category: item.key })
        navigate(item.href)
      }}
    />
  )
}
