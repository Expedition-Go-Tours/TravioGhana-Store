import { describe, expect, it } from 'vitest'
import { placeSuggestionHref, resolvePlaceSearch } from './placeSearch'
import type { SearchSuggestion } from '../hooks/useSearchAutocomplete'

function suggestion(over: Partial<SearchSuggestion>): SearchSuggestion {
  return {
    id: 's1',
    kind: 'place',
    name: 'Kakum National Park',
    subtitle: '',
    meta: '',
    icon: '',
    badge: '',
    score: 1,
    ...over,
  } as SearchSuggestion
}

describe('placeSuggestionHref', () => {
  it('links a place with a slug to its own page', () => {
    expect(placeSuggestionHref(suggestion({ slug: 'kakum-national-park' })))
      .toBe('/places/kakum-national-park')
  })

  it('links a region to its filtered list', () => {
    expect(placeSuggestionHref(suggestion({ kind: 'region', name: 'Ashanti Region', region: 'Ashanti' })))
      .toBe('/places?region=Ashanti')
  })

  it('falls back to a text search when there is no slug', () => {
    expect(placeSuggestionHref(suggestion({ slug: undefined, name: 'Aburi' })))
      .toBe('/places?q=Aburi')
  })
})

describe('resolvePlaceSearch', () => {
  const place = suggestion({ slug: 'kakum-national-park', name: 'Kakum National Park' })
  const region = suggestion({ kind: 'region', name: 'Ashanti Region', region: 'Ashanti' })

  it('opens the place page for an exact name match', () => {
    expect(resolvePlaceSearch('Kakum National Park', [place, region]))
      .toEqual({ kind: 'place', slug: 'kakum-national-park', name: 'Kakum National Park', region: undefined })
  })

  it('prefers a place over a namesake region', () => {
    const res = resolvePlaceSearch('Ashanti', [
      suggestion({ slug: 'ashanti-museum', name: 'Ashanti Museum' }),
      region,
    ])
    expect(res.kind).toBe('place')
  })

  it('opens the region filter when the query names a region', () => {
    expect(resolvePlaceSearch('Ashanti Region', [place, region]))
      .toEqual({ kind: 'region', name: 'Ashanti Region', region: 'Ashanti' })
  })

  it('falls back to a text search when nothing matches', () => {
    expect(resolvePlaceSearch('waterfalls', [place, region]))
      .toEqual({ kind: 'text', q: 'waterfalls' })
  })
})
