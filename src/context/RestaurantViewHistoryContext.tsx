import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { readGated, removeGated, writeGated } from '../lib/consentGatedStorage'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'

export interface ViewedRestaurant extends RestaurantVenue {
  viewedAt: string
}

interface RestaurantViewHistoryContextValue {
  viewedRestaurants: ViewedRestaurant[]
  addViewedRestaurant: (venue: RestaurantVenue) => void
  removeViewedRestaurant: (slug: string) => void
  clearViewedRestaurants: () => void
}

const RestaurantViewHistoryContext = createContext<RestaurantViewHistoryContextValue | null>(null)

const STORAGE_KEY = 'travio_viewed_restaurants'
const MAX_ITEMS = 12

function identity(venue: Pick<RestaurantVenue, 'id' | 'slug'>): string {
  return venue.slug || venue.id
}

function isValidVenue(value: unknown): value is ViewedRestaurant {
  if (!value || typeof value !== 'object') return false
  const venue = value as Partial<ViewedRestaurant>
  return (
    typeof venue.id === 'string' &&
    typeof venue.slug === 'string' &&
    typeof venue.name === 'string' &&
    Array.isArray(venue.cuisines) &&
    Array.isArray(venue.dietary) &&
    Array.isArray(venue.photos) &&
    Array.isArray(venue.amenities) &&
    Array.isArray(venue.offers) &&
    typeof venue.viewedAt === 'string'
  )
}

function loadStorage(): ViewedRestaurant[] {
  try {
    const stored = readGated(STORAGE_KEY)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed.filter(isValidVenue).slice(0, MAX_ITEMS) : []
  } catch {
    return []
  }
}

export function RestaurantViewHistoryProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ViewedRestaurant[]>(loadStorage)

  useEffect(() => {
    writeGated(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const addViewedRestaurant = useCallback((venue: RestaurantVenue) => {
    const key = identity(venue)
    if (!key) return
    setItems((previous) => {
      const next: ViewedRestaurant = { ...venue, viewedAt: new Date().toISOString() }
      return [next, ...previous.filter((item) => identity(item) !== key)].slice(0, MAX_ITEMS)
    })
  }, [])

  const removeViewedRestaurant = useCallback((slug: string) => {
    setItems((previous) => previous.filter((item) => item.slug !== slug))
  }, [])

  const clearViewedRestaurants = useCallback(() => {
    setItems([])
    removeGated(STORAGE_KEY)
  }, [])

  return (
    <RestaurantViewHistoryContext.Provider
      value={{
        viewedRestaurants: items,
        addViewedRestaurant,
        removeViewedRestaurant,
        clearViewedRestaurants,
      }}
    >
      {children}
    </RestaurantViewHistoryContext.Provider>
  )
}

export function useRestaurantViewHistory(): RestaurantViewHistoryContextValue {
  const context = useContext(RestaurantViewHistoryContext)
  if (!context) {
    throw new Error('useRestaurantViewHistory must be used within a RestaurantViewHistoryProvider')
  }
  return context
}
