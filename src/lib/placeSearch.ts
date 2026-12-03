import type { SearchSuggestion } from '../hooks/useSearchAutocomplete'

/**
 * The places counterpart of restaurantScope.ts: one place to decide where a
 * typed query or a picked suggestion lands in the Places vertical, so the
 * hero search and the navbar search resolve identically.
 */

type PlaceLike = Pick<SearchSuggestion, 'kind' | 'name'> &
  Partial<Pick<SearchSuggestion, 'slug' | 'region'>>

/** Where a suggestion opens: a place page, a region filter, or a text search. */
export function placeSuggestionHref(suggestion: PlaceLike): string {
  if (suggestion.kind === 'region') {
    const region = suggestion.region || suggestion.name.replace(/\s*Region$/i, '')
    return `/places?region=${encodeURIComponent(region)}`
  }
  if (suggestion.slug) return `/places/${suggestion.slug}`
  return `/places?q=${encodeURIComponent(suggestion.name)}`
}

export type PlaceSearchResolution =
  | { kind: 'place'; slug: string; name: string; region?: string | null }
  | { kind: 'region'; name: string; region?: string | null }
  | { kind: 'text'; q: string }

/**
 * Resolve typed text the way the tours and restaurants searches do: a query
 * that names a place opens that place's page, a region opens its filtered
 * list, and only an unmatched keyword becomes a text search. Exact name
 * matches win over longer namesakes ("Accra" must not open "Accra New Town").
 */
export function resolvePlaceSearch(
  query: string,
  suggestions: SearchSuggestion[],
): PlaceSearchResolution {
  const q = query.trim()
  const needle = q.toLowerCase()
  const named = suggestions.filter((s) => s.kind !== 'tour')

  const withName = (predicate: (name: string) => boolean) =>
    named.filter((s) => predicate(s.name.trim().toLowerCase()))

  const exact = withName((name) => name === needle)
  const exactPlace = exact.find((s) => s.kind !== 'region' && s.slug)
  if (exactPlace) {
    return { kind: 'place', slug: exactPlace.slug as string, name: exactPlace.name, region: exactPlace.region }
  }
  const exactRegion = exact.find((s) => s.kind === 'region')
  if (exactRegion) {
    return { kind: 'region', name: exactRegion.name, region: exactRegion.region }
  }

  const prefixed = withName((name) => name.startsWith(needle))
  const prefixedPlace = prefixed.find((s) => s.kind !== 'region' && s.slug)
  if (prefixedPlace) {
    return { kind: 'place', slug: prefixedPlace.slug as string, name: prefixedPlace.name, region: prefixedPlace.region }
  }
  const prefixedRegion = prefixed.find((s) => s.kind === 'region')
  if (prefixedRegion) {
    return { kind: 'region', name: prefixedRegion.name, region: prefixedRegion.region }
  }

  return { kind: 'text', q }
}
