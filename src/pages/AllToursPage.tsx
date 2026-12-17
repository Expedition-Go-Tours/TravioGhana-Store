import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import TourCard from '../components/TourCard'
import TourCardSkeleton from '../components/TourCardSkeleton'
import NoToursEmptyState from '../components/NoToursEmptyState'
import { useLocationSearch } from '../context/LocationSearchContext'

import SEO, { buildItemListSchema, buildBreadcrumbSchema } from '../components/SEO'
import { useAllExpeditionTours, useTourFilterOptions, type TourCardData } from '../hooks/useExpeditionTours'
import { useSectionTourIds, useHomepageOffers, useAttractionTours, useLikelySellOut, type HomepageOfferTour } from '../hooks/useHomepageSections'
import { useTourDescriptionsByIds } from '../hooks/useTourDescriptions'
import TopRecommendationsGrid, { type TopRecItem } from '../components/TopRecommendationsGrid'
import Footer from '../components/Footer'
import BrowseResultsHeader from '../components/BrowseResultsHeader'
import VerticalPageTransition from '../components/VerticalPageTransition'
import {
  CatalogueDrawer,
  CatalogueError,
  CataloguePagination,
  FilterGroup,
  FilterPill,
  FiltersToggle,
  PriceRangeSlider,
  type ActiveChip,
  type PriceRangeValue,
} from '../components/catalogue/CatalogueKit'
import './AllToursPage.css'

const PAGE_SIZE = 12

/**
 * Filter state lives in the URL (?type=, ?duration=, ?price=, ?rating=,
 * ?category=, ?location=, ?freeCancellation=, ?pickup=, ?sort=, ?page=) so a
 * filtered listing is shareable, survives the back button and can be
 * canonicalised for search. Scope params (?place=, ?near=, ?mood=,
 * ?attraction=, ?section=) keep their existing meaning.
 */
const RATING_MIN_OPTIONS = [
  { value: '4.5', label: '4.5+' },
  { value: '4', label: '4+' },
  { value: '3', label: '3+' },
] as const

function computeDiscountLabel(t: HomepageOfferTour): string | undefined {
  if (t.discountType === 'PERCENTAGE' && t.discountPercentage) {
    return `-${t.discountPercentage}%`
  }
  if (t.discountType === 'FIXED_AMOUNT' && t.fixedDiscountValue && t.startingPrice) {
    const pct = Math.round((t.fixedDiscountValue / t.startingPrice) * 100)
    if (pct > 0) return `-${pct}%`
  }
  return undefined
}

/** Mirrors SellOutContext's normalized-title matching so the All Tours page
    tags the same tours as the homepage's sell-out provider. */
function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Maps a homepage section to a client-side sort key used when the user hasn't
    picked an explicit sort (the "recommended" default). */
function sectionSortKey(sectionParam: string): 'rating' | 'popular' | 'recommended' {
  if (sectionParam === 'Top Rated') return 'rating'
  if (sectionParam === 'Sell Out' || sectionParam === 'Last Minute Deals') return 'popular'
  return 'recommended'
}

type SortKey = 'recommended' | 'rating' | 'popular' | 'price-low' | 'price-high' | 'near' | 'place'

/** GYG-style popularity: rating weighted by review volume. */
function popularityValue(tour: TourCardData): number {
  return (tour.ratingValue ?? 0) * Math.log10((tour.reviews ?? 0) + 1)
}

/**
 * GYG-style place band: 0 = belongs to the searched place (based there / visits
 * it — flagged by the backend as `placeMatch`), 1 = near it (<= 50 km),
 * 2 = everywhere else. Popularity decides the order inside a band, so a
 * far-away popular tour never overtakes one that belongs to the place.
 */
function placeTier(tour: TourCardData): number {
  // Backend-provided fine relevance: 0-3 in-place (based there / title /
  // attractions-tags / description), 4 nearby. Falls back to the coarse
  // placeMatch + distance pair for endpoints that don't compute placeRank.
  if (tour.placeRank != null) return tour.placeRank
  if (tour.placeMatch) return 0
  if (tour.distanceKm != null && tour.distanceKm <= 50) return 1
  return 2
}

/**
 * "Closest" sort — true `distanceKm` ascending when the backend supplied
 * distances (from the city centroid or the traveller's coordinates); tours
 * missing distances go last, and rating only breaks exact distance ties.
 */
