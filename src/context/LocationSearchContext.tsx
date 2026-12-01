import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo, type ReactNode } from 'react'
import { readGated, writeGated, removeGated } from '../lib/consentGatedStorage'

export interface LocationSearchData {
  currentLocation: string | null
  previousLocations: string[]
}

interface LocationSearchContextValue extends LocationSearchData {
  setLocation: (city: string) => void
  resetLocation: () => void
  hasActiveSearch: boolean
}

const LocationSearchContext = createContext<LocationSearchContextValue | null>(null)

const STORAGE_KEY = 'expedition_go_location_search'

function loadStorage(): LocationSearchData {
  try {
    const stored = readGated(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      return {
        currentLocation: parsed.currentLocation ?? null,
        previousLocations: Array.isArray(parsed.previousLocations) ? parsed.previousLocations.slice(0, 2) : [],
      }
    }
  } catch { /* corrupt storage */ }
  return { currentLocation: null, previousLocations: [] }
}

export function LocationSearchProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LocationSearchData>(loadStorage)
  const dataRef = useRef(data)

  useEffect(() => {
    dataRef.current = data
    writeGated(STORAGE_KEY, JSON.stringify(data))
  }, [data])

  const setLocation = useCallback((city: string) => {
    setData(prev => {
      const normalized = city.trim()
      if (!normalized) return prev
      // No-op if same as current
      if (prev.currentLocation?.toLowerCase() === normalized.toLowerCase()) return prev

      // Shift current to history front, then drop the location that just
      // became current plus any case-insensitive duplicates. The filter also
      // covers restored history where current was empty and the chosen place
      // was already in previous — the current location must never repeat there.
      const newPrevious = (prev.currentLocation
        ? [prev.currentLocation, ...prev.previousLocations]
        : prev.previousLocations)
        .filter(p => p.toLowerCase() !== normalized.toLowerCase())
        .filter((p, index, all) => all.findIndex(
          other => other.toLowerCase() === p.toLowerCase(),
        ) === index)
        .slice(0, 2)

      return { currentLocation: normalized, previousLocations: newPrevious }
    })
  }, [])

  const resetLocation = useCallback(() => {
    setData({ currentLocation: null, previousLocations: [] })
    removeGated(STORAGE_KEY)
  }, [])

  // Memoize value to prevent unnecessary re-renders of consumers
  const value = useMemo(() => ({
    currentLocation: data.currentLocation,
    previousLocations: data.previousLocations,
    setLocation,
    resetLocation,
    hasActiveSearch: data.currentLocation !== null,
  }), [data.currentLocation, data.previousLocations, setLocation, resetLocation])

  return (
    <LocationSearchContext.Provider value={value}>
      {children}
    </LocationSearchContext.Provider>
  )
}

export function useLocationSearch(): LocationSearchContextValue {
  const ctx = useContext(LocationSearchContext)
  if (!ctx) throw new Error('useLocationSearch must be used within a LocationSearchProvider')
  return ctx
}
