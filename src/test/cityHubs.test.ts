import { describe, expect, it } from 'vitest'
import {
  HUB_THRESHOLDS,
  cityDisplayFromSlug,
  cityHubPath,
  isHubVerticalIndexable,
  slugifyCity,
} from '../lib/cityHubs'

describe('city hub URL helpers (mirror backend cityHubService)', () => {
  it('slugifies city names deterministically', () => {
    expect(slugifyCity('Cape Coast')).toBe('cape-coast')
    expect(slugifyCity('Sekondi-Takoradi')).toBe('sekondi-takoradi')
    expect(slugifyCity('Nkawkaw & Surrounds')).toBe('nkawkaw-and-surrounds')
    expect(slugifyCity('  Téma  ')).toBe('tema')
    expect(slugifyCity('')).toBe('')
    expect(cityHubPath('cape-coast')).toBe('/ghana/cape-coast')
    expect(cityHubPath('cape-coast', 'restaurants')).toBe('/ghana/cape-coast/restaurants')
    expect(cityDisplayFromSlug('cape-coast')).toBe('Cape Coast')
    expect(cityDisplayFromSlug('sekondi-takoradi')).toBe('Sekondi Takoradi')
  })

  it('matches the backend publishing thresholds', () => {
    expect(HUB_THRESHOLDS).toEqual({ overview: 6, restaurants: 5, places: 3, tours: 2 })
    const hub = {
      indexable: true,
      verticalIndexable: { restaurants: true, places: false, tours: false },
    }
    expect(isHubVerticalIndexable(hub, null)).toBe(true)
    expect(isHubVerticalIndexable(hub, 'restaurants')).toBe(true)
    expect(isHubVerticalIndexable(hub, 'places')).toBe(false)
  })
})
