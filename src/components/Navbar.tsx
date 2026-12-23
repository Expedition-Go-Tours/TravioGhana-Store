import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { tourPath } from '../lib/tourPath'
import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { toast } from 'sonner'
import { BedDouble, Globe, Megaphone, LayoutDashboard, ChevronRight, LogIn, LogOut, DollarSign, Bell, Settings, MapPin, UtensilsCrossed } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n/config'
import { resolveLanguage } from '../i18n/languages'
import { useCurrency } from '../contexts/CurrencyContext'
import OptimizedImage from './shared/OptimizedImage'
import logoSrc from '../assets/TravioGhana_Logo.svg'
import userSrc from '../assets/icons/User Circle.png'
import { subscribeToAuthState, signOutUser, getStoredAuthUser, type AuthUser } from '../lib/auth'
import { readBookingsSeen, writeBookingsSeen, type BookingsBadgeScope } from '../lib/bookingsBadge'
import { shouldIdlePrefetch } from '../lib/perfProfile'
import { prefetchPlacesHome, prefetchRestaurantHome, prefetchStaysHome, prefetchToursHome } from '../lib/prefetchVertical'
import { prefetchSupportPages } from '../lib/prefetchSupport'
import { useSupplierStatus } from '../hooks/useSupplierStatus'
import { getSupplierPortalUrl } from '../lib/supplier'
import { useMyBookingsCount } from '../hooks/useExpeditionBookings'
import { countActiveStayBookings, useMyStayBookings } from '../hooks/useMyStayBookings'
import { useSavedStays } from '../hooks/useSavedStays'
import { useModalLock } from '../hooks/useModalLock'
import { useWishlist } from '../context/WishlistContext'
import { useLocationSearch } from '../context/LocationSearchContext'
import { useContinuePlanning } from '../context/ContinuePlanningContext'
import { useSearchInput } from '../context/SearchInputContext'
import { useSearchAutocomplete, type SearchSuggestion } from '../hooks/useSearchAutocomplete'
import { searchStayPlaces, searchStaySuggestions, STAYS, type Stay, type StayPlace } from '../data/stays'
import { buildStaySearchHref } from '../lib/staysScope'
import { currentStaySearchContext } from '../lib/staySearchContext'
import { useRestaurantSearch, type RestaurantPlaceSuggestion } from '../hooks/useRestaurantSearch'
import type { RestaurantVenue } from '../hooks/useRestaurantVenues'
import {
  resolveRestaurantSearch,
  restaurantPlaceHref,
  restaurantSearchHref,
} from '../lib/restaurantScope'
import { placeSuggestionHref, resolvePlaceSearch } from '../lib/placeSearch'
import { verticalHomeForPath } from '../lib/heroVertical'
import { DashboardApp } from '../lib/storefrontPages'
import { BookingHistoryPage, WishlistPage } from '../lib/dashboardSubpages'
import { prepareVerticalSwitch } from '../lib/useVerticalScrollReset'
import { scrollToPosition } from '../lib/scrollToTop'
import { useRecentSearches, type RecentSearch } from '../hooks/useRecentSearches'
import BookingsIcon from './shared/BookingsIcon'
import SearchSuggestionIcon from './shared/SearchSuggestionIcon'
import LanguageCurrencyModal from './LanguageCurrencyModal'
import MobileSubDrawer, { type SubDrawerTab } from './MobileSubDrawer'
import './Navbar.css'

const navDropdownVariants: Variants = {
  hidden: { opacity: 0, y: -6, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.18, ease: 'easeOut' },
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.985,
    transition: { duration: 0.15, ease: 'easeIn' },
  },
}

/* Mobile drawer: a settled slide on the way in (spring, no overshoot) and a
   short accelerating slide on the way out. Keeping the exit a tween avoids the
   "sticky" tail a bouncy spring leaves when the panel is dismissing. */
const navMobileOverlayVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.18, ease: 'easeIn' } },
}

const navMobileDrawerVariants: Variants = {
  hidden: { x: '100%' },
  show: {
    x: 0,
    transition: { type: 'spring', stiffness: 380, damping: 36, mass: 0.9 },
  },
  exit: { x: '100%', transition: { duration: 0.22, ease: 'easeIn' } },
}

/* BookingsIcon now lives in components/shared/BookingsIcon.tsx (imported above)
   so the search-dropdown suggestion icons can reuse it. */

/** Restaurant / place rows for the compact navbar search on restaurant routes. */
type NavRestaurantRow =
  | {
      kind: 'restaurant'
      id: string
      name: string
      subtitle: string
      venue: RestaurantVenue
    }
  | {
      kind: 'place'
      id: string
      name: string
      subtitle: string
      place: RestaurantPlaceSuggestion
    }

type NavStayOption =
  | {
      kind: 'place'
      id: string
      name: string
      subtitle: string
      place: StayPlace
    }
  | {
      kind: 'stay'
      id: string
      name: string
      subtitle: string
      stay: Stay
    }

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

interface NavbarProps {
  onOpenAuth?: (mode: 'signin' | 'signup') => void
}

/**
 * Hand an approved supplier off to their own dashboard in a new tab, leaving the
 * storefront open behind it. They left to do work in the portal, not to keep
 * browsing, and a same-tab load left them with no way back but the back button.
 *
 * The opener is severed by hand rather than with the `noopener` window feature
 * the rest of the app passes: `noopener` makes `window.open` return null on
 * success too, which would make the blocked-popup branch below fire every time
 * and bounce the portal into the same tab. The null return is reserved for
 * "a blocker refused us", and then a same-tab load beats a dead click.
 */
function openPortalInNewTab(url: string) {
  const tab = window.open(url, '_blank')
  if (tab) {
    tab.opener = null
    return
  }
  window.location.assign(url)
}