function applySort(tours: TourCardData[], sortKey: SortKey): TourCardData[] {
  const arr = [...tours]
  switch (sortKey) {
    case 'rating':
      return arr.sort((a, b) => (b.ratingValue ?? 0) - (a.ratingValue ?? 0))
    case 'popular':
      return arr.sort((a, b) => b.reviews - a.reviews)
    case 'price-low':
      return arr.sort((a, b) => (a.priceValue ?? Infinity) - (b.priceValue ?? Infinity))
    case 'price-high':
      return arr.sort((a, b) => (b.priceValue ?? -Infinity) - (a.priceValue ?? -Infinity))
    case 'near':
      return arr.sort((a, b) => {
        const da = a.distanceKm
        const db = b.distanceKm
        if (da == null && db == null) return (b.ratingValue ?? 0) - (a.ratingValue ?? 0)
        if (da == null) return 1
        if (db == null) return -1
        if (da !== db) return da - db
        return (b.ratingValue ?? 0) - (a.ratingValue ?? 0)
      })
    case 'place':
      return arr.sort((a, b) => {
        const ta = placeTier(a)
        const tb = placeTier(b)
        if (ta !== tb) return ta - tb
        const pa = popularityValue(a)
        const pb = popularityValue(b)
        if (pb !== pa) return pb - pa
        return (b.ratingValue ?? 0) - (a.ratingValue ?? 0)
      })
    default:
      // recommended — keep the backend's curated catalog order
      return arr
  }
}

