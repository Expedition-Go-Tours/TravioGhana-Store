import { useMemo, lazy, Suspense } from 'react'
import VerticalPageTransition from '../components/VerticalPageTransition'
import ContinuePlanningSection from '../components/ContinuePlanningSection'
import MoodSection from '../components/MoodSection'
import RecommendSection from '../components/RecommendSection'
import PopularLocations from '../components/PopularLocations'
import ExternalReviewsSection from '../components/ExternalReviewsSection'
import NewsletterSection from '../components/NewsletterSection'
import HomeSectionSkeleton from '../components/HomeSectionSkeleton'
import HistorySections from '../components/HistorySections'
import PreviousSearchSections from '../components/PreviousSearchSections'
import Footer from '../components/Footer'
import MountOnView from '../components/MountOnView'
import SEO, { buildWebSiteSchema, buildHomepageItemListSchema } from '../components/SEO'
import { SellOutProvider } from '../context/SellOutContext'
import { useLocationSearch } from '../context/LocationSearchContext'
import { useHomepage } from '../hooks/useHomepageSections'
import GoogleOneTapPrompt from '../components/GoogleOneTapPrompt'
import { enrichToursWithCombinedStats, useExternalReviewStatsData } from '../hooks/useExternalReviews'

// Below-fold homepage sections (lazy loaded, mounted on scroll)
const TopRatedSection = lazy(() => import('../components/TopRatedSection'))
const SellOutSection = lazy(() => import('../components/SellOutSection'))
const LastMinuteDealsSection = lazy(() => import('../components/LastMinuteDealsSection'))
const NewExperiencesSection = lazy(() => import('../components/NewExperiencesSection'))
const TopAttractionsNearbySection = lazy(() => import('../components/TopAttractionsNearbySection'))
const TopRecommendationsSection = lazy(() => import('../components/TopRecommendationsSection'))
const ToursNearYouSection = lazy(() => import('../components/ToursNearYouSection'))

/**
 * The tours homepage. It is always Ghana-wide: a location search scopes the
 * /tours listing and feeds the search-history rails, but never the homepage
 * sections themselves. (The old city-scoped fetch and "in {region}" titles
 * made the homepage look empty in regions with little supply and could not be
 * left by clearing the search.)
 */
export default function HomePage() {
  const { previousLocations, hasActiveSearch } = useLocationSearch()
  const { data: homepage, isLoading } = useHomepage()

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
          ...(homepage?.recommended ?? []),
          ...(homepage?.topRated ?? []),
          ...(homepage?.sellOut ?? []),
          ...(homepage?.new ?? []),
          ...(homepage?.offers ?? []),
        ],
        reviewStats,
      ),
    [homepage, reviewStats],
  )

  // Below-fold section chunks are imported by MountOnView when the user
  // approaches them — no idle prefetch needed (it only stole bandwidth from
  // the initial render on mobile).

  return (
    <SellOutProvider tours={homepage?.sellOut ?? []}>
      <SEO
        description="Discover the best tours, activities and things to do in Ghana. Compare and book unforgettable experiences from trusted local providers on Travio Ghana."
        keywords="Ghana tours, things to do in Ghana, Ghana experiences, Accra tours, Cape Coast tours, Ghana safari, Ghana food tour, Ghana cultural tour, West Africa tours, African vacation, Ghana travel"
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
      <VerticalPageTransition className="vertical-page-content">
        <ContinuePlanningSection />
        {/* Show history when no active search and user has previous locations */}
        {!hasActiveSearch && previousLocations.length > 0 && <HistorySections />}
        <Suspense fallback={null}>
          <ToursNearYouSection />
        </Suspense>
        <MoodSection preloaded={homepage?.mood} isLoading={isLoading} />
        <RecommendSection
          preloaded={homepage?.recommended}
          isLoading={isLoading}
          backfill={homepage?.recommendedBackfill}
        />
        <PopularLocations preloaded={homepage?.destinations} />
        {/* Below-the-fold content: off-screen sections skip style/layout/paint
            via `content-visibility: auto` (see .home-deferred in index.css). */}
        <div className="home-deferred">
          <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><TopRatedSection preloaded={homepage?.topRated} isLoading={isLoading} backfill={homepage?.topRatedBackfill} /></Suspense></MountOnView>
          <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><SellOutSection preloaded={homepage?.sellOut} isLoading={isLoading} backfill={homepage?.sellOutBackfill} /></Suspense></MountOnView>
          <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><LastMinuteDealsSection preloaded={homepage?.offers} isLoading={isLoading} /></Suspense></MountOnView>
          <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><NewExperiencesSection preloaded={homepage?.new} isLoading={isLoading} backfill={homepage?.newExperiencesBackfill} /></Suspense></MountOnView>
          <MountOnView><Suspense fallback={<HomeSectionSkeleton />}><TopAttractionsNearbySection preloaded={homepage?.attractions} /></Suspense></MountOnView>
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
              preloaded={homepage?.recommended}
              backfill={homepage?.recommendedBackfill}
              trending={homepage?.trending}
              topRated={homepage?.topRated}
              isLoading={isLoading}
            />
          </Suspense>
        </MountOnView>
        <Footer />
      </VerticalPageTransition>
    </SellOutProvider>
  )
}