export default function Navbar({ onOpenAuth }: NavbarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  // '/tour/<id>[/<slug>]' only — '/tours' (All Tours) starts with '/tour' too
  // but has its own 1400px content column, so it must not inherit the
  // detail navbar column (1520px) and end up misaligned.
  const isTourDetailPage = location.pathname.startsWith('/tour/')
  // Place and restaurant detail pages share the same 1520px column with
  // 32/24/16px gutters as tour detail, so their navbar uses the same bounds.
  // Listing and owner/management routes keep their own layouts.
  const isPlaceDetailPage = /^\/places\/[^/]+\/?$/.test(location.pathname)
  const isRestaurantDetailPage = /^\/restaurants\/(?!(?:manage|own)(?:\/|$))[^/]+\/?$/.test(
    location.pathname,
  )
  const usesDetailColumn = isTourDetailPage || isPlaceDetailPage || isRestaurantDetailPage
  const [user, setUser] = useState<AuthUser | null>(getStoredAuthUser)
  const [searchBarSticky, setSearchBarSticky] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 1024px)').matches
      : false
  ))
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(max-width: 1024px)')
    const handleChange = (event: MediaQueryListEvent) => setIsMobileViewport(event.matches)
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])
  // The tinted "over the hero" navbar belongs on both vertical homepages while
  // the hero is still at the top. Results pages, detail pages and footer pages
  // render a solid white navbar from the first frame instead of starting
  // translucent and flipping to white once their content mounts.
  const isRestaurantsHome = location.pathname === '/restaurants' && !location.search
  const isStaysHome = location.pathname === '/stays' && !location.search
  const isPlacesHome = location.pathname === '/places' && !location.search
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [subDrawerTab, setSubDrawerTab] = useState<SubDrawerTab | null>(null)
  // Reset the sub-drawer whenever the mobile menu closes (render-phase state
  // adjustment — the linter-approved way to sync state to a prop change).
  const [prevMenuOpen, setPrevMenuOpen] = useState(mobileMenuOpen)
  if (!mobileMenuOpen && prevMenuOpen) {
    setPrevMenuOpen(false)
    setSubDrawerTab(null)
  }
  if (mobileMenuOpen && !prevMenuOpen) {
    setPrevMenuOpen(true)
  }
  // Freeze the page behind the drawer (Lenis included) while it is open, and
  // restore it — and the opener's focus — when it closes.
  useModalLock({
    active: mobileMenuOpen,
    onEscape: () => setMobileMenuOpen(false),
  })
  const [signingOut, setSigningOut] = useState(false)
  const [langCurrencyOpen, setLangCurrencyOpen] = useState(false)
  // Which tab the shared picker opens on — the globe defaults to language, the
  // mobile menu rows pick their own.
  const [pickerTab, setPickerTab] = useState<'language' | 'currency'>('language')
  const dropdownRef = useRef<HTMLDivElement>(null)
  const { t } = useTranslation()
  const { currency } = useCurrency()
  const { tourWishlistCount, restaurantWishlistCount, placeWishlistCount } = useWishlist()
  const { stays: savedStays } = useSavedStays()
  const { searchValue: navSearchValue, setSearchValue: setNavSearchValue } = useSearchInput()
  const [showNavDropdown, setShowNavDropdown] = useState(false)
  const [navHighlightedIndex, setNavHighlightedIndex] = useState(-1)
  const [navIsFocused, setNavIsFocused] = useState(false)
  const navSearchRef = useRef<HTMLDivElement>(null)
  const navInputRef = useRef<HTMLInputElement>(null)
  // On restaurant routes the compact search must search restaurants, not the
  // tours index: a diner who scrolls and searches a restaurant name should land
  // on its results, not an empty Tours page.
  const isRestaurantsPath =
    location.pathname === '/restaurants' || location.pathname.startsWith('/restaurants/')
  // Stays searches the Ghana place/property index, not the tour catalogue:
  // picking a row lands on the /stays results list, never a property detail page.
  const isStaysPath = location.pathname === '/stays' || location.pathname.startsWith('/stays/')
  // The logo is the home link for the storefront the traveller is in. On any
  // Stays route it returns to the Stays home instead of the Tours home.
  const { suggestions: navAllSuggestions, isSearching: navIsSearching } = useSearchAutocomplete(
    navSearchValue,
    { enabled: !isStaysPath },
  )
  // The tour search endpoint ranks tours above places, so "Accra" fills the
  // whole suggestion budget with tours. The stays navbar searches the local
  // stays place index instead, which always returns the city/region rows.
  const navStayPlaces = useMemo(() => searchStayPlaces(navSearchValue, 8), [navSearchValue])
  const navStayOptions = useMemo<NavStayOption[]>(() => {
    const places: NavStayOption[] = navStayPlaces.map((place) => ({
      kind: 'place',
      id: `place-${place.kind}-${place.name}`,
      name: place.name,
      subtitle: place.subtitle,
      place,
    }))
    const stays: NavStayOption[] = searchStaySuggestions(navSearchValue, STAYS, 4).map((stay) => ({
      kind: 'stay',
      id: `stay-${stay.id}`,
      name: stay.name,
      subtitle: [stay.area, stay.city].filter(Boolean).join(', ') || 'Travio stay',
      stay,
    }))
    return [...stays, ...places].slice(0, 8)
  }, [navSearchValue, navStayPlaces])
  // Places searches destinations and attractions only.
  const isPlacesPath =
    location.pathname === '/places' || location.pathname.startsWith('/places/')
  const navSuggestions = useMemo(
    () => (isPlacesPath ? navAllSuggestions.filter((s) => s.kind !== 'tour') : navAllSuggestions),
    [isPlacesPath, navAllSuggestions],
  )
  // The logo is the home button of the vertical being browsed: on a restaurant
  // detail page it returns to the restaurants tab, not to the tours homepage.
  const logoHome = verticalHomeForPath(location.pathname)
  const prefetchLogoHome = useCallback(() => {
    if (logoHome === '/places') prefetchPlacesHome()
    else if (logoHome === '/restaurants') prefetchRestaurantHome()
    else if (logoHome === '/stays') prefetchStaysHome()
    else prefetchToursHome()
  }, [logoHome])
  // The wishlist entry point is contextual to the storefront the traveller is
  // browsing: on the tours side it opens (and counts) saved tours, on the
  // restaurant side saved restaurants. The page's toggle can still switch.
  const wishlistBadgeCount = isStaysPath
    ? savedStays.length
    : isPlacesPath
      ? placeWishlistCount
      : isRestaurantsPath
        ? restaurantWishlistCount
        : tourWishlistCount
  const wishlistHref = isStaysPath
    ? '/dashboard/wishlist?tab=stays'
    : `/dashboard/wishlist?tab=${isPlacesPath ? 'places' : isRestaurantsPath ? 'restaurants' : 'tours'}`
  const restaurantSearch = useRestaurantSearch(isRestaurantsPath ? navSearchValue : '')
  const navRestaurantRows = useMemo<NavRestaurantRow[]>(() => {
    if (!isRestaurantsPath) return []
    const restaurants = restaurantSearch.restaurants.map((venue) => ({
      kind: 'restaurant' as const,
      id: venue.id,
      name: venue.name,
      subtitle: [venue.city, ...(venue.cuisines ?? []).slice(0, 2).map(titleCase)]
        .filter(Boolean)
        .join(' · '),
      venue,
    }))
    const places = restaurantSearch.places.map((place) => ({
      kind: 'place' as const,
      id: `place-${place.name}`,
      name: place.name,
      subtitle: place.subtitle,
      place,
    }))
    return [...restaurants, ...places]
  }, [isRestaurantsPath, restaurantSearch.restaurants, restaurantSearch.places])
  const navActiveCount = isRestaurantsPath
    ? navRestaurantRows.length
    : isStaysPath
      ? navStayOptions.length
      : navSuggestions.length
  const navActiveSearching = isRestaurantsPath ? restaurantSearch.isSearching : isStaysPath ? false : navIsSearching
  const { recentSearches, addSearch, removeSearch, clearAll } = useRecentSearches()
  const { hasActiveSearch, setLocation, resetLocation } = useLocationSearch()
  const { clearContinuePlanning } = useContinuePlanning()
  const { profile: supplierProfile, isApproved } = useSupplierStatus()
  // Counter of the user's active bookings shown on the "Bookings" menu item —
  // contextual to the vertical being browsed, matching the wishlist badge.
  const badgeScope: BookingsBadgeScope = isStaysPath ? 'stays' : 'tours'
  const bookingsHref = isStaysPath ? '/dashboard/bookings?tab=stays' : '/dashboard/bookings'
  const { data: tourBookingsCount = 0 } = useMyBookingsCount('CONFIRMED,PENDING', !!user && !isStaysPath)
  const { data: stayBookings = [] } = useMyStayBookings(!!user && isStaysPath)
  const bookingsCount = isStaysPath ? countActiveStayBookings(stayBookings) : tourBookingsCount
  // Bookings counter is dismissed once the user taps the Bookings item — it
  // only comes back when the count grows beyond what was last seen. Tours and
  // Stays keep separate seen markers.
  const [seenByScope, setSeenByScope] = useState<Record<BookingsBadgeScope, number>>(() => ({
    tours: readBookingsSeen('tours'),
    stays: readBookingsSeen('stays'),
  }))
  const bookingsSeen = seenByScope[badgeScope]
  const showBookingsBadge = bookingsCount > 0 && bookingsCount > bookingsSeen
  const markBookingsSeen = useCallback(() => {
    setSeenByScope((prev) => ({ ...prev, [badgeScope]: bookingsCount }))
    writeBookingsSeen(bookingsCount, badgeScope)
  }, [bookingsCount, badgeScope])

  useEffect(() => {
    const unsub = subscribeToAuthState((u) => setUser(u))
    return () => { unsub.then((fn) => fn()) }
  }, [])

  // Drop-shadow only once the page is actually scrolling, on every route —
  // the navbar rests flat against the page like it does over the homepage hero.
  // State only flips on the threshold crossing, so scrolling never re-renders.
  const [elevated, setElevated] = useState(false)
  const elevatedRef = useRef(false)
  useEffect(() => {
    const handleElevatedScroll = () => {
      const next = window.scrollY > 4
      if (next === elevatedRef.current) return
      elevatedRef.current = next
      setElevated(next)
    }
    window.addEventListener('scroll', handleElevatedScroll, { passive: true })
    handleElevatedScroll()
    return () => window.removeEventListener('scroll', handleElevatedScroll)
  }, [])

  // The tinted "over the hero" navbar belongs on the vertical homepages while
  // the hero is at the top. On mobile Stays, sticky search is suppressed, so
  // drop the tint as soon as the page scrolls to keep the navbar solid.
  const isOverHero =
    (location.pathname === '/' || isRestaurantsHome || isPlacesHome || isStaysHome) &&
    !searchBarSticky &&
    !(isStaysHome && isMobileViewport && elevated)

  // Updates the sticky-search state synchronously on scroll — deliberately not
  // rAF-throttled, because iOS Safari pauses rAF during momentum scrolling
  // (the bar would only stick after the user stops). Layout thrash is avoided
  // instead by writing to the DOM only when the boolean actually flips.
  const lastStickyRef = useRef(false)
  useEffect(() => {
    let heroSearch: HTMLElement | null = null
    let navbarHeight = 64

    const handleNavScroll = () => {
      // Stays search scrolls away with the page on mobile/tablet instead of
      // taking over the navbar like the Tours homepage search does.
      if (isStaysPath && isMobileViewport) {
        lastStickyRef.current = false
        document.body.classList.remove('hero--search-sticky')
        setSearchBarSticky(false)
        return
      }
      if (!heroSearch || !heroSearch.isConnected) {
        heroSearch = document.getElementById('hero-search-bar')
        const navbarEl = document.querySelector('.navbar')
        navbarHeight = navbarEl ? (navbarEl as HTMLElement).clientHeight : 64
      }
      if (!heroSearch) {
        // Left the homepage while sticky — clear the body class so other pages
        // don't render the compact search.
        if (lastStickyRef.current) {
          lastStickyRef.current = false
          document.body.classList.remove('hero--search-sticky')
          setSearchBarSticky(false)
        }
        return
      }

      if (window.scrollY < 10) {
        if (lastStickyRef.current) {
          lastStickyRef.current = false
          document.body.classList.remove('hero--search-sticky')
          setSearchBarSticky(false)
        }
        return
      }
      const rect = heroSearch.getBoundingClientRect()
      if (rect.height === 0) return
      const sticky = rect.top <= navbarHeight + 4
      if (sticky === lastStickyRef.current) return
      lastStickyRef.current = sticky
      document.body.classList.toggle('hero--search-sticky', sticky)
      setSearchBarSticky(sticky)
    }

    window.addEventListener('scroll', handleNavScroll, { passive: true })
    window.addEventListener('resize', handleNavScroll)
    handleNavScroll()

    return () => {
      window.removeEventListener('scroll', handleNavScroll)
      window.removeEventListener('resize', handleNavScroll)
      document.body.classList.remove('hero--search-sticky')
      lastStickyRef.current = false
    }
  }, [isStaysPath, isMobileViewport])

  const navigateToSuggestion = useCallback((suggestion: SearchSuggestion) => {
    if (suggestion.kind === 'tour' && suggestion.slug) {
      addSearch({ id: suggestion.tourId, slug: suggestion.slug, title: suggestion.name, type: 'tour', image: suggestion.image, city: suggestion.city })
    }
    setShowNavDropdown(false)
    setNavSearchValue('')
    setNavHighlightedIndex(-1)
    setNavIsFocused(false)
    navInputRef.current?.blur()
    if (isPlacesPath) {
      const href = placeSuggestionHref(suggestion)
      addSearch({
        slug: suggestion.slug || suggestion.name,
        title: suggestion.name,
        type: 'destination',
        region: suggestion.region,
        href,
      })
      if (suggestion.region) setLocation(suggestion.region)
      navigate(href)
      return
    }
    if (suggestion.kind === 'place') {
      addSearch({ slug: suggestion.name, title: suggestion.name, type: 'destination', region: suggestion.region })
      if (suggestion.region) setLocation(suggestion.region)
      // Land on the place-scoped All Tours page wherever we are. This used to
      // send anyone who was not already on '/' back to the homepage instead of
      // searching, so picking a destination from the navbar did nothing.
      navigate(`/tours?place=${encodeURIComponent(suggestion.name)}`)
    } else if (suggestion.kind === 'attraction') {
      addSearch({ slug: suggestion.name, title: suggestion.name, type: 'destination', region: suggestion.region })
      if (suggestion.region) setLocation(suggestion.region)
      navigate(`/tours?attraction=${encodeURIComponent(suggestion.name)}&place=${encodeURIComponent(suggestion.region || '')}`)
    } else if (suggestion.kind === 'region') {
      addSearch({ slug: suggestion.name, title: suggestion.name, type: 'destination', region: suggestion.region })
      const rawRegion = suggestion.region || suggestion.name.replace(/\s*Region$/i, '')
      setLocation(rawRegion)
      navigate(`/tours?place=${encodeURIComponent(suggestion.name)}`)
    } else if (suggestion.kind === 'tour' && suggestion.slug) {
      addSearch({ id: suggestion.tourId, slug: suggestion.slug, title: suggestion.name, type: 'tour', image: suggestion.image, city: suggestion.city, region: suggestion.region })
      if (suggestion.region) setLocation(suggestion.region)
      navigate(tourPath(suggestion.tourId, suggestion.slug))
    }
  }, [navigate, addSearch, setLocation, setNavSearchValue, isPlacesPath])

  const navigateToRecent = useCallback((item: RecentSearch) => {
    setShowNavDropdown(false)
    setNavSearchValue('')
    setNavHighlightedIndex(-1)
    setNavIsFocused(false)
    navInputRef.current?.blur()
    // Personalize the homepage exactly like the live suggestion does. Entries
    // carry the region; ones saved before that only have the tour's city.
    const region = item.region || item.city
    if (region) setLocation(region)
    if (item.type === 'destination') {
      if (isPlacesPath) {
        navigate(item.href || `/places?q=${encodeURIComponent(item.title)}`)
      } else {
        // Land on the place-scoped All Tours page — NOT the homepage — so clicking
        // a recent search behaves exactly like searching it (the hero does the
        // same). Navigating to '/' threw the user out of the listing they were on.
        navigate(`/tours?place=${encodeURIComponent(item.title)}`)
      }
    } else if (item.type === 'tour' && item.slug) {
      navigate(tourPath(item.id, item.slug))
    }
  }, [navigate, setLocation, setNavSearchValue, isPlacesPath])

  const navigateToRestaurantRow = useCallback((row: NavRestaurantRow) => {
    setShowNavDropdown(false)
    setNavHighlightedIndex(-1)
    setNavSearchValue('')
    setNavIsFocused(false)
    navInputRef.current?.blur()

    if (row.kind === 'restaurant') {
      navigate(`/restaurants/${row.venue.slug}`)
      return
    }

    const { place } = row
    // A city becomes the City facet; any other place is a radius scope — the
    // same rule the results sidebar and the hero search use. Record the place
    // under the name the history rails query the catalogue with.
    setLocation(place.name)
    navigate(restaurantPlaceHref(place))
  }, [navigate, setLocation, setNavSearchValue])

  const navigateToStayPlace = useCallback((place: StayPlace) => {
    setShowNavDropdown(false)
    setNavHighlightedIndex(-1)
    setNavSearchValue('')
    setNavIsFocused(false)
    navInputRef.current?.blur()
    const context = currentStaySearchContext(location.search)
    navigate(buildStaySearchHref({
      place: place.name,
      checkIn: context.checkIn,
      checkOut: context.checkOut,
      guests: context.guests,
    }))
  }, [location.search, navigate, setNavSearchValue])

  const navigateToStay = useCallback((stay: Stay) => {
    setShowNavDropdown(false)
    setNavHighlightedIndex(-1)
    setNavSearchValue('')
    setNavIsFocused(false)
    navInputRef.current?.blur()
    const context = currentStaySearchContext(location.search)
    navigate(buildStaySearchHref({
      q: stay.name,
      checkIn: context.checkIn,
      checkOut: context.checkOut,
      guests: context.guests,
    }))
  }, [location.search, navigate, setNavSearchValue])

  const navigateToStayOption = useCallback((option: NavStayOption) => {
    if (option.kind === 'stay') navigateToStay(option.stay)
    else navigateToStayPlace(option.place)
  }, [navigateToStay, navigateToStayPlace])

  const navigateToSearchPage = useCallback(() => {
    setShowNavDropdown(false)
    setNavHighlightedIndex(-1)
    const q = navSearchValue.trim()
    if (!q) return
    // Clear + blur before navigating: the dropdown-open effect re-opens whenever
    // a non-empty value still has suggestions, so without this the dropdown
    // stays rendered after the route change.
    setNavSearchValue('')
    setNavIsFocused(false)
    navInputRef.current?.blur()
    if (isRestaurantsPath) {
      // Only a query that resolves to a place records history; a cuisine or
      // venue keyword stays a plain text search.
      const resolution = resolveRestaurantSearch(q, restaurantSearch.places)
      if (resolution.kind === 'place') setLocation(resolution.place.name)
      navigate(restaurantSearchHref(q, restaurantSearch.places))
      return
    }
    if (isStaysPath) {
      const matchingPlace = navStayPlaces.find(
        (suggestion) =>
          suggestion.name.toLowerCase().startsWith(q.toLowerCase()) ||
          q.toLowerCase().startsWith(suggestion.name.toLowerCase()),
      )
      const context = currentStaySearchContext(location.search)
      if (matchingPlace) {
        navigate(buildStaySearchHref({
          place: matchingPlace.name,
          checkIn: context.checkIn,
          checkOut: context.checkOut,
          guests: context.guests,
        }))
      } else {
        navigate(buildStaySearchHref({
          q,
          checkIn: context.checkIn,
          checkOut: context.checkOut,
          guests: context.guests,
        }))
      }
      return
    }
    if (isPlacesPath) {
      const resolution = resolvePlaceSearch(q, navSuggestions)
      if (resolution.kind === 'place') {
        navigate(`/places/${resolution.slug}`)
      } else if (resolution.kind === 'region') {
        const region = resolution.region || resolution.name.replace(/\s*Region$/i, '')
        navigate(`/places?region=${encodeURIComponent(region)}`)
      } else {
        navigate(`/places?q=${encodeURIComponent(q)}`)
      }
      return
    }
    if (navSuggestions.length > 0) {
      const top = navSuggestions[0]
      // Find a place/region that actually matches the query (not a random substring match)
      const matchingPlace = navSuggestions.find(s =>
        (s.kind === 'place' || s.kind === 'region') &&
        (s.name.toLowerCase().startsWith(q.toLowerCase()) ||
         q.toLowerCase().startsWith(s.name.toLowerCase()))
      )
      if (matchingPlace) {
        if (matchingPlace.region) setLocation(matchingPlace.region)
        navigate(`/tours?place=${encodeURIComponent(matchingPlace.name)}`)
      } else if (top.kind === 'place' || top.kind === 'region') {
        if (top.region) setLocation(top.region)
        navigate(`/tours?place=${encodeURIComponent(top.name)}`)
      } else {
        // Tour / attraction / no match — land on the All Tours page for the
        // query (a tour keyword becomes a text search there). Selecting a tour
        // from the dropdown still opens the tour page; this is the submit path.
        const regionName = top.region || ''
        if (regionName) setLocation(regionName)
        navigate(`/tours?place=${encodeURIComponent(q)}`)
      }
    } else {
      navigate(`/tours?place=${encodeURIComponent(q)}`)
    }
  }, [
    navSearchValue,
    navigate,
    setLocation,
    navSuggestions,
    navStayPlaces,
    location.search,
    isRestaurantsPath,
    isPlacesPath,
    isStaysPath,
    restaurantSearch.places,
    setNavSearchValue,
  ])

  // Navbar "List an Experience" CTA (desktop).
  //
  // Approved suppliers go straight into the supplier platform via SSO, in a new
  // tab; everyone else (signed out, no application yet, or under review) lands
  // on the "Join as a Supplier" page, which renders either the application form
  // or the current application status.
  const handleListExperience = useCallback(async () => {
    if (isApproved) {
      // Resolved from the profile we already hold, so this settles in a
      // microtask and the click's user activation is still live by the time
      // openPortalInNewTab runs — which is what stops a popup blocker from
      // swallowing the click before the fallback can notice.
      const portalUrl = await getSupplierPortalUrl(supplierProfile)
      if (portalUrl) {
        openPortalInNewTab(portalUrl)
        return
      }
    }
    // Send the CTA to the public marketing page (navbar visible, no form).
    // Applying is a deliberate second step from there: its CTAs go to
    // /supplier/register, the focused application page (navbar stays visible).
    navigate('/supplier/list-experience')
  }, [isApproved, supplierProfile, navigate])

  // Warm the supplier application chunk so the CTA opens instantly — fired on
  // hover/focus of the "List an Experience" links and once after first idle.
  const prefetchSupplierRoutes = useCallback(() => {
    void import('../pages/supplier/SupplierRegisterPage').catch(() => {})
  }, [])

  // Warm the dashboard chunks (Wishlist / Bookings / Reviews / Settings) so
  // opening them from the navbar is instant instead of a lazy fetch — fired on
  // hover/focus of the wishlist and bookings entry points.
  const prefetchDashboard = useCallback(() => {
    void DashboardApp.preload().catch(() => {})
    void BookingHistoryPage.preload().catch(() => {})
    void WishlistPage.preload().catch(() => {})
  }, [])

  useEffect(() => {
    if (!shouldIdlePrefetch()) return
    const canIdle = 'requestIdleCallback' in window
    const id = canIdle
      ? window.requestIdleCallback(prefetchSupplierRoutes, { timeout: 3000 })
      : window.setTimeout(prefetchSupplierRoutes, 3000)
    return () => {
      if (canIdle) window.cancelIdleCallback(id)
      else window.clearTimeout(id)
    }
  }, [prefetchSupplierRoutes])

  // Mobile "List an Experience": same destination as desktop. The drawer
  // closes first so its AnimatePresence exit transition plays out smoothly.
  const handleMobileListExperience = useCallback(() => {
    setMobileMenuOpen(false)
    void handleListExperience()
  }, [handleListExperience, setMobileMenuOpen])

  // Prefetch the dashboard chunks so navigating to Bookings / Wishlist /
  // Dashboard / Updates from the drawer (or avatar menu) is instant, not a
  // lazy fetch.
  useEffect(() => {
    if (!user) return
    prefetchDashboard()
  }, [user, prefetchDashboard])

  useEffect(() => {
    if (mobileMenuOpen && user) {
      prefetchDashboard()
    }
  }, [mobileMenuOpen, user, prefetchDashboard])

  // Prefetch the dashboard + wishlist chunks during browser idle so the first
  // tap on the wishlist/bookings icons is instant even on touch devices
  // (which never fire the hover/focus prefetches above).
  useEffect(() => {
    if (!shouldIdlePrefetch()) return
    const prefetchDashboardIdle = () => {
      prefetchDashboard()
    }
    const canIdle = 'requestIdleCallback' in window
    const id = canIdle
      ? window.requestIdleCallback(prefetchDashboardIdle, { timeout: 4000 })
      : window.setTimeout(prefetchDashboardIdle, 4000)
    return () => {
      if (canIdle) window.cancelIdleCallback(id)
      else window.clearTimeout(id)
    }
  }, [prefetchDashboard])

  // "Back to menu" from the dashboard reopens the mobile drawer on arrival.
  useEffect(() => {
    const state = location.state as { openMobileMenu?: boolean } | null
    if (state?.openMobileMenu) {
      window.history.replaceState({}, '')
      // Defer to a microtask (still before paint) so the state update isn't a
      // sync setState-in-effect.
      Promise.resolve().then(() => setMobileMenuOpen(true))
    }
  }, [location.state])

  const activateNavHighlighted = (index: number) => {
    if (isRestaurantsPath) {
      const row = navRestaurantRows[index]
      if (row) navigateToRestaurantRow(row)
      return
    }
    if (isStaysPath) {
      const option = navStayOptions[index]
      if (option) navigateToStayOption(option)
      return
    }
    const suggestion = navSuggestions[index]
    if (suggestion) navigateToSuggestion(suggestion)
  }

  const handleNavKeyDown = (e: React.KeyboardEvent) => {
    if (!showNavDropdown) {
      if (e.key === 'ArrowDown' && navActiveCount > 0) {
        e.preventDefault()
        setShowNavDropdown(true)
        setNavHighlightedIndex(0)
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setNavHighlightedIndex(prev =>
          prev < navActiveCount - 1 ? prev + 1 : 0
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setNavHighlightedIndex(prev =>
          prev > 0 ? prev - 1 : navActiveCount - 1
        )
        break
      case 'Enter':
        e.preventDefault()
        if (navHighlightedIndex >= 0 && navHighlightedIndex < navActiveCount) {
          activateNavHighlighted(navHighlightedIndex)
        } else {
          navigateToSearchPage()
        }
        break
      case 'Tab':
        if (navHighlightedIndex >= 0 && navHighlightedIndex < navActiveCount) {
          e.preventDefault()
          activateNavHighlighted(navHighlightedIndex)
        } else {
          setShowNavDropdown(false)
        }
        break
      case 'Escape':
        e.preventDefault()
        setShowNavDropdown(false)
        setNavHighlightedIndex(-1)
        navInputRef.current?.blur()
        break
    }
  }

  useEffect(() => {
    if (navActiveCount > 0 && navSearchValue.trim().length >= 2) {
      window.setTimeout(() => setShowNavDropdown(true), 0)
      window.setTimeout(() => setNavHighlightedIndex(-1), 0)
    } else if (!navActiveSearching && navSearchValue.trim().length >= 2) {
      window.setTimeout(() => setShowNavDropdown(true), 0)
      window.setTimeout(() => setNavHighlightedIndex(-1), 0)
    } else {
      window.setTimeout(() => setShowNavDropdown(false), 0)
      window.setTimeout(() => setNavHighlightedIndex(-1), 0)
    }
  }, [navActiveCount, navSearchValue, navActiveSearching])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
      if (navSearchRef.current && !navSearchRef.current.contains(e.target as Node)) {
        setShowNavDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const dropdownLinks: { label: string; key: string; icon: string }[] = [
    { label: t('nav.about'), key: 'About' as const, icon: 'info' as const },
    { label: t('nav.contact'), key: 'Contact' as const, icon: 'mail' as const },
    ...(user
      ? [{ label: t('nav.accountSettings', 'Account Settings'), key: 'AccountSettings' as const, icon: 'settings' as const }]
      : []),
  ]

  const navDropdownOpen = isRestaurantsPath
    ? navIsFocused && navSearchValue.trim().length >= 2
    : isStaysPath
      ? navIsFocused && navSearchValue.trim().length >= 2
      : (navIsFocused && !navSearchValue.trim() && recentSearches.length > 0) ||
        (showNavDropdown && navSuggestions.length > 0) ||
        (navIsSearching && navIsFocused)

  const navShowSkeleton = isRestaurantsPath
    ? navIsFocused && restaurantSearch.isSearching && navRestaurantRows.length === 0
    : isStaysPath
      ? false
      : navIsSearching && navIsFocused && navSuggestions.length === 0

  return (
    <>
    <nav className={`navbar${isOverHero ? ' navbar--over-hero' : ''}${searchBarSticky ? ' scrolled' : ''}${elevated ? ' navbar--elevated' : ''}${isTourDetailPage ? ' navbar--tour-detail' : ''}${usesDetailColumn ? ' navbar--detail-column' : ''}`}>
      <div className="nav-left">
        <div className="nav-logo">
          <a
            href={logoHome}
            onMouseEnter={prefetchLogoHome}
            onFocus={prefetchLogoHome}
            onPointerDown={prefetchLogoHome}
            onClick={(e) => {
              // The href is the real destination, so the browser handles
              // new-tab and modified clicks on its own.
              if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
              e.preventDefault()
              const alreadyHome = location.pathname === logoHome && !location.search
              if (!alreadyHome) {
                // Same chrome as a tab switch: every vertical home opens on its
                // hero, and this lands there from a results or detail page.
                prepareVerticalSwitch()
                setShowNavDropdown(false)
                setNavHighlightedIndex(-1)
                navigate(logoHome, { viewTransition: true })
              }
              // The logo always lands at the top of that home — including when
              // it is already the current page.
              scrollToPosition(0)
            }}
          >
            <img src={logoSrc} alt="Travio Ghana" className="nav-logo-img" />
          </a>
        </div>
      </div>

      <div className="nav-center">
        <div className={`navbar-compact-search${navIsSearching ? ' searching' : ''}`} ref={navSearchRef}>
          <form className={`navbar-search-form${navIsFocused ? ' focused' : ''}`} onSubmit={(e) => {
            e.preventDefault()
            // Always run the search — never open the highlighted suggestion.
            // See SearchBar.handleSubmit: a hover used to set the same index the
            // arrow keys use, so the button opened whatever the mouse crossed.
            navigateToSearchPage()
          }}>
            <div className="navbar-search-inner">
              {navIsSearching ? (
                <span className="search-loading-spinner" aria-hidden="true" />
              ) : (
                <svg className="navbar-search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              )}
              <div className="navbar-search-input-inner">
                <input
                  ref={navInputRef}
                  type="text"
                  className="navbar-search-input"
                  placeholder={
                    isRestaurantsPath
                      ? 'Search restaurants, cities or cuisines'
                      : isPlacesPath
                        ? 'Search places, towns or attractions'
                        : isStaysPath
                          ? 'Search stays, cities or regions'
                          : t('hero.destinationPlaceholder')
                  }
                  autoComplete="off"
                  value={navSearchValue}
                  onChange={(e) => setNavSearchValue(e.target.value)}
                  onKeyDown={handleNavKeyDown}
                  onFocus={() => {
                    setNavIsFocused(true)
                    if (navSuggestions.length > 0 && navSearchValue.trim().length >= 2) {
                      setShowNavDropdown(true)
                    }
                  }}
                  onBlur={() => {
                    setTimeout(() => setNavIsFocused(false), 200)
                  }}
                />
              </div>
            </div>
            <div className="navbar-search-btn-wrap">
              <button type="submit" className="navbar-search-btn">{t('hero.search')}</button>
            </div>
          </form>

          <AnimatePresence initial={false}>
            {navDropdownOpen && (
              <motion.div
                className="navbar-search-dropdown"
                variants={navDropdownVariants}
                initial="hidden"
                animate="show"
                exit="exit"
              >
                {navShowSkeleton ? (
                  <div className="search-skeleton" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <div className="search-skeleton-row" key={i}>
                        <div className="search-skeleton-icon" />
                        <div className="search-skeleton-lines">
                          <div className="search-skeleton-line search-skeleton-line-title" />
                          <div className="search-skeleton-line search-skeleton-line-sub" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : isRestaurantsPath ? (
                  <>
                    {navRestaurantRows.length > 0 && (
                      <>
                        <div className="search-smart-header">
                          <strong>Restaurants</strong>
                          <span>Matching &ldquo;{navSearchValue.trim()}&rdquo;</span>
                        </div>
                        {navRestaurantRows.map((row, idx) => (
                          <div
                            key={row.id}
                            className={`search-suggestion suggestion--${row.kind === 'restaurant' ? 'tour' : 'region'}${idx === navHighlightedIndex ? ' highlighted' : ''}`}
                            onMouseDown={(e) => {
                              e.preventDefault()
                              navigateToRestaurantRow(row)
                            }}
                          >
                            <div className="search-suggestion-icon-wrap">
                              <span className="search-suggestion-icon">
                                {row.kind === 'restaurant' ? <UtensilsCrossed size={18} /> : <MapPin size={18} />}
                              </span>
                            </div>
                            <div className="search-suggestion-text">
                              <span className="search-suggestion-title">{row.name}</span>
                              {row.subtitle && (
                                <span className="search-suggestion-sub">{row.subtitle}</span>
                              )}
                            </div>
                            <span className="search-suggestion-badge">
                              {row.kind === 'restaurant' ? 'Restaurant' : 'Place'}
                            </span>
                          </div>
                        ))}
                        <div className="search-smart-footer">
                          <span>{restaurantSearch.restaurants.length} restaurants · {restaurantSearch.places.length} places</span>
                          <span>Ghana restaurant directory</span>
                        </div>
                      </>
                    )}
                    {navRestaurantRows.length === 0 && !restaurantSearch.isSearching && navSearchValue.trim().length >= 2 && (
                      <div className="search-suggestion-empty">
                        <b>No matching restaurant found</b>
                        Try the restaurant name, a city or a cuisine.
                      </div>
                    )}
                  </>
                ) : isStaysPath ? (
                  <>
                    {navStayOptions.length > 0 && (
                      <>
                        <div className="search-smart-header">
                          <strong>Stays</strong>
                          <span>Matching &ldquo;{navSearchValue.trim()}&rdquo;</span>
                        </div>
                        {navStayOptions.map((option, idx) => (
                          <div
                            key={option.id}
                            className={`search-suggestion suggestion--${option.kind === 'stay' ? 'tour' : 'region'}${idx === navHighlightedIndex ? ' highlighted' : ''}`}
                            onMouseDown={(event) => {
                              event.preventDefault()
                              navigateToStayOption(option)
                            }}
                          >
                            <div className="search-suggestion-icon-wrap">
                              <span className="search-suggestion-icon">
                                {option.kind === 'stay' ? <BedDouble size={18} /> : <MapPin size={18} />}
                              </span>
                            </div>
                            <div className="search-suggestion-text">
                              <span className="search-suggestion-title">{option.name}</span>
                              {option.subtitle && (
                                <span className="search-suggestion-sub">{option.subtitle}</span>
                              )}
                            </div>
                            <span className="search-suggestion-badge">
                              {option.kind === 'stay' ? 'Stay' : 'Place'}
                            </span>
                          </div>
                        ))}
                        <div className="search-smart-footer">
                          <span>{navStayOptions.length} matches</span>
                          <span>Ghana stays directory</span>
                        </div>
                      </>
                    )}
                    {navStayOptions.length === 0 && !navIsSearching && navSearchValue.trim().length >= 2 && (
                      <div className="search-suggestion-empty">
                        <b>No matching place or stay found</b>
                        Try a city, region or property name, or press Search to search by keyword.
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {navIsFocused && !navSearchValue.trim() && recentSearches.length > 0 && (
                <>
                  <div className="search-recent-panel">
                    <div className="search-recent-heading">{t('search.recentSearches')}</div>
                    {recentSearches.map((item) => (
                      <div
                        key={item.slug}
                        className="search-recent-item"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          navigateToRecent(item)
                        }}
                      >
                        <div className="search-recent-clock">◷</div>
                        <div className="search-recent-text">
                          <span className="search-recent-title">{item.title}</span>
                          <span className="search-recent-sub">{item.type === 'destination' ? t('search.destination') : t('search.tour')}</span>
                        </div>
                        <button
                          type="button"
                          className="search-recent-remove"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            removeSearch(item.slug)
                          }}
                          aria-label={t('search.removeRecent')}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <div className="search-recent-clear" onMouseDown={(e) => { e.preventDefault(); clearAll() }}>
                      {t('search.clearRecent')}
                    </div>
                  </div>
                  {showNavDropdown && navSuggestions.length > 0 && <div className="search-recent-divider" />}
                </>
              )}
              {showNavDropdown && navSuggestions.length > 0 && (
                <>
                  <div className="search-smart-header">
                    <strong>Best matches</strong>
                    <span>Matching &ldquo;{navSearchValue.trim()}&rdquo;</span>
                  </div>
                  {navSuggestions.map((suggestion, idx) => {
                    const isHighlighted = idx === navHighlightedIndex

                    return (
                      <motion.div
                        key={suggestion.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut', delay: Math.min(idx * 0.03, 0.45) }}
                      >
                        <div
                          className={`search-suggestion suggestion--${suggestion.kind}${isHighlighted ? ' highlighted' : ''}`}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            navigateToSuggestion(suggestion)
                          }}
                        >
                          {(suggestion.kind === 'tour' || isPlacesPath) && suggestion.image ? (
                            <div className="search-suggestion-thumb">
                              {/* The search payload carries the full-size photo. Without
                                  a CDN transform a 40px thumb downloads the whole
                                  original (up to ~370KB); this requests an 84×84 crop. */}
                              <OptimizedImage
                                src={suggestion.image}
                                alt=""
                                width={42}
                                height={42}
                                fit="fill"
                                gravity="auto"
                                sizes="42px"
                                loading="eager"
                              />
                            </div>
                          ) : (
                            <div className="search-suggestion-icon-wrap">
                              <span className="search-suggestion-icon">
                                <SearchSuggestionIcon kind={suggestion.kind} />
                              </span>
                            </div>
                          )}
                          <div className="search-suggestion-text">
                            <span className="search-suggestion-title">{suggestion.name}</span>
                            <span className="search-suggestion-sub">{suggestion.subtitle}</span>
                            {suggestion.meta && (
                              <span className="search-suggestion-meta">{suggestion.meta}</span>
                            )}
                          </div>
                          <span className="search-suggestion-badge">{suggestion.badge}</span>
                        </div>
                      </motion.div>
                    )
                  })}
                </>
              )}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="nav-right">
        <a href="#" className="nav-list-experience" onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleListExperience() }} onPointerEnter={prefetchSupplierRoutes} onFocus={prefetchSupplierRoutes}>
          <span className="nav-list-experience-icon">
            {/* Approved suppliers open their own portal, not the marketing page —
                the icon switches with the label instead of reusing the
                "List an Experience" megaphone. */}
            {isApproved
              ? <LayoutDashboard size={15} strokeWidth={2.1} />
              : <Megaphone size={15} strokeWidth={2.1} />}
          </span>
          <span className="nav-list-experience-label">{isApproved ? t('nav.supplierDashboard') : t('nav.listAnExperience', 'List an Experience')}</span>
        </a>

        <div className="nav-icon-item nav-globe-trigger" onClick={() => { setPickerTab('language'); setLangCurrencyOpen(true) }}>
          <Globe size={20} />
          <span className="nav-icon-label">
            {(resolveLanguage(i18n.language)?.code ?? 'en').split('-')[0].toUpperCase()} | {currency.code}
          </span>
        </div>

        <div className="nav-icons">
          {user && (
            <a href="#" className="nav-icon-item" onClick={(e) => { e.preventDefault(); e.stopPropagation(); markBookingsSeen(); navigate(bookingsHref) }} aria-label={t('nav.bookings')} onPointerEnter={prefetchDashboard} onFocus={prefetchDashboard}>
              <span className="nav-icon-glyph">
                <BookingsIcon size={22} />
                {showBookingsBadge && <span className="nav-icon-badge">{bookingsCount}</span>}
              </span>
              <span className="nav-icon-label">{t('nav.bookings')}</span>
            </a>
          )}
          <a href="#" className="nav-icon-item" onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(wishlistHref) }} aria-label={t('nav.wishlist')} onPointerEnter={prefetchDashboard} onPointerDown={prefetchDashboard} onFocus={prefetchDashboard}>
            <span className="nav-icon-glyph">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              {wishlistBadgeCount > 0 && <span className="nav-icon-badge">{wishlistBadgeCount}</span>}
            </span>
            <span className="nav-icon-label">{t('nav.wishlist')}</span>
          </a>
          <div className="nav-icon-item" onClick={() => setDropdownOpen(!dropdownOpen)}>
            <div className="nav-avatar-wrapper" ref={dropdownRef}>
              <button className="nav-avatar-btn" onClick={(e) => { e.stopPropagation(); setDropdownOpen(!dropdownOpen) }} aria-label={t('nav.profile')}>
                <img src={user?.photoURL || userSrc} alt={t('nav.profile')} className="nav-avatar-img" onError={(e) => { (e.target as HTMLImageElement).src = userSrc }} />
              </button>
              {dropdownOpen && (
                <div className="nav-dropdown">
                  {user ? (
                    <div className="nav-dropdown-user">
                      <img
                        src={user.photoURL || userSrc}
                        alt=""
                        className="nav-dropdown-avatar"
                        onError={(e) => { (e.target as HTMLImageElement).src = userSrc }}
                      />
                      <span className="nav-dropdown-email">{user.email}</span>
                    </div>
                  ) : (
                    <div className="nav-dropdown-header" onClick={() => { setDropdownOpen(false); onOpenAuth?.('signup') }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M20 21a8 8 0 1 0-16 0" />
                      </svg>
                      {t('nav.signInSignUp')}
                    </div>
                  )}

                  {dropdownLinks.map((link) => (
                    <a
                      key={link.label}
                      href="#"
                      className="nav-dropdown-item"
                      onPointerEnter={link.key === 'Contact' ? prefetchSupportPages : undefined}
                      onFocus={link.key === 'Contact' ? prefetchSupportPages : undefined}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setDropdownOpen(false)
                        if (link.key === 'About') {
                          navigate('/about-us')
                        }
                        if (link.key === 'Contact') {
                          navigate('/contact-us')
                        }
                        if (link.key === 'AccountSettings') {
                          navigate(isStaysPath ? '/dashboard/settings?tab=stays' : '/dashboard/settings')
                        }
                      }}
                    >
                      {link.icon === 'info' && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      )}
                      {link.icon === 'mail' && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                          <polyline points="22,6 12,13 2,6" />
                        </svg>
                      )}
                      {link.icon === 'settings' && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="3" />
                          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                        </svg>
                      )}
                      {link.label}
                    </a>
                  ))}

                  {hasActiveSearch && (
                    <div className="nav-dropdown-item" onClick={() => {
                      resetLocation()
                      clearContinuePlanning()
                      setDropdownOpen(false)
                      navigate('/')
                    }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                      {t('nav.resetToDefault', { defaultValue: 'Reset to default' })}
                    </div>
                  )}

                  {user && (
                    signingOut ? (
                      <div className="nav-dropdown-signingout">
                        <div className="nav-spinner-sm" />
                        {t('nav.signingOut')}
                      </div>
                    ) : (
                      <div className="nav-dropdown-signout" onClick={async (e) => {
                        e.stopPropagation()
                        setSigningOut(true)
                        await signOutUser()
                        setSigningOut(false)
                        setDropdownOpen(false)
                        toast.success(t('auth.signedOut'))
                      }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <polyline points="16 17 21 12 16 7" />
                          <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        {t('nav.signOut')}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
            <span className="nav-icon-label">{user?.name || t('nav.profile')}</span>
          </div>
        </div>
        {user && (
          <a href="#" className="nav-bookings-mobile" onClick={(e) => { e.preventDefault(); e.stopPropagation(); markBookingsSeen(); navigate(bookingsHref) }} aria-label={t('nav.bookings')} onPointerEnter={prefetchDashboard} onFocus={prefetchDashboard}>
            <span className="nav-icon-glyph">
              <BookingsIcon size={22} />
              {showBookingsBadge && <span className="nav-icon-badge">{bookingsCount}</span>}
            </span>
            <span className="nav-icon-label">{t('nav.bookings')}</span>
          </a>
        )}
        <a href="#" className="nav-wishlist-mobile" onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(wishlistHref) }} aria-label={t('nav.wishlist')} onPointerEnter={prefetchDashboard} onPointerDown={prefetchDashboard} onFocus={prefetchDashboard}>
          <span className="nav-icon-glyph">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            {wishlistBadgeCount > 0 && <span className="nav-icon-badge">{wishlistBadgeCount}</span>}
          </span>
          <span className="nav-icon-label">{t('nav.wishlist')}</span>
        </a>
        <button className="nav-hamburger" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu" aria-expanded={mobileMenuOpen} aria-controls="nav-mobile-menu">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {mobileMenuOpen ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
      </div>
    </nav>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            className="nav-mobile-overlay"
            onClick={() => setMobileMenuOpen(false)}
            variants={navMobileOverlayVariants}
            initial="hidden"
            animate="show"
            exit="exit"
          >
            <motion.div
              className="nav-mobile-menu"
              id="nav-mobile-menu"
              data-lenis-prevent
              onClick={(e) => e.stopPropagation()}
              variants={navMobileDrawerVariants}
              initial="hidden"
              animate="show"
              exit="exit"
            >
            <button className="nav-mobile-close" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <h3 className="nav-mobile-heading">{t('nav.profile')}</h3>

            {user ? (
              <div className="nav-mobile-user">
                <img src={user.photoURL || userSrc} alt="" className="nav-mobile-user-avatar" onError={(e) => { (e.target as HTMLImageElement).src = userSrc }} />
                <div className="nav-mobile-user-info">
                  <span className="nav-mobile-user-name">{user.name}</span>
                  <span className="nav-mobile-user-email">{user.email}</span>
                </div>
                <button
                  className="nav-mobile-user-settings"
                  onClick={() => { setMobileMenuOpen(false); navigate(isStaysPath ? '/dashboard/settings?tab=stays' : '/dashboard/settings') }}
                  aria-label="Account Settings"
                >
                  <Settings size={18} />
                </button>
              </div>
            ) : (
              <div className="nav-mobile-login" onClick={() => { setMobileMenuOpen(false); onOpenAuth?.('signup') }}>
                <LogIn size={18} />
                {t('nav.loginOrSignUp', 'Login or sign up')}
              </div>
            )}

            <div className="nav-mobile-divider" />

            <div className="nav-mobile-link" onClick={() => {
              if (!user) { setMobileMenuOpen(false); onOpenAuth?.('signin'); return }
              setSubDrawerTab('updates')
            }}>
              <Bell size={18} />
              {t('nav.updates', 'Updates')}
            </div>
            {/* Both rows open the same centred picker as the desktop globe.
                They used to open MobileSubDrawer, a second full-screen
                implementation of the same two lists. */}
            <div
              className="nav-mobile-link"
              onClick={() => {
                setMobileMenuOpen(false)
                setPickerTab('language')
                setLangCurrencyOpen(true)
              }}
            >
              <Globe size={18} />
              {t('nav.language')}
            </div>
            <div
              className="nav-mobile-link"
              onClick={() => {
                setMobileMenuOpen(false)
                setPickerTab('currency')
                setLangCurrencyOpen(true)
              }}
            >
              <DollarSign size={18} />
              {t('nav.currency')}
            </div>

            <a href="#" className="nav-mobile-link" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMobileMenuOpen(false); navigate('/about-us') }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              {t('nav.about')}
            </a>
            <a href="#" className="nav-mobile-link" onPointerEnter={prefetchSupportPages} onFocus={prefetchSupportPages} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMobileMenuOpen(false); navigate('/contact-us') }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              {t('nav.contact')}
            </a>

            <a href="#" className="nav-mobile-list-experience" onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMobileListExperience() }} onPointerEnter={prefetchSupplierRoutes} onFocus={prefetchSupplierRoutes}>
              <span className="nav-mobile-list-experience-icon">
                {isApproved
                  ? <LayoutDashboard size={19} strokeWidth={2} />
                  : <Megaphone size={19} strokeWidth={2} />}
              </span>
              <span className="nav-mobile-list-experience-text">
                <span className="nav-mobile-list-experience-title">{isApproved ? t('nav.supplierDashboard') : t('nav.listAnExperience', 'List an Experience')}</span>
                <span className="nav-mobile-list-experience-sub">{isApproved ? t('nav.supplierDashboardSub') : t('nav.listAnExperienceSub', 'Become a supplier and start earning')}</span>
              </span>
              <ChevronRight size={18} className="nav-mobile-list-experience-chevron" />
            </a>

            {/* Mirrors the desktop avatar-dropdown item. The dropdown lives in
                .nav-icons, which is hidden below 1024px, so without this row a
                phone user with an active region search had no way back to the
                unpersonalised homepage. */}
            {hasActiveSearch && (
              <div
                className="nav-mobile-link"
                onClick={() => {
                  resetLocation()
                  clearContinuePlanning()
                  setMobileMenuOpen(false)
                  navigate('/')
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                {t('nav.resetToDefault', { defaultValue: 'Reset to default' })}
              </div>
            )}

            <div className="nav-mobile-divider" />
            {user && (
              signingOut ? (
                <div className="nav-mobile-signingout">
                  <div className="nav-spinner-sm" />
                  {t('nav.signingOut')}
                </div>
              ) : (
                <div className="nav-mobile-signout" onClick={async () => {
                  setSigningOut(true)
                  await signOutUser()
                  setSigningOut(false)
                  setMobileMenuOpen(false)
                  toast.success(t('auth.signedOut'), {
                    position: 'top-center',
                    duration: 3000,
                  })
                }}>
                  <LogOut size={18} />
                  {t('nav.logout', 'Logout')}
                </div>
              )
            )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {langCurrencyOpen && (
          <LanguageCurrencyModal initialTab={pickerTab} onClose={() => setLangCurrencyOpen(false)} />
        )}
      </AnimatePresence>

      <MobileSubDrawer
        tab={subDrawerTab}
        updatesPath={isStaysPath ? '/dashboard/notifications?tab=stays' : '/dashboard/notifications'}
        onClose={() => setSubDrawerTab(null)}
        onNavigate={(path) => {
          setSubDrawerTab(null)
          setMobileMenuOpen(false)
          navigate(path)
        }}
      />
    </>
  )
}
