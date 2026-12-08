import { Suspense, useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Info } from 'lucide-react'
import { Button } from '../components/ui/button'
import { useWishlist, type WishlistItem } from '../context/WishlistContext'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import TourCard from '../components/TourCard'
import StayCard from '../components/StayCard'
import RestaurantCard from '../components/RestaurantCard'
import PlaceCard from '../components/PlaceCard'
import PlaceContinuePlanningCard from '../components/PlaceContinuePlanningCard'
import RestaurantContinuePlanningCard from '../components/RestaurantContinuePlanningCard'
import WishlistTabs, { type WishlistTab } from '../components/WishlistTabs'
import ContinuePlanningCard, { type ContinuePlanningCardItem } from '../components/ContinuePlanningCard'
import { useSellOutContext } from '../context/SellOutContext'
import { useAuthUser } from '../hooks/useAuthUser'
import { useSavedStays } from '../hooks/useSavedStays'
import WishlistShareButton from '../components/WishlistShareButton'
import { useHomepageOffers } from '../hooks/useHomepageSections'
import { useAllExpeditionTours, type SpecialOfferData, type TourCardData } from '../hooks/useExpeditionTours'
import './Wishlist.css'
import { safeLazy } from '../lib/safeLazy'

const DotLottieReact = safeLazy(() => import('@lottiefiles/dotlottie-react'), 'DotLottieReact')

/**
 * The dashboard column is max 1200px wide, so the saved grid is 3-up on
 * desktop and 2-up on tablets. Without this descriptor the card's default
 * 50vw assumption makes the browser fetch the 1200w image for a ~370px card.
 * Mobile renders the horizontal Continue Planning card instead of TourCard,
 * so only the tablet/desktop widths appear here.
 */
const CARD_SIZES = '(max-width: 1199px) 50vw, 33vw'

/**
 * A saved tour renders as the very same card the home page uses — features,
 * badges, photos and promo state included — so a tour looks identical before
 * and after saving it. Booking happens on the tour page the card opens; the
 * card itself carries no Book now button.
 *
 * `category`, `features` and the badge fields are absent on items saved
 * before they were captured; empty values make TourCard omit that part of the
 * card rather than invent one.
 *
 * `refreshedOffers` is the tour's current live offer list (from the homepage
 * offers endpoint), preferred over the offer snapshot saved with the item so
 * promos that started or ended after saving are reflected.
 */
function toCardProps(item: WishlistItem, refreshedOffers?: SpecialOfferData[]) {
  return {
    // Canonical /tour/{id}/{slug} — the id first so a retitled tour's saved
    // item keeps working; items stored before slugs were captured fall back to
    // the id-only form the route still resolves.
    id: item.tourId || item.id,
    title: item.title,
    category: item.category ?? '',
    duration: item.duration,
    features: item.features ?? '',
    photos: item.photos,
    price: String(item.price),
    priceValue: item.price,
    rating: String(item.rating),
    reviews: item.reviewCount,
    location: item.location,
    image: item.imageUrl,
    slug: item.slug,
    source: item.source,
    externalUrl: item.externalUrl,
    supplierName: item.supplierName,
    languages: item.languages,
    difficulty: item.difficulty,
    cancellationPolicy: item.cancellationPolicy,
    pickupIncluded: item.pickupIncluded,
    accommodationIncluded: item.accommodationIncluded,
    meetingMode: item.meetingMode,
    discount: item.discount,
    specialOffers: refreshedOffers ?? item.specialOffers,
  }
}

/**
 * On mobile a saved tour renders as the horizontal Continue Planning card
 * instead of the vertical TourCard, so the wishlist matches the card the home
 * page shows on desktop. Offers are handed over as stored and filtered by the
 * card itself, so a snapshot whose date window has passed can never discount
 * the price or raise the "Special Offer" badge.
 */
function toPlanningCardItem(item: WishlistItem, refreshedOffers?: SpecialOfferData[]): ContinuePlanningCardItem {
  return {
    id: item.id,
    tourId: item.tourId,
    title: item.title,
    location: item.location,
    price: item.price,
    duration: item.duration,
    features: item.features,
    imageUrl: item.imageUrl,
    photos: item.photos,
    rating: item.rating,
    reviewCount: item.reviewCount,
    category: item.category,
    supplierName: item.supplierName,
    languages: item.languages,
    difficulty: item.difficulty,
    cancellationPolicy: item.cancellationPolicy,
    pickupIncluded: item.pickupIncluded,
    meetingMode: item.meetingMode,
    source: item.source,
    externalUrl: item.externalUrl,
    slug: item.slug,
    discount: item.discount,
    specialOffers: refreshedOffers ?? item.specialOffers,
  }
}

/**
 * The active tab can be empty while the other half holds items (a traveller
 * who only ever saved tours). A slim state per tab — not the full Lottie
 * empty state, which only shows when the whole wishlist is empty.
 */
function TabEmpty({ title, body, cta, onCta }: { title: string; body: string; cta: string; onCta: () => void }) {
  return (
    <div className="wishlist-tab-empty">
      <h3 className="empty-title">{title}</h3>
      <p className="empty-text">{body}</p>
      <Button onClick={onCta} className="empty-cta">
        {cta}
      </Button>
    </div>
  )
}

