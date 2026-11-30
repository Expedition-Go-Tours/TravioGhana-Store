import { useState, useEffect, useLayoutEffect, useMemo, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import Navbar from './components/Navbar'
import PreviewBanner from './components/PreviewBanner'
import Hero from './components/Hero'
import VerticalPageTransition from './components/VerticalPageTransition'
import RouteErrorBoundary from './components/RouteErrorBoundary'
import ContinuePlanningSection from './components/ContinuePlanningSection'
import MoodSection from './components/MoodSection'
import RecommendSection from './components/RecommendSection'
import PopularLocations from './components/PopularLocations'
import ExternalReviewsSection from './components/ExternalReviewsSection'
import NewsletterSection from './components/NewsletterSection'
import LocationSearchSkeleton from './components/LocationSearchSkeleton'
import HomeSectionSkeleton from './components/HomeSectionSkeleton'
import SupportPageSkeleton from './components/support/SupportPageSkeleton'
import HistorySections from './components/HistorySections'
import PreviousSearchSections from './components/PreviousSearchSections'
import ConnectivityToaster from './components/ConnectivityToaster'

import Footer from './components/Footer'
import MountOnView from './components/MountOnView'
import SEO, { buildWebSiteSchema, buildHomepageItemListSchema } from './components/SEO'
import { WishlistProvider } from './context/WishlistContext'
import { ContinuePlanningProvider } from './context/ContinuePlanningContext'
import { SellOutProvider } from './context/SellOutContext'
import { LocationSearchProvider, useLocationSearch } from './context/LocationSearchContext'
import { RestaurantViewHistoryProvider } from './context/RestaurantViewHistoryContext'
import { SearchInputProvider } from './context/SearchInputContext'
import { CookieConsentProvider } from './context/CookieConsentContext'
import CookieBanner from './components/consent/CookieBanner'
import CookiePreferences from './components/consent/CookiePreferences'
import GoogleOneTapPrompt from './components/GoogleOneTapPrompt'
import { subscribeToAuthState, handleGoogleCallback, getAuthReturnTo, clearAuthReturnTo } from './lib/auth'
import { consumeHandoff } from './lib/ssoHandoff'
import { AuthProvider } from './context/AuthContext'
import { startSessionWatchdog, stopSessionWatchdog } from './auth/sessionManager'
import { trackPageView } from './lib/analytics'
import { trackGaPageView } from './lib/googleAnalytics'
import LenisProvider from './lib/LenisProvider'
import { useScrollRestoration } from './lib/useScrollRestoration'
import { useVerticalScrollReset } from './lib/useVerticalScrollReset'
import RestaurantsPage from './pages/RestaurantsPage'
import { useHomepage, useHomepageByCity } from './hooks/useHomepageSections'
import GuestClaimPrompt from '@/components/account/GuestClaimPrompt'
import { enrichToursWithCombinedStats, useExternalReviewStatsData } from './hooks/useExternalReviews'
import { resolveStoryRedirect } from './lib/storyRedirects'

// Route-level code splitting
const AuthForm = lazy(() => import('./pages/AuthForm'))
const DashboardApp = lazy(() => import('./pages/dashboard/DashboardApp'))
const TourDetailPage = lazy(() => import('./pages/tour-detail/TourDetailPage'))
const AllToursPage = lazy(() => import('./pages/AllToursPage'))
const RestaurantDetailPage = lazy(() => import('./pages/restaurants/RestaurantDetailPage'))
const RestaurantReviewFormPage = lazy(() => import('./pages/restaurants/RestaurantReviewFormPage'))
const RestaurantClaimPage = lazy(() => import('./pages/restaurants/RestaurantClaimPage'))
const RestaurantManagePage = lazy(() => import('./pages/restaurants/RestaurantManagePage'))
const RestaurantDashboardPage = lazy(() => import('./pages/restaurants/dashboard/RestaurantDashboardPage'))
const DashboardOverviewPage = lazy(() => import('./pages/restaurants/dashboard/DashboardOverview'))
const DashboardReviewsPage = lazy(() => import('./pages/restaurants/dashboard/DashboardReviews'))
const DashboardPhotosPage = lazy(() => import('./pages/restaurants/dashboard/DashboardPhotos'))
const DashboardHoursPage = lazy(() => import('./pages/restaurants/dashboard/DashboardHours'))
const DashboardBusinessInfoPage = lazy(() => import('./pages/restaurants/dashboard/DashboardBusinessInfo'))
const DashboardMenuPage = lazy(() => import('./pages/restaurants/dashboard/DashboardMenu'))
const DashboardTeamPage = lazy(() => import('./pages/restaurants/dashboard/DashboardTeam'))
const DashboardInsightsPage = lazy(() => import('./pages/restaurants/dashboard/DashboardInsights'))
const DashboardActivityPage = lazy(() => import('./pages/restaurants/dashboard/DashboardActivity'))
const DashboardSettingsPage = lazy(() => import('./pages/restaurants/dashboard/DashboardSettings'))
const RestaurantInvitePage = lazy(() => import('./pages/restaurants/dashboard/RestaurantInvitePage'))
const SearchResultsPage = lazy(() => import('./pages/SearchResultsPage'))
const SharedWishlistPage = lazy(() => import('./pages/SharedWishlistPage'))
const AllReviewsPage = lazy(() => import('./pages/AllReviewsPage'))
const ReviewExperiencePage = lazy(() => import('./pages/ReviewExperiencePage'))
const SupplierPage = lazy(() => import('./pages/SupplierPage'))
const SupplierRegisterPage = lazy(() => import('./pages/supplier/SupplierRegisterPage'))
const ListExperiencePage = lazy(() => import('./pages/supplier/ListExperiencePage'))
const BookingPage = lazy(() => import('./pages/BookingPage'))
const BookingConfirmationPage = lazy(() => import('./pages/BookingConfirmationPage'))
const BookingAccessPage = lazy(() => import('./pages/BookingAccessPage'))
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'))
const PaypalReturnPage = lazy(() => import('./pages/PaypalReturnPage'))
const BookingModifyPaypalReturn = lazy(() => import('./pages/BookingModifyPaypalReturn'))
const CancellationChoicePage = lazy(() => import('./pages/CancellationChoicePage'))
const BookingPickupPage = lazy(() => import('./pages/BookingPickupPage'))

/** /stories/<slug> → the real guide that replaced the old placeholder story. */
function StoryRedirect() {
  const { slug } = useParams()
  return <Navigate to={resolveStoryRedirect(slug)} replace />
}

/** Old flat "Edit trip" URL → the dashboard-hosted page (keeps deep links working). */
function BookingModifyRedirect() {
  const { bookingId = '' } = useParams<{ bookingId: string }>()
  return <Navigate to={`/dashboard/bookings/${encodeURIComponent(bookingId)}/modify`} replace />
}
const HelpCentrePage = lazy(() => import('./pages/HelpCentrePage'))
const ContactUsPage = lazy(() => import('./pages/ContactUsPage'))
const RefundPolicyPage = lazy(() => import('./pages/RefundPolicyPage'))
const FAQPage = lazy(() => import('./pages/FAQPage'))
const PaymentsSecurityPage = lazy(() => import('./pages/PaymentsSecurityPage'))
const AboutUsPage = lazy(() => import('./pages/AboutUsPage'))
const CareersPage = lazy(() => import('./pages/CareersPage'))
const PartnershipsPage = lazy(() => import('./pages/PartnershipsPage'))
const TermsAndConditionsPage = lazy(() => import('./pages/TermsAndConditionsPage'))
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'))
const CookiesPolicyPage = lazy(() => import('./pages/CookiesPolicyPage'))
const SupplierTermsPage = lazy(() => import('./pages/SupplierTermsPage'))
const FoundationPage = lazy(() => import('./pages/FoundationPage'))
const PartnerApplyPage = lazy(() => import('./pages/partner/PartnerApplyPage'))
const ContentCreatorsPage = lazy(() => import('./pages/ContentCreatorsPage'))
const TravelAgentsPage = lazy(() => import('./pages/TravelAgentsPage'))
const HotelsProviderPage = lazy(() => import('./pages/HotelsProviderPage'))
const TransportPage = lazy(() => import('./pages/TransportPage'))
const TransportProviderPage = lazy(() => import('./pages/TransportProviderPage'))
const BlogPage = lazy(() => import('./pages/BlogPage'))
const BlogArticlePage = lazy(() => import('./pages/BlogArticlePage'))
const PressPage = lazy(() => import('./pages/PressPage'))
const PartnerResourcesPage = lazy(() => import('./pages/PartnerResourcesPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

// Below-fold homepage sections (lazy loaded, mounted on scroll)
const TopRatedSection = lazy(() => import('./components/TopRatedSection'))
const SellOutSection = lazy(() => import('./components/SellOutSection'))
const LastMinuteDealsSection = lazy(() => import('./components/LastMinuteDealsSection'))
const NewExperiencesSection = lazy(() => import('./components/NewExperiencesSection'))
const TopAttractionsNearbySection = lazy(() => import('./components/TopAttractionsNearbySection'))
const TopRecommendationsSection = lazy(() => import('./components/TopRecommendationsSection'))


type PageView = 'home' | 'signin' | 'signup'

function HomePage() {
  const { currentLocation, previousLocations, hasActiveSearch } = useLocationSearch()
  const { data: homepage, isLoading } = useHomepage({ enabled: !hasActiveSearch })
  const { data: cityHomepage, isLoading: isCityLoading, isError: isCityError } = useHomepageByCity(currentLocation)

  // Use city-scoped data when a location search is active, fall back to global on error
  const data = hasActiveSearch && !isCityError ? (cityHomepage ?? homepage) : homepage

  // Every homepage endpoint returns `averageRating: null, reviewCount: 0`, so
  // reading those fields off the row published no rating at all — while the card
  // beside it rendered 4.8 from the scraped platforms via useCombinedTourStats.
  // Run the same function here (same cached payload, no extra request) so the
  // JSON-LD agrees with the number printed on screen.
  const { data: reviewStats } = useExternalReviewStatsData()
  const itemListTours = useMemo(
    () =>
      enrichToursWithCombinedStats(
        [
          ...(data?.recommended ?? []),
          ...(data?.topRated ?? []),
          ...(data?.sellOut ?? []),
          ...(data?.new ?? []),
          ...(data?.offers ?? []),
        ],
        reviewStats,
      ),
    [data, reviewStats],
  )
  const loading = hasActiveSearch ? isCityLoading : isLoading

  // Below-fold section chunks are imported by MountOnView when the user
  // approaches them — no idle prefetch needed (it only stole bandwidth from
  // the initial render on mobile).

  // Memoize the title formatter to avoid re-renders in section components
  // (must be above any conditional returns — Rules of Hooks)
  // Prototype behaviour: display region with "Region" suffix (e.g. "Central Region")
  const locationTitle = useMemo(() => {
    if (!hasActiveSearch || !currentLocation) return undefined
    // If it already ends with "Region", use as-is; otherwise append " Region"
    const displayRegion = /region$/i.test(currentLocation) ? currentLocation : `${currentLocation} Region`
    return (section: string) => `${section} in ${displayRegion}`
  }, [hasActiveSearch, currentLocation])
  const locationFilter = hasActiveSearch ? currentLocation ?? undefined : undefined

  // While a location search is loading, keep the real hero visible (instant
  // paint) and show the prototype's "Finding the best experiences in {loc}…"
  // loader with shimmer rows underneath.
  if (hasActiveSearch && isCityLoading) {
    return (
      <SellOutProvider tours={[]}>
        <GoogleOneTapPrompt />
        <Hero />
        <LocationSearchSkeleton location={currentLocation} />
        <Footer />
      </SellOutProvider>
    )
  }

  return (
    <SellOutProvider tours={data?.sellOut ?? []}>
      <SEO
        title={hasActiveSearch ? `Tours in ${currentLocation} | Ghana Tours & Experiences` : undefined}
        description={hasActiveSearch
          ? `Discover the best tours and experiences in ${currentLocation}, Ghana. Book cultural tours, food tours, wildlife safaris, and adventure activities. Free cancellation, best prices guaranteed.`
          : 'Discover the best tours, activities and things to do in Ghana. Compare and book unforgettable experiences from trusted local providers on Travio Ghana.'
        }
        keywords={hasActiveSearch
          ? `${currentLocation} tours, things to do in ${currentLocation}, ${currentLocation} Ghana, Ghana tours, book tours in ${currentLocation}`
          : 'Ghana tours, things to do in Ghana, Ghana experiences, Accra tours, Cape Coast tours, Ghana safari, Ghana food tour, Ghana cultural tour, West Africa tours, African vacation, Ghana travel'
        }
        jsonLd={[
          buildWebSiteSchema(),
          // The catalogue, as structured data. The cards and their 33 crawlable
          // links are in the HTML either way; this is what puts the prices and
          // ratings in front of a crawler that does not execute the JS. Empty
          // before the homepage fetch resolves, which buildItemList correctly
          // renders as numberOfItems: 0 rather than omitting the block.
          buildHomepageItemListSchema(itemListTours),
        ]}
      />
      <GoogleOneTapPrompt />
      <Hero />
      <VerticalPageTransition className="vertical-page-content">
      <ContinuePlanningSection />
      {/* Show history when no active search and user has previous locations */}
      {!hasActiveSearch && previousLocations.length > 0 && <HistorySections />}
      {/* Categories: "What do you want to do?" on the generic homepage,
          "Based on your search in {city}" when personalized. */}
      <MoodSection
        preloaded={data?.mood}
        isLoading={loading}
        title={locationTitle?.('Based on your search')}
      />
      <RecommendSection
        preloaded={data?.recommended}
        isLoading={loading}
        title={locationTitle?.('Recommended')}
        location={locationFilter}
        backfill={data?.recommendedBackfill}
      />
      {/* PopularLocations: hidden when personalized per spec */}
      {!hasActiveSearch && <PopularLocations preloaded={data?.destinations} />}
      {/* Below-the-fold content: off-screen sections skip style/layout/paint
          via `content-visibility: auto` (see .home-deferred in index.css). */}
      <div className="home-deferred">
        <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><TopRatedSection preloaded={data?.topRated} isLoading={loading} title={locationTitle?.('Top Rated')} location={locationFilter} backfill={data?.topRatedBackfill} /></Suspense></MountOnView>
        <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><SellOutSection preloaded={data?.sellOut} isLoading={loading} title={locationTitle?.('Likely To Sell Out')} location={locationFilter} backfill={data?.sellOutBackfill} /></Suspense></MountOnView>
        <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><LastMinuteDealsSection preloaded={data?.offers} isLoading={loading} title={locationTitle?.('Special Offers')} location={locationFilter} /></Suspense></MountOnView>
        <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><NewExperiencesSection preloaded={data?.new} isLoading={loading} title={locationTitle?.('New Experiences')} location={locationFilter} backfill={data?.newExperiencesBackfill} /></Suspense></MountOnView>
        <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><TopAttractionsNearbySection preloaded={data?.attractions} title={locationTitle?.('Top Attractions Nearby')} location={locationFilter} /></Suspense></MountOnView>
        <MountOnView><ExternalReviewsSection /></MountOnView>
        <MountOnView><PreviousSearchSections /></MountOnView>
      </div>
      {/* Always rendered: no MountOnView and no `.home-deferred`
          content-visibility, so the newsletter is in the page from first
          paint and its card never pops in with a blank image. */}
      <NewsletterSection />
      {/* Bottom-of-page editorial recommendations — five rows of two, from the
          homepage's ranked slices plus catalogue descriptions. Mounted on
          scroll so neither its chunk nor the description fetch loads early. */}
      <MountOnView>
        <Suspense fallback={<HomeSectionSkeleton />}>
          <TopRecommendationsSection
            preloaded={data?.recommended}
            backfill={data?.recommendedBackfill}
            trending={data?.trending}
            topRated={data?.topRated}
            isLoading={loading}
          />
        </Suspense>
      </MountOnView>
      <Footer />
      </VerticalPageTransition>
    </SellOutProvider>
  )
}

/**
 * Routes that share a persistent shell must resolve to one key. The restaurant
 * dashboard is an app inside the storefront: navigating between its sidebar
 * pages should swap the nested outlet, not replace the whole route subtree.
 */
function routeShellKey(pathname: string): string {
  if (pathname.startsWith('/dashboard')) return '/dashboard'
  const restaurantManage = pathname.match(/^\/restaurants\/[^/]+\/manage(?:\/|$)/)?.[0]
  if (restaurantManage) return restaurantManage.replace(/\/$/, '')
  return pathname
}

function AppContent() {
  const [currentPage, setCurrentPage] = useState<PageView>('home')
  const navigate = useNavigate()

  useEffect(() => {
    const unsub = subscribeToAuthState(() => {})
    return () => { unsub.then((fn) => fn()) }   
  }, [])

  // Mount the session watchdog — runs for the lifetime of the app.
  useEffect(() => {
    startSessionWatchdog()
    return () => stopSessionWatchdog()
  }, [])

  useEffect(() => {
    // Processes a session arriving from another of our storefronts (a tour
    // click on expeditiongotours.com lands here with a one-time ticket in the
    // URL *fragment*) and the Google OAuth callback (?accessToken=...&refreshToken=...)
    // and then honors any pending return-to. Mount-only: react-router's
    // useNavigate() returns a new function whenever the pathname changes, so
    // listing it in the deps would re-run this on every navigation and consume
    // the pending return-to.
    (async () => {
      const handedOff = await consumeHandoff()
      const processed = handedOff || (await handleGoogleCallback())
      const returnTo = processed ? getAuthReturnTo() : null
      if (returnTo) {
        clearAuthReturnTo()
        navigate(returnTo)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleOpenAuth = (mode: 'signin' | 'signup') => {
    // Overlay on top of the current route instead of navigating home, so the
    // page (and scroll position) behind the modal is exactly where it was.
    setCurrentPage(mode)
  }
  const handleGoHome = () => setCurrentPage('home')
  const location = useLocation()

  // Back/Forward returns the reader to the offset they left; a forward
  // navigation still lands at the top. The hook also owns the manual
  // `history.scrollRestoration` flag, because it has to beat the browser's own
  // pre-hydration jump. scrollToTop drives Lenis too — a bare
  // window.scrollTo(0,0) is dropped mid-glide and the running animation drags
  // the new page back down.
  useScrollRestoration()
  // Vertical tabs land at the top before paint. Real Back/Forward is still
  // owned by useScrollRestoration, so a POP is deliberately left alone.
  useVerticalScrollReset()
  useEffect(() => {
    const path = location.pathname + location.search
    trackPageView(path)
    trackGaPageView(path)
  }, [location.pathname, location.search])

  // Set body classes based on the current route so the navbar CSS can align
  // padding before lazy components load. A route may carry several
  // space-separated classes (a page marker plus a column-alignment class).
  // useLayoutEffect (not useEffect) ensures the classes are set before the
  // browser paints — no visible flash of the wrong padding.
  useLayoutEffect(() => {
    const path = location.pathname
    const classMap: [string, string][] = [
      ['/hotels', 'page-hotel'],
      ['/travel-agents', 'page-travel-agents'],
      ['/transport-providers', 'page-transport-providers'],
      // The `page-support-*` classes set the navbar's column alignment to the
      // content width those routes use (see Navbar.css).
      ['/foundation', 'page-foundation page-support-1180'],
      ['/blog', 'page-blog page-support-1200'],
      ['/about-us', 'page-about page-support-1200'],
      ['/content-creators', 'page-content-creators'],
      ['/help-centre', 'page-support page-support-1180'],
      ['/contact-us', 'page-support page-support-1180'],
      ['/faq', 'page-support page-support-1180'],
      ['/careers', 'page-support page-support-1180'],
      ['/partnerships', 'page-support page-support-1200'],
      ['/supplier-terms', 'page-support page-support-1200'],
      ['/terms-and-conditions', 'page-support page-support-1200'],
      ['/privacy-policy', 'page-support page-support-1200'],
      ['/refund-policy', 'page-support page-support-1200'],
      ['/cookies-policy', 'page-support page-support-1200'],
      ['/tours', 'page-all-tours'],
      ['/search', 'page-search'],
      ['/booking/confirmation', 'page-confirmation'],
    ]
    const match = classMap.find(([prefix]) => path.startsWith(prefix))
    const classes = (match?.[1] ?? '').split(' ').filter(Boolean)

    document.body.className = document.body.className
      .replace(/page-\S+/g, '')
      .trim()
    for (const cls of classes) document.body.classList.add(cls)

    return () => {
      document.body.className = document.body.className
        .replace(/page-\S+/g, '')
        .trim()
    }
  }, [location.pathname])

  const isBookingConfirmation = location.pathname.startsWith('/booking/confirmation')
  // The confirmation receipt is a normal page (keeps the navbar + footer). The
  // checkout + pickup steps stay focused (no chrome) to reduce distraction.
  const hideNav =
    location.pathname.startsWith('/dashboard') ||
    (location.pathname.startsWith('/booking') && !isBookingConfirmation) ||
    location.pathname.endsWith('/booking') ||
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/auth/callback')

  // /login?mode=signup opens the auth page straight on the sign-up tab
  // (used by flows like the partner application where sign-up is the primary action).
  const loginInitialMode = new URLSearchParams(location.search).get('mode') === 'signup' ? 'signup' : 'signin'
  // Prefill (not lock) the email when a guest arrives from the confirmation
  // upsell, so they do not retype the address on the booking they just made.
  const loginInitialEmail = new URLSearchParams(location.search).get('email') || ''

  return (
    <>
      <PreviewBanner />
      <Toaster position="top-center" duration={2500} closeButton />
      {/* Offline/online status toasts — separate react-hot-toast stack at the
          bottom so the red/green connectivity messages never mix with the
          app's regular sonner toasts. */}
      <ConnectivityToaster />
      {!hideNav && <Navbar onOpenAuth={handleOpenAuth} />}
      {/* Auth modal lives at the app root so it overlays whichever route is
          currently rendered; AuthForm portals itself to <body>. */}
      {(currentPage === 'signin' || currentPage === 'signup') && (
        <AuthForm
          initialMode={currentPage}
          onBack={handleGoHome}
          onAuthSuccess={handleGoHome}
        />
      )}
      {/* Route shell: keyed so navigation mounts a fresh subtree. Persistent
          app shells (the supplier dashboard and restaurant management) keep one
          key, so only their nested outlet changes. */}
      <div
        key={routeShellKey(location.pathname)}
        className="route-shell"
        style={{ isolation: 'isolate' }}
      >
        <RouteErrorBoundary>
        <Suspense fallback={<div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner" /></div>}>
        <Routes>
          <Route path="/dashboard/*" element={<DashboardApp />} />
          <Route path="/tour/:tourId" element={
            <TourDetailPage />
          } />
          {/* Canonical tour form: /tour/{id}/{slug}. The id is the identity (so a
              title change can never break an existing link) and the slug is
              decorative/readable. The single-segment route above stays for the
              links already out in the wild. */}
          <Route path="/tour/:tourId/:tourSlug" element={
            <TourDetailPage />
          } />
          <Route path="/tours" element={
            <AllToursPage />
          } />
          {/* Placeholder until the restaurant catalogue ships. */}
          <Route path="/restaurants" element={<RestaurantsPage />} />
          <Route path="/restaurants/manage/invite" element={<RestaurantInvitePage />} />
          <Route path="/restaurants/manage" element={<RestaurantManagePage />} />
          <Route path="/restaurants/:slug/review" element={<RestaurantReviewFormPage />} />
          <Route
            path="/restaurants/:slug/reviews/:reviewId/edit"
            element={<RestaurantReviewFormPage />}
          />
          <Route path="/restaurants/:slug/claim" element={<RestaurantClaimPage />} />
          <Route path="/restaurants/:slug/manage" element={<RestaurantDashboardPage />}>
            <Route index element={<DashboardOverviewPage />} />
            <Route path="reviews" element={<DashboardReviewsPage />} />
            <Route path="photos" element={<DashboardPhotosPage />} />
            <Route path="hours" element={<DashboardHoursPage />} />
            <Route path="business-info" element={<DashboardBusinessInfoPage />} />
            <Route path="menu" element={<DashboardMenuPage />} />
            <Route path="team" element={<DashboardTeamPage />} />
            <Route path="insights" element={<DashboardInsightsPage />} />
            <Route path="activity" element={<DashboardActivityPage />} />
            <Route path="settings" element={<DashboardSettingsPage />} />
          </Route>
          <Route path="/restaurants/:slug" element={<RestaurantDetailPage />} />
          {/* The old dedicated view-all page: the top recommendations are now
              a section filter on All Tours, so deep links forward there. */}
          <Route
            path="/top-recommendations"
            element={<Navigate to="/tours?section=Top Recommendations" replace />}
          />
          <Route path="/search" element={
            <SearchResultsPage />
          } />
          {/* Public, read-only wishlist someone shared with you. Mounted at the
              top level (not under /dashboard) because the recipient has no
              account — the opaque token is the only credential. */}
          <Route path="/wishlist/shared/:token" element={
            <Suspense fallback={<SupportPageSkeleton />}><SharedWishlistPage /></Suspense>
          } />
          <Route path="/help-centre" element={<Suspense fallback={<SupportPageSkeleton />}><HelpCentrePage /></Suspense>} />
          <Route path="/contact-us" element={<Suspense fallback={<SupportPageSkeleton />}><ContactUsPage /></Suspense>} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/faq" element={<Suspense fallback={<SupportPageSkeleton />}><FAQPage /></Suspense>} />
          {/* Prerendered (scripts/prerender-static.mjs) — keep in step with
              middleware.ts PRERENDER_ROUTES and the sitemap's STATIC_PAGES. */}
          <Route path="/payments-and-security" element={<PaymentsSecurityPage />} />
          <Route path="/about-us" element={<AboutUsPage />} />
          <Route path="/careers" element={<CareersPage />} />
          <Route path="/partnerships" element={<PartnershipsPage />} />
          <Route path="/press" element={<PressPage />} />
          <Route path="/partner-resources" element={<PartnerResourcesPage />} />
          <Route path="/content-creators" element={
            <ContentCreatorsPage />
          } />
          <Route path="/travel-agents" element={
            <TravelAgentsPage />
          } />
          <Route path="/hotels" element={
            <HotelsProviderPage onOpenAuth={handleOpenAuth} />
          } />
          <Route path="/transport" element={
            <TransportPage onOpenAuth={handleOpenAuth} />
          } />
          <Route path="/transport-providers" element={
            <TransportProviderPage onOpenAuth={handleOpenAuth} />
          } />
          <Route path="/partners/:type/apply" element={
            <PartnerApplyPage onOpenAuth={handleOpenAuth} />
          } />
          <Route path="/terms-and-conditions" element={<TermsAndConditionsPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/cookies-policy" element={<CookiesPolicyPage />} />
          <Route path="/foundation" element={<FoundationPage />} />
        <Route path="/supplier-terms" element={<SupplierTermsPage />} />
          <Route path="/review/:tourTitle" element={
            <ReviewExperiencePage />
          } />
          <Route path="/supplier/:supplierName" element={
            <SupplierPage />
          } />
          <Route path="/supplier/register" element={
            <SupplierRegisterPage onOpenAuth={handleOpenAuth} />
          } />
          <Route path="/supplier/list-experience" element={
            <ListExperiencePage />
          } />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/:tourId/booking" element={<BookingPage />} />
          <Route path="/:tourId/:tourSlug/booking" element={<BookingPage />} />
          <Route path="/booking/checkout" element={<CheckoutPage />} />
          {/* PayPal sends the browser back to exactly this path with
              ?token=<orderId>; the page captures (idempotent) and polls, and
              may be hit before or after the webhook settles the booking. */}
          <Route path="/booking/paypal/return" element={<PaypalReturnPage />} />
          <Route path="/booking/confirmation/:bookingId" element={<BookingConfirmationPage />} />
          <Route path="/booking/confirmation" element={<BookingConfirmationPage />} />
          {/* Public: the "View booking" link in a guest confirmation email
              exchanges its signed token for a GuestAccess token here. */}
          <Route path="/booking/access" element={<BookingAccessPage />} />
          <Route path="/booking/:bookingId/pickup" element={<BookingPickupPage />} />
          <Route path="/booking/:bookingId/modify/paypal/return" element={<BookingModifyPaypalReturn />} />
          <Route path="/booking/:bookingId/modify" element={<BookingModifyRedirect />} />
          {/* Supplier-cancelled booking: choose a new date or a full refund.
              Public, token-driven (?token=…) — no auth gate beyond the token. */}
          <Route path="/cancellation-choice" element={<CancellationChoicePage />} />
          {/* Public: the verification email posts its signed token here. */}
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/login" element={
            <AuthForm
              initialMode={loginInitialMode}
              initialEmail={loginInitialEmail}
              onBack={() => navigate('/')}
              onAuthSuccess={() => navigate('/')}
            />
          } />
          <Route path="/auth/callback" element={
            <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div className="spinner" />
            </div>
          } />
          {/* The placeholder /stories/* pages are gone; their published URLs
              now land on the closest real guide (or the blog hub). */}
          <Route path="/stories" element={<Navigate to="/blog" replace />} />
          <Route path="/stories/:slug" element={<StoryRedirect />} />
          <Route path="/reviews" element={<AllReviewsPage />} />
          <Route path="/blog" element={<BlogPage />} />
          {/* Admin-published articles (shared backend API). Declared ahead of
              /:tourId/booking so static "blog" wins the rank. */}
          <Route path="/blog/:slug" element={<BlogArticlePage />} />
          {/* Home stays mounted behind the auth modal. The login dialog is a
              real overlay (portalled to <body>) rendered at the app root, so
              it can sit over any route and closing returns the customer to
              the page and scroll position they came from. */}
          <Route path="/" element={<HomePage />} />
          {/* Legacy auth URLs. The app opens the auth overlay on "/" (see
              handleOpenAuth), so /signin and /signup were dead paths: they fell
              through to the catch-all and rendered the homepage. Send them to
              the real auth route instead. */}
          <Route path="/signin" element={<Navigate to="/login" replace />} />
          <Route path="/signup" element={<Navigate to="/login?mode=signup" replace />} />
          {/* Anything else: a real 404 instead of a silent homepage render. */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
        </RouteErrorBoundary>
      </div>
    </>
  )
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LenisProvider>
        <BrowserRouter>
          <CookieConsentProvider>
            <WishlistProvider>
              <AuthProvider>
                <ContinuePlanningProvider>
                  <LocationSearchProvider>
                    <RestaurantViewHistoryProvider>
                      <SearchInputProvider>
                        <AppContent />
                        {/* Signed-in only: offers guest bookings that match the
                            verified account email. Outside the route tree so it
                            fires after login, Google One Tap or the verify page. */}
                        <GuestClaimPrompt />
                        {/* Consent UI lives outside the route tree so a choice can
                            be made (or revisited) on any page, including the dashboard. */}
                        <CookieBanner />
                        <CookiePreferences />
                      </SearchInputProvider>
                    </RestaurantViewHistoryProvider>
                  </LocationSearchProvider>
                </ContinuePlanningProvider>
              </AuthProvider>
            </WishlistProvider>
          </CookieConsentProvider>
        </BrowserRouter>
      </LenisProvider>
    </MotionConfig>
  )
}

export default App
