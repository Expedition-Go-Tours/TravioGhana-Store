import { useEffect, useLayoutEffect, lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom'
import { MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { Toaster } from 'sonner'
import Navbar from './components/Navbar'
import PreviewBanner from './components/PreviewBanner'
import RouteErrorBoundary from './components/RouteErrorBoundary'
import RouteFallbackSkeleton from './components/RouteFallbackSkeleton'
import TourDetailSkeleton from './components/tour-detail/TourDetailSkeleton'
import PlaceDetailSkeleton from './components/places/PlaceDetailSkeleton'
import StayDetailSkeleton from './components/StayDetailSkeleton'
import RestaurantDetailSkeleton from './pages/restaurants/RestaurantDetailSkeleton'
import VerticalShell from './components/VerticalShell'
import SupportPageSkeleton from './components/support/SupportPageSkeleton'
import ConnectivityToaster from './components/ConnectivityToaster'
import { WishlistProvider } from './context/WishlistContext'
import { ContinuePlanningProvider } from './context/ContinuePlanningContext'
import { LocationSearchProvider } from './context/LocationSearchContext'
import { RestaurantViewHistoryProvider } from './context/RestaurantViewHistoryContext'
import { SearchInputProvider } from './context/SearchInputContext'
import { CookieConsentProvider } from './context/CookieConsentContext'
import CookieBanner from './components/consent/CookieBanner'
import CookiePreferences from './components/consent/CookiePreferences'
import { subscribeToAuthState, handleGoogleCallback, getAuthReturnTo, clearAuthReturnTo } from './lib/auth'
import { consumeHandoff } from './lib/ssoHandoff'
import { AuthProvider } from './context/AuthContext'
import { AuthModalProvider, useAuthModal } from './context/AuthModalContext'
import { startSessionWatchdog, stopSessionWatchdog } from './auth/sessionManager'
import { trackPageView } from './lib/analytics'
import { trackGaPageView } from './lib/googleAnalytics'
import { prefetchPlacesHome, prefetchRestaurantHome, prefetchStaysHome, prefetchToursBrowse, prefetchToursHome } from './lib/prefetchVertical'
import {
  AllToursPage,
  DashboardApp,
  PlaceDetailPage,
  PlacesPage,
  RestaurantDetailPage,
  RestaurantsPage,
  StayDetailPage,
  StaysPage,
  TourDetailPage,
} from './lib/storefrontPages'
import { shouldIdlePrefetch } from './lib/perfProfile'
import LenisProvider from './lib/LenisProvider'
import { useScrollRestoration } from './lib/useScrollRestoration'
import { useVerticalScrollReset } from './lib/useVerticalScrollReset'
import HomePage from './pages/HomePage'
import GuestClaimPrompt from '@/components/account/GuestClaimPrompt'
import { resolveStoryRedirect } from './lib/storyRedirects'

// Route-level code splitting
const AuthForm = lazy(() => import('./pages/AuthForm'))
const RestaurantReviewFormPage = lazy(() => import('./pages/restaurants/RestaurantReviewFormPage'))
const RestaurantClaimPage = lazy(() => import('./pages/restaurants/RestaurantClaimPage'))
const RestaurantManagePage = lazy(() => import('./pages/restaurants/RestaurantManagePage'))
const RestaurantOwnersPage = lazy(() => import('./pages/restaurants/RestaurantOwnersPage'))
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
const StayCheckoutPage = lazy(() => import('./pages/StayCheckoutPage'))
const StayBookingsPage = lazy(() => import('./pages/StayBookingsPage'))
const StayReviewPage = lazy(() => import('./pages/StayReviewPage'))
const StayBookingPage = lazy(() => import('./pages/StayBookingPage'))
const StayPaymentLinkPage = lazy(() => import('./pages/StayPaymentLinkPage'))
const StayPaypalReturnPage = lazy(() => import('./pages/StayPaypalReturnPage'))
const SearchResultsPage = lazy(() => import('./pages/SearchResultsPage'))
const PlaceReviewFormPage = lazy(() => import('./pages/places/PlaceReviewFormPage'))
const CityHubPage = lazy(() => import('./pages/CityHubPage'))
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

/** Soft Framer Motion entrance for detail pages (skeleton included). */
function RouteEnter({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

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

/**
 * Routes that share a persistent shell must resolve to one key. The restaurant
 * dashboard is an app inside the storefront: navigating between its sidebar
 * pages should swap the nested outlet, not replace the whole route subtree.
 */
function routeShellKey(pathname: string): string {
  if (pathname.startsWith('/dashboard')) return '/dashboard'
  const restaurantManage = pathname.match(/^\/restaurants\/[^/]+\/manage(?:\/|$)/)?.[0]
  if (restaurantManage) return restaurantManage.replace(/\/$/, '')
  // The four vertical homes share one shell: tab switches keep the hero and
  // its chrome mounted and swap only the routed content below it.
  if (
    pathname === '/' ||
    pathname === '/places' ||
    pathname === '/restaurants' ||
    pathname === '/stays'
  ) {
    return 'vertical'
  }
  return pathname
}

/**
 * Landing point for the Google redirect callback. The root effect consumes
 * the tokens and replaces the history entry, so this only renders for a tick.
 * The exception is Back/Forward onto a stripped callback URL: there is no
 * session to finish, so send the visitor home instead of stranding them on a
 * spinner with no navbar.
 */
function AuthCallbackRoute() {
  const navigate = useNavigate()
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const error = params.get('error')
    if (error) {
      // Google/backend refused the sign-in. Return to the form with the
      // provider's actual message instead of stranding the visitor on the
      // spinner route.
      navigate(`/login?error=${encodeURIComponent(error)}`, { replace: true })
      return
    }
    const hasToken = /[?&](accessToken|refreshToken)=/.test(window.location.search)
      || window.location.hash.includes('sso=')
    if (hasToken) return
    navigate('/', { replace: true })
  }, [navigate])

  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="spinner" />
    </div>
  )
}

function AppContent() {
  const { openAuth } = useAuthModal()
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

  // Warm the verticals' route chunks (and their above-the-fold data) on idle.
  // The three tabs are code-split, so a cold first click suspends and flashes a
  // full-height spinner — the "jumpy first switch". Prefetching on idle means
  // the first tab click swaps instantly, the same as every switch after it.
  // Gated by the shared data profile so save-data / 2G / 3G devices skip it.
  useEffect(() => {
    if (!shouldIdlePrefetch()) return
    const warm = () => {
      prefetchToursHome()
      prefetchToursBrowse()
      prefetchPlacesHome()
      prefetchRestaurantHome()
      prefetchStaysHome()
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(warm, 2000)
    return () => window.clearTimeout(timer)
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
        // Replace, never push: the boot entry is the callback URL carrying the
        // tokens. Pushing left a dead history entry behind, so Back landed on
        // a stripped URL and rendered nothing.
        navigate(returnTo, { replace: true })
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleOpenAuth = (mode: 'signin' | 'signup') => {
    // The dialog overlays the current route, so the page (and scroll position)
    // behind it is exactly where the customer was — including mid-checkout.
    openAuth({ mode })
  }
  const location = useLocation()

  // A traveller who lands on a detail page (from a shared link, a new tab or
  // a hard refresh) should still get an instant return to that vertical's
  // home: warm the same lazy page + home queries that the idle pass uses.
  useEffect(() => {
    const path = location.pathname
    if (path.startsWith('/places/')) prefetchPlacesHome()
    else if (path.startsWith('/restaurants/')) prefetchRestaurantHome()
    else if (path.startsWith('/stays/')) prefetchStaysHome()
    else if (path.startsWith('/tour/')) prefetchToursHome()
  }, [location.pathname])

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
      ['/places', 'page-places'],
      ['/search', 'page-search'],
      ['/booking/confirmation', 'page-confirmation'],
    ]
    const match = classMap.find(([prefix]) => path.startsWith(prefix))
    const classes = (match?.[1] ?? '').split(' ').filter(Boolean)
    // The checkout shell needs the navbar gutters before its lazy chunk
    // resolves; `:has()` alone would shift the fixed navbar after mount.
    if (/^\/stays\/[^/]+\/book\/?$/.test(path)) classes.push('page-stay-checkout')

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
      {/* Route shell: keyed so navigation mounts a fresh subtree. Persistent
          app shells (the supplier dashboard and restaurant management) keep one
          key, so only their nested outlet changes. */}
      <div
        key={routeShellKey(location.pathname)}
        className="route-shell"
        style={{ isolation: 'isolate' }}
      >
        <RouteErrorBoundary>
        <Suspense fallback={<RouteFallbackSkeleton />}>
        <Routes>
          <Route path="/dashboard/*" element={<DashboardApp />} />
          <Route path="/tour/:tourId" element={
            <RouteEnter>
              <Suspense fallback={<TourDetailSkeleton />}>
                <TourDetailPage />
              </Suspense>
            </RouteEnter>
          } />
          {/* Canonical tour form: /tour/{id}/{slug}. The id is the identity (so a
              title change can never break an existing link) and the slug is
              decorative/readable. The single-segment route above stays for the
              links already out in the wild. */}
          <Route path="/tour/:tourId/:tourSlug" element={
            <RouteEnter>
              <Suspense fallback={<TourDetailSkeleton />}>
                <TourDetailPage />
              </Suspense>
            </RouteEnter>
          } />
          <Route path="/tours" element={
            <AllToursPage />
          } />
          {/* Clean city hubs — /ghana/:city and vertical sub-hubs. Host-aware
              crawler HTML + sitemap entries are produced by the backend. */}
          <Route path="/ghana/:city" element={<CityHubPage />} />
          <Route path="/ghana/:city/restaurants" element={<CityHubPage vertical="restaurants" />} />
          <Route path="/ghana/:city/places" element={<CityHubPage vertical="places" />} />
          <Route path="/ghana/:city/tours" element={<CityHubPage vertical="tours" />} />
          <Route path="/places/:slug" element={
            <RouteEnter>
              <Suspense fallback={<PlaceDetailSkeleton />}>
                <PlaceDetailPage />
              </Suspense>
            </RouteEnter>
          } />
          <Route path="/places/:slug/review" element={<PlaceReviewFormPage />} />
          <Route path="/places/:slug/reviews/:reviewId/edit" element={<PlaceReviewFormPage />} />
          <Route path="/restaurants/manage/invite" element={<RestaurantInvitePage />} />
          <Route path="/restaurants/manage" element={<RestaurantManagePage />} />
          <Route path="/restaurants/own" element={<RestaurantOwnersPage />} />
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
          <Route
            path="/restaurants/:slug"
            element={
              <RouteEnter>
                <Suspense fallback={<RestaurantDetailSkeleton />}>
                  <RestaurantDetailPage />
                </Suspense>
              </RouteEnter>
            }
          />
          <Route path="/stays/bookings" element={<StayBookingsPage />} />
          <Route path="/stays/bookings/:id/review" element={<StayReviewPage />} />
          <Route path="/stays/bookings/:id" element={<StayBookingPage />} />
          {/* PayPal appends its own token/PayerID to the backend return URL. */}
          <Route path="/stays/payment/paypal/return" element={<StayPaypalReturnPage />} />
          <Route path="/stays/payment/:token" element={<StayPaymentLinkPage />} />
          <Route path="/stays/:slug/book" element={<StayCheckoutPage />} />
          <Route path="/stays/:slug" element={
            <RouteEnter>
              <Suspense fallback={<StayDetailSkeleton />}>
                <StayDetailPage />
              </Suspense>
            </RouteEnter>
          } />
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
          <Route path="/auth/callback" element={<AuthCallbackRoute />} />
          {/* The placeholder /stories/* pages are gone; their published URLs
              now land on the closest real guide (or the blog hub). */}
          <Route path="/stories" element={<Navigate to="/blog" replace />} />
          <Route path="/stories/:slug" element={<StoryRedirect />} />
          <Route path="/reviews" element={<AllReviewsPage />} />
          <Route path="/blog" element={<BlogPage />} />
          {/* Admin-published articles (shared backend API). Declared ahead of
              /:tourId/booking so static "blog" wins the rank. */}
          <Route path="/blog/:slug" element={<BlogArticlePage />} />
          {/* Persistent vertical chrome: the hero stays mounted while tab
              clicks swap only the routed content below it. Home stays mounted
              behind the auth modal. The login dialog is a real overlay
              (portalled to <body>) rendered at the app root, so it can sit
              over any route and closing returns the customer to the page and
              scroll position they came from. */}
          <Route element={<VerticalShell />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/places" element={<PlacesPage />} />
            <Route path="/restaurants" element={<RestaurantsPage />} />
            <Route path="/stays" element={<StaysPage />} />
          </Route>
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
                <AuthModalProvider>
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
                </AuthModalProvider>
              </AuthProvider>
            </WishlistProvider>
          </CookieConsentProvider>
        </BrowserRouter>
      </LenisProvider>
    </MotionConfig>
  )
}

export default App