export default function Wishlist() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // One wishlist, one tab per vertical. Saved stays use their own local/account
  // store (see useSavedStays) so they never mix with the tour wishlist counts.
  const { wishlist: allItems, tourItems, restaurantItems, placeItems } = useWishlist()
  const { items: savedStayEntries } = useSavedStays()
  const stayItems = useMemo(
    () => savedStayEntries.flatMap((entry) => (entry.stay ? [entry.stay] : [])),
    [savedStayEntries],
  )
  const totalSavedItems = allItems.length + stayItems.length
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const activeTab: WishlistTab = tabParam === 'stays'
    ? 'stays'
    : tabParam === 'restaurants'
      ? 'restaurants'
      : tabParam === 'places'
        ? 'places'
        : 'tours'
  const setTab = (tab: WishlistTab) => setSearchParams({ tab }, { replace: true })
  const { isLikelyToSellOut } = useSellOutContext()
  const authUser = useAuthUser()

  // Same breakpoint the Continue Planning section uses to decide between its
  // horizontal card and the vertical TourCard.
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 768px)').matches,
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)')
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  // Live offers for the saved tours. One cached request shares the homepage's
  // offers data; the snapshot captured at save time stays as the fallback for
  // tours the live list doesn't cover (and for first paint / offline).
  const { data: offerTours } = useHomepageOffers(100, tourItems.length > 0)
  const offersById = useMemo(() => {
    const map = new Map<string, SpecialOfferData[]>()
    for (const tour of offerTours ?? []) {
      if (tour.id && tour.specialOffers?.length) map.set(tour.id, tour.specialOffers)
    }
    return map
  }, [offerTours])

  // Older saved items (and server copies that don't project the supplier)
  // have no supplierName, so the combined review stats cannot match the
  // scraped operator and the card falls back to the stored reviewCount of 0.
  // Fetch the catalogue once to fill that missing identity/stat data.
  const needsStatsHydration = useMemo(
    () => tourItems.some((item) => Boolean(item.tourId) && !item.supplierName),
    [tourItems],
  )
  const { data: catalogue } = useAllExpeditionTours({ enabled: needsStatsHydration })
  const liveToursById = useMemo(() => {
    const map = new Map<string, TourCardData>()
    for (const tour of catalogue?.tours ?? []) map.set(tour.id, tour)
    return map
  }, [catalogue])

  const hydrateItem = (item: WishlistItem): WishlistItem => {
    const live = item.tourId ? liveToursById.get(item.tourId) : undefined
    if (!live) return item
    const liveRating = Number(live.rating) || 0
    return {
      ...item,
      supplierName: item.supplierName ?? live.supplierName ?? undefined,
      rating: item.rating || liveRating,
      reviewCount: item.reviewCount || live.reviews || 0,
      title: item.title || live.title,
      location: item.location || live.location,
      slug: item.slug ?? live.slug,
    }
  }

  return (
    <div className="wishlist-container">
      {totalSavedItems === 0 ? (
        <motion.div
          className="empty-state"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
          }}
        >
          {/* Wishlist Lottie animation */}
          <motion.div
            className="empty-icon-wrap"
            variants={{
              hidden: { opacity: 0, scale: 0.6 },
              visible: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 200, damping: 14 } },
            }}
          >
            <Suspense fallback={<div className="empty-lottie-placeholder" />}>
              <DotLottieReact
                src="/animations/wishlist-empty.lottie"
                loop
                autoplay
                className="wishlist-lottie"
              />
            </Suspense>
          </motion.div>

          <motion.h3
            className="empty-title"
            variants={{
              hidden: { opacity: 0, y: 12 },
              visible: { opacity: 1, y: 0 },
            }}
          >
            {t('wishlist.empty')}
          </motion.h3>
          <motion.p
            className="empty-text"
            variants={{
              hidden: { opacity: 0, y: 12 },
              visible: { opacity: 1, y: 0 },
            }}
          >
            {t('wishlist.emptyDesc')}
          </motion.p>
          <motion.div
            variants={{
              hidden: { opacity: 0, y: 12 },
              visible: { opacity: 1, y: 0 },
            }}
          >
            <Button onClick={() => navigate('/')} className="empty-cta">
              {t('wishlist.exploreTours')}
            </Button>
          </motion.div>
        </motion.div>
      ) : (
        <>
          <div className="wishlist-header">
            <div className="wishlist-count">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              <span>
                {activeTab === 'tours'
                  ? `${tourItems.length} ${tourItems.length === 1 ? t('wishlist.tourSaved', { defaultValue: 'tour saved' }) : t('wishlist.toursSaved', { defaultValue: 'tours saved' })}`
                  : activeTab === 'stays'
                    ? `${stayItems.length} ${stayItems.length === 1 ? t('wishlist.staySaved', { defaultValue: 'stay saved' }) : t('wishlist.staysSaved', { defaultValue: 'stays saved' })}`
                    : activeTab === 'places'
                      ? `${placeItems.length} ${placeItems.length === 1 ? t('wishlist.placeSaved', { defaultValue: 'place saved' }) : t('wishlist.placesSaved', { defaultValue: 'places saved' })}`
                      : `${restaurantItems.length} ${restaurantItems.length === 1 ? t('wishlist.restaurantSaved', { defaultValue: 'restaurant saved' }) : t('wishlist.restaurantsSaved', { defaultValue: 'restaurants saved' })}`}
              </span>
            </div>
            {/* Removal is the heart on each card — say so, because the heart
                fills in when saved and nothing else on the page removes a
                tour any more. */}
            <p className="wishlist-hint">
              <Info size={14} aria-hidden="true" />
              {t('wishlist.removeHint')}
            </p>
            {/* Share is account-scoped (the token is minted for the owner), so
                it only appears for a signed-in traveller. */}
            {authUser && activeTab !== 'stays' && <WishlistShareButton />}
          </div>

          <WishlistTabs
            active={activeTab}
            tourCount={tourItems.length}
            stayCount={stayItems.length}
            restaurantCount={restaurantItems.length}
            placeCount={placeItems.length}
            onChange={setTab}
          />

          {activeTab === 'tours' ? (
            tourItems.length === 0 ? (
              <TabEmpty
                title={t('wishlist.emptyTours', { defaultValue: 'No saved tours yet' })}
                body={t('wishlist.emptyToursDesc', { defaultValue: 'Tap the heart on any tour to keep it here.' })}
                cta={t('wishlist.exploreTours')}
                onCta={() => navigate('/')}
              />
            ) : (
              <div className="wishlist-grid">
                <AnimatePresence>
                  {tourItems.map((savedItem) => {
                    const item = hydrateItem(savedItem)
                    return (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                        transition={{ duration: 0.3 }}
                      >
                        {isMobile ? (
                          <ContinuePlanningCard
                            item={toPlanningCardItem(item, item.tourId ? offersById.get(item.tourId) : undefined)}
                            likelyToSellOut={isLikelyToSellOut({ id: item.tourId || item.id, title: item.title })}
                          />
                        ) : (
                          <TourCard
                            {...toCardProps(item, item.tourId ? offersById.get(item.tourId) : undefined)}
                            imageClean
                            sizes={CARD_SIZES}
                          />
                        )}
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>
            )
          ) : activeTab === 'stays' ? (
            stayItems.length === 0 ? (
              <TabEmpty
                title={t('wishlist.emptyStays', { defaultValue: 'No saved stays yet' })}
                body={t('wishlist.emptyStaysDesc', { defaultValue: 'Tap the heart on any stay to keep it here.' })}
                cta={t('wishlist.exploreStays', { defaultValue: 'Browse stays' })}
                onCta={() => navigate('/stays')}
              />
            ) : (
              <div className="wishlist-grid">
                <AnimatePresence>
                  {stayItems.map((stay) => (
                    <motion.div
                      key={stay.id}
                      layout
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                      transition={{ duration: 0.3 }}
                    >
                      <StayCard stay={stay} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )
          ) : activeTab === 'places' ? (
            placeItems.length === 0 ? (
              <TabEmpty
                title={t('wishlist.emptyPlaces', { defaultValue: 'No saved places yet' })}
                body={t('wishlist.emptyPlacesDesc', { defaultValue: 'Tap the heart on any place to keep it here.' })}
                cta={t('wishlist.explorePlaces', { defaultValue: 'Browse places' })}
                onCta={() => navigate('/places')}
              />
            ) : (
              <div className="wishlist-grid">
                <AnimatePresence>
                  {placeItems.map((saved) => (
                    <motion.div
                      key={saved.id}
                      layout
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                      transition={{ duration: 0.3 }}
                    >
                      {isMobile ? (
                        <PlaceContinuePlanningCard place={saved.place} section="wishlist" />
                      ) : (
                        <PlaceCard place={saved.place} />
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )
          ) : restaurantItems.length === 0 ? (
            <TabEmpty
              title={t('wishlist.emptyRestaurants', { defaultValue: 'No saved restaurants yet' })}
              body={t('wishlist.emptyRestaurantsDesc', { defaultValue: 'Tap the heart on any restaurant to keep it here.' })}
              cta={t('wishlist.exploreRestaurants', { defaultValue: 'Browse restaurants' })}
              onCta={() => navigate('/restaurants')}
            />
          ) : (
            /* A saved restaurant renders the very same card the rails use —
               photos, offer badge and the high-demand tag included. On mobile
               it gets the horizontal .cp-card treatment exactly like a saved
               tour, so both tabs of the wishlist stack identically. */
            <div className="wishlist-grid">
              <AnimatePresence>
                {restaurantItems.map((saved) => (
                  <motion.div
                    key={saved.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                    transition={{ duration: 0.3 }}
                  >
                    {isMobile ? (
                      <RestaurantContinuePlanningCard venue={saved.venue} section="wishlist" />
                    ) : (
                      <RestaurantCard venue={saved.venue} section="wishlist" />
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </>
      )}
    </div>
  )
}
