import { useNavigate } from 'react-router-dom'
import { useRestaurantMoods, type RestaurantMood } from '../hooks/useRestaurantHomepage'
import MoodCarousel, { type MoodCarouselItem } from './MoodCarousel'

const RESTAURANT_MOOD_FALLBACKS: Record<string, string> = {
  ghanaian: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=600&q=80',
  seafood: 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?auto=format&fit=crop&w=600&q=80',
  vegetarian: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80',
  'fine-dining': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=600&q=80',
  budget: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
  offers: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80',
  'top-rated': 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
  accra: 'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=600&q=80',
  kumasi: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=600&q=80',
  nigerian: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=600&q=80',
  chinese: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&q=80',
  indian: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=600&q=80',
  italian: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=600&q=80',
  'high-demand': 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=600&q=80',
  african: 'https://images.unsplash.com/photo-1567337710282-00832b415979?auto=format&fit=crop&w=600&q=80',
  international: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=600&q=80',
  japanese: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=600&q=80',
  lebanese: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
  american: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
  barbecue: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=80',
  mexican: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
  french: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80',
  asian: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=600&q=80',
  cafe: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80',
  bar: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=600&q=80',
}

const KEY_BY_LABEL: Record<string, string> = {
  'in-accra': 'accra',
  'in-kumasi': 'kumasi',
  'budget-eats': 'budget',
  'special-offers': 'offers',
  'in-demand': 'high-demand',
}

export function fallbackImage(label: string): string {
  const normalized = label.toLowerCase().replace(/\s+/g, '-')
  const key = KEY_BY_LABEL[normalized] ?? normalized
  return (
    RESTAURANT_MOOD_FALLBACKS[key] ??
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80'
  )
}

function moodHref(mood: RestaurantMood): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(mood.filter)) {
    if (Array.isArray(value)) params.set(key, value.join(','))
    else if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const query = params.toString()
  return query ? `/restaurants?${query}` : '/restaurants'
}

/** Restaurant counterpart of the tours mood rail. */
export default function RestaurantMoodSection() {
  const navigate = useNavigate()
  const { data: moods, isLoading } = useRestaurantMoods(8)

  const items: MoodCarouselItem[] | null = moods?.length
    ? moods.map((mood) => ({
        key: mood.key,
        label: mood.label,
        image: mood.image || fallbackImage(mood.key),
        count: mood.count,
        href: moodHref(mood),
      }))
    : null

  return (
    <MoodCarousel
      title="What do you want to eat?"
      items={items}
      isLoading={isLoading}
      countLabel={(count) => `${count} restaurant${count === 1 ? '' : 's'}`}
      fallbackImage={fallbackImage}
      onSelect={(item) => navigate(item.href)}
      embedded
    />
  )
}