export default function AllToursPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { currentLocation, setLocation } = useLocationSearch()
  const sectionParam = searchParams.get('section') || ''
  const locationParam = searchParams.get('location') || ''
  const moodParam = searchParams.get('mood') || ''
  const nearParam = searchParams.get('near') || ''
  const rawNearLat = searchParams.get('nearLat')
  const rawNearLng = searchParams.get('nearLng')
  const parsedNearLat = rawNearLat != null ? Number(rawNearLat) : NaN
  const parsedNearLng = rawNearLng != null ? Number(rawNearLng) : NaN
  const nearLat = Number.isFinite(parsedNearLat) && parsedNearLat >= -90 && parsedNearLat <= 90 ? parsedNearLat : null
  const nearLng = Number.isFinite(parsedNearLng) && parsedNearLng >= -180 && parsedNearLng <= 180 ? parsedNearLng : null
  const hasNearCoords = nearLat != null && nearLng != null
  const hasNear = Boolean(nearParam || hasNearCoords)
  const placeParam = searchParams.get('place') || ''
  const attractionParam = searchParams.get('attraction') || ''

  const [drawerOpen, setDrawerOpen] = useState(false)

  const csvValues = (key: string): string[] =>
    (searchParams.get(key) || '').split(',').map((item) => item.trim()).filter(Boolean)

  const updateParam = (key: string, value: string | null, resetPage = true) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    if (resetPage) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  const toggleCsv = (key: string, value: string) => {
    const set = new Set(csvValues(key))
    if (set.has(value)) set.delete(value)
    else set.add(value)
    updateParam(key, set.size ? [...set].join(',') : null)
  }

  const typeFilter = csvValues('type')
  const durationFilter = csvValues('duration')
  const parsePriceParam = (key: string): number | null => {
    const raw = searchParams.get(key)
    if (!raw) return null
    const value = Number(raw)
    return Number.isFinite(value) ? value : null
  }
  const priceMinParam = parsePriceParam('priceMin')
  const priceMaxParam = parsePriceParam('priceMax')
  const categoryFilter = csvValues('category')
  const destinationFilter = csvValues('location')
  const ratingFilter = (searchParams.get('rating') || '').trim()
  const freeCancellation = searchParams.get('freeCancellation') === 'true'
  const pickupOnly = searchParams.get('pickup') === 'true'
  const sortVal = (searchParams.get('sort') || 'recommended') as SortKey
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const TOUR_TYPE_OPTIONS = useMemo(() => [
    { value: 'day', label: t('allTours.typeDay') },
    { value: 'multi-day', label: t('allTours.typeMulti') },
  ] as const, [t])

  const DURATION_BUCKETS = useMemo(() => [
    { value: 'under-4', label: t('allTours.duration1'), match: (m: number) => m > 0 && m < 240 },
    { value: '4-6', label: t('allTours.duration2'), match: (m: number) => m >= 240 && m <= 360 },
    { value: 'full-day', label: t('allTours.duration3'), match: (m: number) => m > 360 && m < 1440 },
    { value: '2-3-days', label: t('allTours.duration4'), match: (m: number) => m >= 2880 && m <= 4320 },
    { value: '4-plus-days', label: t('allTours.duration5'), match: (m: number) => m > 4320 },
  ], [t])

  const SECTION_TITLES: Record<string, string> = useMemo(() => ({
    'Recommended': t('allTours.sectionRecommended'),
    'Day Tours': t('allTours.sectionDayTours'),
    'Multi-Day Tours': t('allTours.sectionMultiDay'),
    'Top Rated': t('allTours.sectionTopRated'),
    'Sell Out': t('allTours.sectionSellOut'),
    'Last Minute Deals': t('allTours.sectionSpecial'),
    'Top Attractions Nearby': t('allTours.sectionAttractions'),
    'New Experiences': t('allTours.sectionNew'),
    'Top Recommendations': t('allTours.sectionTopRecommendations'),
  }), [t])

  // Pill-chip sort row in the shared catalogue vocabulary.
  const SORT_CHIPS = useMemo(() => [
    { value: 'recommended', label: t('allTours.sortRecommended', { defaultValue: 'Recommended' }) },
    { value: 'rating', label: t('allTours.sortTopRated', { defaultValue: 'Highest rated' }) },
    { value: 'popular', label: t('allTours.sortMostReviewed', { defaultValue: 'Most reviewed' }) },
    { value: 'price-low', label: t('allTours.sortPriceLow', { defaultValue: 'Price: low to high' }) },
    { value: 'price-high', label: t('allTours.sortPriceHigh', { defaultValue: 'Price: high to low' }) },
    ...(hasNear
      ? [{ value: 'near', label: t('allTours.sortClosest', { defaultValue: 'Closest' }) }]
      : []),
  ] as const, [t, hasNear])

  // Unified listing query: the client sends the RAW query and the SERVER decides
  // whether it's a place (scope to it, with region fallback) or a plain text
  // search. One request — no resolve→listing waterfall, so there is no window in
  // which the page can render a placeholder scope.
  const { data: allToursData, isPending, isError, error } = useAllExpeditionTours({
    mood: moodParam,
    near: nearParam,
    nearLat,
    nearLng,
    q: placeParam,
  })
  const allTours = allToursData?.tours
  // Read scope fields straight off the hook result rather than via an
  // intermediate object binding — a local object reference is treated as
  // mutable by React Compiler, which then can't preserve this component's
  // manual memoization.
  //
  // When the backend widened the search to the place's region (the place itself
  // has no tours), the result is region-level, not place-level — rank by
  // popularity instead of place relevance and label it honestly.
  const fallbackRegion = allToursData?.placeScope?.fallbackRegion ?? null
  const placeValue = allToursData?.placeScope?.displayName || allToursData?.placeScope?.requested || placeParam
  // The region the place sits in (sent for both modes). Viewing a place-scoped
  // listing personalizes the homepage, so this is applied no matter which route
  // brought the user here — suggestion click, recent search, shared link, Back.
  const scopeRegion = allToursData?.placeScope?.region || fallbackRegion
  useEffect(() => {
    if (scopeRegion) setLocation(scopeRegion)
  }, [scopeRegion, setLocation])
  // Only a true in-place scope gets place ranking; region fallback and text
  // searches sort by popularity. Computed in the component body (not inside the
  // memo) so the memo's dependency list stays compiler-friendly.
  const isPlaceQuery = allToursData?.placeScope?.mode === 'place'
  const effectiveSortKey: SortKey =
    sortVal === 'near'
      ? 'near'
      : sortVal === 'recommended' && isPlaceQuery && !fallbackRegion
        ? 'place'
        : sortVal === 'recommended' && hasNear
          ? 'near'
          : sortVal === 'recommended' && sectionParam
            ? sectionSortKey(sectionParam)
            : sortVal
  const { data: filterOptionData } = useTourFilterOptions()

  // Single lightweight call to get section tour IDs (reads pre-computed Redis
  // cache). The backend's curated cache for the homepage's top recommendations
  // is named "Recommended"; the chip and URL keep the user-facing section name.
  const sectionIdFetchName = sectionParam === 'Top Recommendations' ? 'Recommended' : sectionParam
  const { data: sectionTourIdList } = useSectionTourIds(sectionIdFetchName)
  const isOffersSection = sectionParam === 'Last Minute Deals'
  const { data: offerTours } = useHomepageOffers(50)
  const { data: sellOutTours } = useLikelySellOut(50)
  const offersMap = useMemo(() => {
    if (!offerTours?.length) return null
    const map = new Map<string, HomepageOfferTour>()
    for (const o of offerTours) map.set(o.id, o)
    return map
  }, [offerTours])

  // Id + normalized-title membership of the homepage sell-out list, so cards
  // carry the same "Likely to sell out" tag they get on the homepage (which
  // uses SellOutProvider around its sections).
  const sellOutSet = useMemo(() => {
    if (!sellOutTours?.length) return null
    const ids = new Set<string>()
    const titles = new Set<string>()
    for (const t of sellOutTours) {
      if (t.id) ids.add(t.id)
      if (t.title) titles.add(normalizeTitle(t.title))
    }
    return { ids, titles }
  }, [sellOutTours])

  const isSellOutTour = (tour: TourCardData): boolean => {
    if (sectionParam === 'Sell Out') return true
    if (!sellOutSet) return false
    if (tour.id && sellOutSet.ids.has(tour.id)) return true
    const title = normalizeTitle(tour.title)
    return !!title && sellOutSet.titles.has(title)
  }
  const sectionTourIds = useMemo(() => {
    if (!sectionTourIdList?.length) return null
    return new Set(sectionTourIdList)
  }, [sectionTourIdList])

  // Fetch tours for a specific attraction (when ?attraction= is set)
  const { data: attractionToursData, isLoading: isLoadingAttractionTours } = useAttractionTours(attractionParam, 50)
  const attractionTourIds = useMemo(() => {
    if (!attractionParam || !attractionToursData?.length) return null
    return new Set(attractionToursData.map(t => t.id))
  }, [attractionParam, attractionToursData])

  // True when an attraction search returned zero linked tours — the page should
  // show the "not quite there yet" empty state for the attraction, then fall
  // back to region-level tours below.
  const hasZeroAttractionTours = !!attractionParam
    && !isLoadingAttractionTours
    && attractionToursData !== undefined
    && attractionToursData.length === 0

  // Single "we don't know the result set yet" flag. `isPending` is react-query's
  // "no data for the current query key yet", which covers the first frame (before
  // the fetch starts) as well as the request itself — so the header can never
  // render a count or scope before the server has told us what it resolved to.
  // The attraction-tours fetch is included because the grid would otherwise show
  // the unfiltered place list before the attraction filter is known.
  const isBusy = isPending || (!!attractionParam && isLoadingAttractionTours)

  // Price bounds come from the fetched catalogue so the slider always spans
  // the real offer, with $0 as the floor and a rounded ceiling.
  const priceValues = (allTours ?? [])
    .map((tour) => tour.priceValue)
    .filter((value): value is number => value != null && Number.isFinite(value))
  const priceFloor = 0
  const priceCeiling = Math.max(
    100,
    Math.ceil(Math.max(200, ...(priceValues.length ? priceValues : [200])) / 100) * 100,
  )
  const priceRange: PriceRangeValue = {
    min: Math.min(priceMinParam ?? priceFloor, priceCeiling),
    max: Math.max(priceMaxParam ?? priceCeiling, priceFloor),
  }
  const updatePriceRange = (next: PriceRangeValue) => {
    const params = new URLSearchParams(searchParams)
    if (next.min === priceFloor) params.delete('priceMin')
    else params.set('priceMin', String(next.min))
    if (next.max === priceCeiling) params.delete('priceMax')
    else params.set('priceMax', String(next.max))
    params.delete('page')
    setSearchParams(params, { replace: true })
  }

  // React Compiler is enabled in this build and memoizes this automatically.
  // A manual useMemo it cannot preserve makes it skip the ENTIRE component
  // (react-hooks/preserve-manual-memoization), and its own analysis handles
  // deps a dep-array cannot express (e.g. hook-derived values).
  const filteredTours = (() => {
  let list = allTours || []

  if (typeFilter.length > 0) {
    list = list.filter((tour) => {
      const isMultiDay = (tour.durationMinutes ?? 0) >= 1440
      return typeFilter.includes(isMultiDay ? 'multi-day' : 'day')
    })
  }
  if (durationFilter.length > 0) {
    list = list.filter((tour) => {
      const mins = tour.durationMinutes
      if (mins == null || mins <= 0) return false
      return durationFilter.some(value => DURATION_BUCKETS.find(b => b.value === value)?.match(mins))
    })
  }
  if (priceMinParam != null || priceMaxParam != null) {
    list = list.filter((tour) => {
      const price = tour.priceValue
      if (price == null) return false
      return (
        (priceMinParam == null || price >= priceMinParam) &&
        (priceMaxParam == null || price <= priceMaxParam)
      )
    })
  }
  if (ratingFilter) {
    const minRating = Number(ratingFilter)
    if (Number.isFinite(minRating)) {
      list = list.filter((tour) => (tour.ratingValue ?? 0) >= minRating)
    }
  }
  if (freeCancellation) {
    // "Free cancellation" as shown on the card: the policy says free and is not
    // the non-refundable exception.
    list = list.filter((tour) =>
      Boolean(tour.cancellationPolicy) &&
      /free/i.test(tour.cancellationPolicy as string) &&
      !/non[- ]?refundable/i.test(tour.cancellationPolicy as string),
    )
  }
  if (pickupOnly) {
    list = list.filter((tour) => Boolean(tour.pickupIncluded) || tour.meetingMode === 'pickup')
  }
  if (categoryFilter.length > 0) {
    list = list.filter((tour) => categoryFilter.some(c => c.toLowerCase() === tour.category?.toLowerCase()))
  }
  if (destinationFilter.length > 0) {
    list = list.filter((tour) => {
      const locLower = tour.location.toLowerCase()
      return destinationFilter.some((d) => {
        const dl = d.toLowerCase()
        return locLower === dl || locLower.startsWith(`${dl},`) || locLower.includes(`, ${dl}`)
      })
    })
  }

  // Filter by section algorithm (tours curated by the homepage backend)
  if (sectionTourIds) {
    list = list.filter(tour => sectionTourIds.has(tour.id))
  }

  // Filter by attraction (tours that visit a specific attraction)
  if (attractionTourIds) {
    list = list.filter(tour => attractionTourIds.has(tour.id))
  }

  return applySort(list, effectiveSortKey)
  })()

  const totalCount = filteredTours.length
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  // Cheap slice — no manual memo (React Compiler memoizes it, and a manual one
  // it can't preserve makes it skip the whole component).
  const displayTours = filteredTours.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // The Top Recommendations section renders the homepage's card design (the
  // shared grid: stacked cards in a desktop grid, the swipe rail on mobile)
  // instead of the standard TourCard grid. Descriptions come from the tour
  // detail endpoint per visible page, exactly like the homepage section.
  const isTopRecommendationsSection = sectionParam === 'Top Recommendations'
  const topRecItems: TopRecItem[] = isTopRecommendationsSection
    ? displayTours.map((tour) => ({
        id: tour.id,
        title: tour.title,
        slug: tour.slug,
        image: tour.image,
      }))
    : []
  const topRecDescriptions = useTourDescriptionsByIds(
    isTopRecommendationsSection ? displayTours.map((tour) => tour.id) : [],
    isTopRecommendationsSection && displayTours.length > 0,
  )

  const filterOptions = useMemo(() => {
    const optionDestinations = [...(filterOptionData?.destinations || [])]
    if (locationParam && !optionDestinations.some(d => d.toLowerCase() === locationParam.toLowerCase())) {
      optionDestinations.push(locationParam)
    }
    return {
      destinations: optionDestinations.map(v => ({ value: v, label: v })),
      categories: (filterOptionData?.categories || []).map(v => ({ value: v, label: v })),
    }
  }, [filterOptionData, locationParam])

  // The vertical's name, shared with the tablist (hero.verticalTours renders
  // through its defaultValue in every locale).
  const toursTitle = t('hero.verticalTours', { defaultValue: 'Tours & Activities' })
  const baseTitle = attractionParam
    ? hasZeroAttractionTours
      ? t('sections.toursIn', { location: placeValue || placeParam || attractionParam })
      : attractionParam
    : placeParam
    ? fallbackRegion
      ? t('sections.toursInRegion', { region: fallbackRegion })
      : t('sections.toursIn', { location: placeValue || placeParam })
    : moodParam
    ? moodParam
    : locationParam
    ? t('sections.toursIn', { location: locationParam })
    : SECTION_TITLES[sectionParam] || t('allTours.pageTitle')

  // When arriving "near {city}" or with a coordinate origin, surface it in the
  // heading. A bare coordinate link (exact fix outside a known city) says
  // "near you", never a default city it didn't actually resolve to.
  const pageTitle = nearParam
    ? t('allTours.nearLocation', { title: toursTitle, location: nearParam, defaultValue: '{{title}} near {{location}}' })
    : hasNearCoords
      ? t('allTours.nearLocation', {
          title: toursTitle,
          location: t('allTours.yourLocation', { defaultValue: 'you' }),
          defaultValue: '{{title}} near {{location}}',
        })
      : baseTitle

  // Active filter chips in the shared vocabulary. Scope chips (section, mood,
  // attraction) remove their scope param; filter chips toggle their value.
  const activeChips: ActiveChip[] = []
  const pushChip = (key: string, label: string, remove: () => void) =>
    activeChips.push({ key, label, remove })
  if (sectionParam) {
    pushChip('section', SECTION_TITLES[sectionParam] || sectionParam, () => updateParam('section', null))
  }
  if (moodParam) pushChip('mood', moodParam, () => updateParam('mood', null))
  if (attractionParam) pushChip('attraction', attractionParam, () => updateParam('attraction', null))
  for (const value of typeFilter) {
    pushChip(`type-${value}`, TOUR_TYPE_OPTIONS.find((o) => o.value === value)?.label ?? value, () => toggleCsv('type', value))
  }
  for (const value of durationFilter) {
    pushChip(`duration-${value}`, DURATION_BUCKETS.find((b) => b.value === value)?.label ?? value, () => toggleCsv('duration', value))
  }
  if (priceMinParam != null || priceMaxParam != null) {
    pushChip('price', 'Price range', () => {
      updateParam('priceMin', null, false)
      updateParam('priceMax', null)
    })
  }
  if (ratingFilter) {
    pushChip('rating', `${ratingFilter}+`, () => updateParam('rating', null))
  }
  if (freeCancellation) {
    pushChip('freeCancellation', t('allTours.freeCancellation', { defaultValue: 'Free cancellation' }), () => updateParam('freeCancellation', null))
  }
  if (pickupOnly) {
    pushChip('pickup', t('allTours.pickupIncluded', { defaultValue: 'Pickup included' }), () => updateParam('pickup', null))
  }
  for (const value of categoryFilter) {
    pushChip(`category-${value}`, value, () => toggleCsv('category', value))
  }
  for (const value of destinationFilter) {
    pushChip(`location-${value}`, value, () => toggleCsv('location', value))
  }

  const clearAll = () => {
    const next = new URLSearchParams(searchParams)
    for (const key of ['type', 'duration', 'priceMin', 'priceMax', 'rating', 'category', 'location', 'freeCancellation', 'pickup', 'sort', 'page']) {
      next.delete(key)
    }
    setSearchParams(next, { replace: true })
    setDrawerOpen(false)
  }

  // Pagination controls sit at the very bottom of the list: after a page swap,
  // glide back to the top of the page and take keyboard focus along, so the
  // new results are never left off-screen behind the user. Honours the user's
  // reduced-motion preference (instant jump instead of a smooth glide).
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnToResultsTop = () => {
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    headingRef.current?.focus({ preventScroll: true })
  }

  const goToPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return
    updateParam('page', nextPage > 1 ? String(nextPage) : null, false)
    returnToResultsTop()
  }

  // Real back navigation when the user arrived from within the app; otherwise
  // (direct link / new tab, where there is no in-app history) go to the
  // homepage so the button is never a dead end.
  const handleBack = useCallback(() => {
    const idx = typeof window !== 'undefined' ? (window.history.state?.idx ?? 0) : 0
    if (idx > 0) navigate(-1)
    else navigate('/')
  }, [navigate])

  const seoTitle = fallbackRegion
    ? `Tours & Activities in ${fallbackRegion}`
    : nearParam
    ? `Tours & Activities near ${nearParam}`
    : hasNearCoords
    ? 'Tours & Activities near you'
    : placeParam
    ? `Tours & Activities in ${placeValue || placeParam}`
    : moodParam
    ? `${moodParam} Tours in Ghana`
    : sectionParam && SECTION_TITLES[sectionParam]
    ? `${SECTION_TITLES[sectionParam]} in Ghana`
    : 'Tours & Activities in Ghana'

  const seoDescription = placeParam
    ? `Discover ${totalCount || 'the best'} tours and experiences in ${placeParam}, Ghana. Book cultural tours, food tours, wildlife safaris, and adventure activities. Free cancellation, best prices guaranteed.`
    : 'Book popular Ghana tours and experiences. Discover recommended things to do, with free cancellation and reserve now, pay later options.'

  const seoKeywords = placeParam
    ? `${placeParam} tours, things to do in ${placeParam}, ${placeParam} Ghana, ${placeParam} activities, ${placeParam} experiences, Ghana tours, book tours in ${placeParam}`
    : 'Ghana tours, things to do in Ghana, Ghana experiences, Accra tours, Cape Coast tours, Ghana safari, Ghana food tour, Ghana cultural tour, West Africa tours'

  // One filter panel in the shared pill vocabulary, rendered in the desktop
  // rail and the mobile drawer. Facets follow the review-market standard
  // (category, destination, type, duration, price, rating, services) mapped to
  // what the tour data supports.
  const filterPanel = (
    <div className="cat-panel">
      <FilterGroup legend={t('allTours.filterCollection', { defaultValue: 'Collection' })}>
        <FilterPill active={!sectionParam} onClick={() => updateParam('section', null)}>
          {t('allTours.sectionAll', { defaultValue: 'All tours' })}
        </FilterPill>
        {Object.entries(SECTION_TITLES).map(([value, label]) => (
          <FilterPill
            key={value}
            active={sectionParam === value}
            onClick={() => updateParam('section', sectionParam === value ? null : value)}
          >
            {label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend={t('allTours.filterSort', { defaultValue: 'Sort' })}>
        {SORT_CHIPS.map((option) => (
          <FilterPill
            key={option.value}
            active={sortVal === option.value}
            onClick={() => updateParam('sort', option.value === 'recommended' ? null : option.value)}
          >
            {option.label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend={t('allTours.filterCategory')}>
        {filterOptions.categories.map((option) => (
          <FilterPill
            key={option.value}
            active={categoryFilter.includes(option.value)}
            onClick={() => toggleCsv('category', option.value)}
          >
            {option.label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend={t('allTours.filterDestination', { defaultValue: 'Destination' })}>
        {filterOptions.destinations.map((option) => (
          <FilterPill
            key={option.value}
            active={destinationFilter.includes(option.value)}
            onClick={() => toggleCsv('location', option.value)}
          >
            {option.label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend={t('allTours.filterType')}>
        {TOUR_TYPE_OPTIONS.map((option) => (
          <FilterPill
            key={option.value}
            active={typeFilter.includes(option.value)}
            onClick={() => toggleCsv('type', option.value)}
          >
            {option.label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend={t('allTours.filterDuration', { defaultValue: 'Duration' })}>
        {DURATION_BUCKETS.map((bucket) => (
          <FilterPill
            key={bucket.value}
            active={durationFilter.includes(bucket.value)}
            onClick={() => toggleCsv('duration', bucket.value)}
          >
            {bucket.label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend={t('allTours.filterPrice')}>
        <PriceRangeSlider
          min={priceFloor}
          max={priceCeiling}
          value={priceRange}
          onChange={updatePriceRange}
          label={t('allTours.filterPrice')}
          count={filteredTours.length}
        />
      </FilterGroup>

      <FilterGroup legend={t('common.rating')}>
        {RATING_MIN_OPTIONS.map((option) => (
          <FilterPill
            key={option.value}
            active={ratingFilter === option.value}
            onClick={() => updateParam('rating', ratingFilter === option.value ? null : option.value)}
          >
            {option.label}
          </FilterPill>
        ))}
      </FilterGroup>

      <FilterGroup legend={t('allTours.filterServices', { defaultValue: 'Good to know' })}>
        <FilterPill
          active={freeCancellation}
          onClick={() => updateParam('freeCancellation', freeCancellation ? null : 'true')}
        >
          {t('allTours.freeCancellation', { defaultValue: 'Free cancellation' })}
        </FilterPill>
        <FilterPill
          active={pickupOnly}
          onClick={() => updateParam('pickup', pickupOnly ? null : 'true')}
        >
          {t('allTours.pickupIncluded', { defaultValue: 'Pickup included' })}
        </FilterPill>
      </FilterGroup>
    </div>
  )

  return (
    <div className="all-tours-page">
      <SEO
        title={seoTitle}
        appendSiteName
        description={seoDescription}
        keywords={seoKeywords}
        // Mirrors the prerendered copy: ?place= is self-canonical (SEO.tsx
        // keeps the param), and a place with no tours stays served but out of
        // the index so an invented town cannot mint a duplicate of /tours.
        robots={
          placeParam && !isPending && (allTours?.length ?? 0) === 0
            ? 'noindex, follow'
            : undefined
        }
        jsonLd={[
          buildBreadcrumbSchema([
            { name: 'Home', url: 'https://www.travioghana.com/' },
            ...(placeParam
              ? [{ name: placeParam, url: `https://www.travioghana.com/tours?place=${encodeURIComponent(placeParam)}` }]
              : []),
            { name: 'Tours', url: 'https://www.travioghana.com/tours' },
          ]),
          ...(filteredTours.length > 0 ? [buildItemListSchema(
            filteredTours.slice(0, 20).map((t: TourCardData) => ({
              name: t.title,
              url: `https://www.travioghana.com/tour/${encodeURIComponent(t.id)}/${encodeURIComponent(t.slug)}`,
              image: t.image || undefined,
            }))
          )] : []),
        ]}
      />
      <VerticalPageTransition className="all-tours-container">
        <BrowseResultsHeader vertical="tours" />
        <div className="cat-head">
          <div className="cat-head__heading">
            {isBusy ? (
              <div className="all-tours-title-skeleton" aria-hidden="true" />
            ) : (
              <h1 className="all-tours-title" ref={headingRef} tabIndex={-1}>{pageTitle}</h1>
            )}
            {isBusy ? (
              <p className="cat-summary">{t('allTours.loading')}</p>
            ) : (
              <p className="cat-summary">
                {totalCount === 1
                  ? t('allTours.tourFound', { count: totalCount })
                  : t('allTours.toursFound', { count: totalCount })}
              </p>
            )}
            <button
              type="button"
              className="all-tours-back-inline"
              onClick={handleBack}
              aria-label={t('allTours.back', { defaultValue: 'Go back' })}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>{t('allTours.back', { defaultValue: 'Back' })}</span>
            </button>
          </div>
          <FiltersToggle
            onClick={() => setDrawerOpen(true)}
            count={activeChips.length}
            open={drawerOpen}
          />
        </div>

        <div className="cat-layout">
          <aside className="cat-rail" aria-label="Tour filters" data-lenis-prevent>
            <div className="cat-rail__head">
              <h2>{t('allTours.filters')}</h2>
              {activeChips.length > 0 && (
                <button type="button" className="cat-rail__clear" onClick={clearAll}>
                  {t('allTours.clearFilters')}
                </button>
              )}
            </div>
            {filterPanel}
          </aside>

          <div className="cat-main">
            {isBusy && displayTours.length === 0 && (
              isTopRecommendationsSection ? (
                <TopRecommendationsGrid items={[]} descriptions={topRecDescriptions} isLoading layout="cards" />
              ) : (
                <div className="all-tours-grid">
                  {Array.from({ length: PAGE_SIZE }).map((_, i) => (
                    <TourCardSkeleton key={i} />
                  ))}
                </div>
              )
            )}

            {isError && (
              <CatalogueError
                title={t('allTours.failedToLoad')}
                body={(error as Error)?.message || t('allTours.tryAgain')}
                onRetry={() => window.location.reload()}
              />
            )}

            {!isBusy && !isError && (
              isTopRecommendationsSection ? (
                <TopRecommendationsGrid items={topRecItems} descriptions={topRecDescriptions} layout="cards" />
              ) : (
              <div className="all-tours-grid">
                <AnimatePresence mode="popLayout">
                  {displayTours.map((tour) => (
                    <motion.div
                      key={tour.slug || tour.title}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.25 }}
                    >
                      <TourCard
                        id={tour.id}
                        title={tour.title}
                        category={tour.category}
                        duration={tour.duration}
                        features={tour.features}
                        price={tour.price}
                        rating={tour.rating}
                        reviews={tour.reviews}
                        location={tour.location}
                        image={tour.image}
                        photos={tour.photos}
                        source={tour.source}
                        externalUrl={tour.externalUrl}
                        slug={tour.slug}
                        supplierName={tour.supplierName}
                        difficulty={tour.difficulty}
                        cancellationPolicy={tour.cancellationPolicy}
                        pickupIncluded={tour.pickupIncluded}
                        meetingMode={tour.meetingMode}
                        languages={tour.languages}
                        discount={offersMap?.get(tour.id) ? computeDiscountLabel(offersMap.get(tour.id)!) : undefined}
                        specialOffers={offersMap?.get(tour.id)?.specialOffers}
                        hideOfferBadge={isOffersSection}
                        likelyToSellOut={isSellOutTour(tour)}
                        imageClean
                        hideFeatures
                        compactDurationOnMobile
                        bodyOfferBadgesOnMobile
                        openInNewTab
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              )
            )}

            {!isBusy && !isError && !hasZeroAttractionTours && displayTours.length === 0 && (
              <NoToursEmptyState
                location={placeParam || nearParam || locationParam || currentLocation || ''}
                onBrowseAll={() => navigate('/tours')}
              />
            )}

            {!isBusy && !isError && (
              <CataloguePagination
                page={page}
                pages={totalPages}
                onPage={goToPage}
                label="Tours pages"
                prevLabel={t('allTours.prev', { defaultValue: 'Previous' })}
                nextLabel={t('allTours.next', { defaultValue: 'Next' })}
              />
            )}
          </div>
        </div>
      </VerticalPageTransition>

      <CatalogueDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t('allTours.filters')}
        footer={
          <>
            {activeChips.length > 0 && (
              <button type="button" className="cat-drawer__clear" onClick={clearAll}>
                {t('allTours.clearFilters')} ({activeChips.length})
              </button>
            )}
            <button
              type="button"
              className="cat-drawer__apply"
              onClick={() => setDrawerOpen(false)}
            >
              {t('allTours.showResults', { defaultValue: 'Show results' })}
            </button>
          </>
        }
      >
        {filterPanel}
      </CatalogueDrawer>

      {/* Every other page ends with the footer; without it this page was the
          only inventory route with no internal links out of it at all. */}
      <Footer />
    </div>
  )
}
