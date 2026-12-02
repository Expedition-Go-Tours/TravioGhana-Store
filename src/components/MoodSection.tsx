import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMoodKeywords, type MoodKeyword } from '../hooks/useHomepageSections'
import { trackMoodClick } from '../lib/analytics'
import { useLocationSearch } from '../context/LocationSearchContext'
import MoodCarousel, { type MoodCarouselItem } from './MoodCarousel'

// Per-keyword fallback images — prevents all missing images from showing
// the same generic photo (previously fell back to FALLBACK_CATEGORIES[0])
const CATEGORY_IMAGE_FALLBACKS: Record<string, string> = {
  'Sports & Adventure': 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=600&q=80',
  'Food & Drink': 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80',
  'Art & Museums': 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=600&q=80',
  'Architecture': 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=600&q=80',
  'Music & Shows': 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=600&q=80',
  'Culture & Heritage': 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80',
  'Animals & Nature': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=600&q=80',
  'Water Activities': 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=600&q=80',
  'Winter & Snow': 'https://images.unsplash.com/photo-1491002052546-bf38f186af56?auto=format&fit=crop&w=600&q=80',
  'Desert & Safari': 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=600&q=80',
  'Nature & Outdoors': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=600&q=80',
  'City & Walking Tours': 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=600&q=80',
  'Seasonal & Events': 'https://images.unsplash.com/photo-1533240332313-0db49b459ad6?auto=format&fit=crop&w=600&q=80',
  'Wellness & Relaxation': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=600&q=80',
  'Royalty & History': 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80',
  'Pop Culture & Media': 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=600&q=80',
  'Mystery & Horror': 'https://images.unsplash.com/photo-1509248961957-4b7b5a2807bd?auto=format&fit=crop&w=600&q=80',
  'Nightlife & Party': 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=600&q=80',
  'Religion & Spirituality': 'https://images.unsplash.com/photo-1509248961957-4b7b5a2807bd?auto=format&fit=crop&w=600&q=80',
  'Transportation': 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=600&q=80',
}

function getKeywordFallbackImage(keyword: string): string {
  if (CATEGORY_IMAGE_FALLBACKS[keyword]) return CATEGORY_IMAGE_FALLBACKS[keyword]
  return 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=600&q=80'
}

interface Props {
  preloaded?: MoodKeyword[]
  isLoading?: boolean
  /** Overrides the default "What do you want to do?" heading. */
  title?: string
}

export default function MoodSection({ preloaded, isLoading, title }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { currentLocation, hasActiveSearch } = useLocationSearch()
  const { data: liveKeywords, isLoading: liveLoading } = useMoodKeywords(8, !preloaded)

  const source = preloaded ?? liveKeywords
  const items: MoodCarouselItem[] | null = source?.length
    ? source.map((keyword) => ({
        key: keyword.keyword,
        label: keyword.keyword,
        image:
          keyword.image && typeof keyword.image === 'string' && keyword.image.startsWith('http')
            ? keyword.image
            : getKeywordFallbackImage(keyword.keyword),
        count: keyword.tourCount,
        href: '',
      }))
    : null

  return (
    <MoodCarousel
      title={title || t('mood.title')}
      items={items}
      isLoading={isLoading ?? liveLoading}
      countLabel={(count) => `${count} ${t('mood.tours')}`}
      fallbackImage={getKeywordFallbackImage}
      onSelect={(item, index) => {
        trackMoodClick(item.label, index)
        // Carry the searched place: the listing scopes the mood to it (and
        // orders closest-first), so a mood card tapped while a location is
        // active lands on "{mood} near {place}" — not the whole country.
        const near =
          hasActiveSearch && currentLocation
            ? `&near=${encodeURIComponent(currentLocation)}`
            : ''
        navigate(`/tours?mood=${encodeURIComponent(item.label)}${near}`)
      }}
    />
  )
}
