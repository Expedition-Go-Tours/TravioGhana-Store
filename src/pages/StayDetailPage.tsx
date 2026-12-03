import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BedDouble, CalendarDays, Check, Heart, Images, MapPin, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { DateRange } from 'react-day-picker'
import { toast } from 'sonner'
import SEO from '../components/SEO'
import Footer from '../components/Footer'
import FormattedPrice from '../components/FormattedPrice'
import OptimizedImage from '../components/shared/OptimizedImage'
import GalleryDialog from './tour-detail/GalleryDialog'
import StickyNavHeader from './tour-detail/StickyNavHeader'
import TourImageGallery from './tour-detail/TourImageGallery'
import StayDateRangePicker from '../components/StayDateRangePicker'
import StayGuestPicker, { guestSummaryLabel, type GuestSelection } from '../components/StayGuestPicker'
import { useStay } from '../hooks/useStays'
import { useSavedStays } from '../hooks/useSavedStays'
import { useBackNavigation } from '../hooks/useBackNavigation'
import useMediaQuery from '../hooks/useMediaQuery'
import { addViewedStay } from '../hooks/useViewedStays'
import { stayPriceUsd, type Stay } from '../data/stays'
import { addDaysIso, stayLocationLabel, todayIsoDate } from '../lib/staysScope'
import './StayDetailPage.css'

function StayNotFound() {
  return (
    <div className="stay-detail-page">
      <main className="stay-detail-missing">
        <p className="td-breadcrumb">Stays</p>
        <h1>Stay not found</h1>
        <p>The stay you are looking for does not exist or has been moved.</p>
        <Link to="/stays">Browse all stays</Link>
      </main>
      <Footer />
    </div>
  )
}

function StayGallery({
  stay,
  onBack,
  hideBack = false,
  isSaved = false,
  onToggleSave,
  onShare,
}: {
  stay: Stay
  onBack?: () => void
  hideBack?: boolean
  isSaved?: boolean
  onToggleSave?: () => void
  onShare?: () => void
}) {
  const { t } = useTranslation()
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  return (
    <>
      {/* Phones use the exact Tour detail gallery: page-per-swipe carousel,
          pagination dots, floating save/share and the "View all" final page.
          The five-tile grid below handles tablet and desktop. */}
      <div className="td-gallery-mobile">
        <TourImageGallery
          images={stay.photos}
          title={stay.name}
          fallbackImage={stay.photos[0]}
          onBack={onBack}
          hideBack={hideBack}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          onShare={onShare}
        />
      </div>

      <div className="td-gallery">
        {onBack && !hideBack && (
          <button
            type="button"
            className="td-gallery-back"
            onClick={onBack}
            aria-label={t('common.goBack', { defaultValue: 'Go back' })}
          >
            <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}

        {stay.photos.map((photo, index) => (
          <figure key={`${photo}-${index}`}>
            <OptimizedImage
              src={photo}
              alt={`${stay.name} illustrative photo ${index + 1}`}
              width={900}
              height={600}
              fit="crop"
              sizes={index === 0 ? '(max-width: 760px) 100vw, 45vw' : '25vw'}
              loading={index === 0 ? 'eager' : 'lazy'}
              priority={index === 0}
            />
            <button
              type="button"
              className="td-gallery-open"
              onClick={() => setLightboxIndex(index)}
              aria-label={t('gallery.showImage', {
                number: index + 1,
                defaultValue: `View photo ${index + 1}`,
              })}
            />
          </figure>
        ))}

        <button
          type="button"
          className="td-gallery-show-all"
          onClick={() => setLightboxIndex(0)}
        >
          <Images size={18} strokeWidth={2} aria-hidden="true" />
          <span>
            {t('gallery.viewAllPhotos', {
              count: stay.photos.length,
              defaultValue: `View all ${stay.photos.length} photos`,
            })}
          </span>
        </button>
      </div>

      {lightboxIndex !== null && (
        <GalleryDialog
          key={`stay-gallery-lightbox-${lightboxIndex}`}
          open
          onOpenChange={(open) => {
            if (!open) setLightboxIndex(null)
          }}
          images={stay.photos}
          initialIndex={lightboxIndex}
          fallbackImage={stay.photos[0]}
        />
      )}
    </>
  )
}

function detailDateFromIso(value: string | null): Date | undefined {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  if (!match) return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? undefined : date
}

function initialGuestSelection(value: string | null): GuestSelection {
  const rooms = Number(/(\d+)\s+rooms?/i.exec(value ?? '')?.[1])
  const guests = Number(/(\d+)\s+guests?/i.exec(value ?? '')?.[1])
  return {
    adults: Number.isFinite(guests) && guests > 0 ? guests : 2,
    children: 0,
    rooms: Number.isFinite(rooms) && rooms > 0 ? rooms : 1,
  }
}

export default function StayDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const stay = useStay(slug)
  const [searchParams] = useSearchParams()
  const { isSaved, toggle } = useSavedStays()
  const handleBack = useBackNavigation('/stays')
  // The booking card only needs its Lenis opt-out while it is the scrollable
  // sticky sidebar. Below 1051px it is relative and overflow-visible.
  const isStickyBookingCard = useMediaQuery('(min-width: 1051px)')
  const titleRowRef = useRef<HTMLDivElement>(null)
  const [showStickyTitle, setShowStickyTitle] = useState(false)
  const today = todayIsoDate()
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => ({
    from: detailDateFromIso(searchParams.get('checkIn')) ?? detailDateFromIso(addDaysIso(today, 1)),
    to: detailDateFromIso(searchParams.get('checkOut')) ?? detailDateFromIso(addDaysIso(today, 4)),
  }))
  const [guestSelection, setGuestSelection] = useState<GuestSelection>(() =>
    initialGuestSelection(searchParams.get('guests')),
  )
  const [requested, setRequested] = useState(false)
  const viewedStayId = stay?.id

  // Feed the stays home's "Continue where you left off" rail, matching how
  // viewing a tour records it for the tours homepage.
  useEffect(() => {
    if (viewedStayId) addViewedStay(viewedStayId)
  }, [viewedStayId])

  useEffect(() => {
    let shown = false
    let frame = 0
    // The navbar is static for the life of the page; query it once instead of
    // on every scroll event.
    const navbar = document.querySelector<HTMLElement>('.navbar')

    const computeStickyState = () => {
      frame = 0
      const row = titleRowRef.current
      if (!row) return
      const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 64
      const titleBottom = row.getBoundingClientRect().bottom
      // Hysteresis: after the bar is visible, wait until the title is back
      // below the navbar before hiding it. Without the 8px dead zone a
      // fractional scroll position at the threshold can flicker the bar (and
      // the gallery back button) on and off while scrolling slowly.
      const threshold = shown ? navbarBottom + 8 : navbarBottom
      const next = titleBottom <= threshold
      if (next === shown) return
      shown = next
      setShowStickyTitle(next)
    }

    // Coalesce scroll events into one layout read per animation frame. Lenis
    // and native touch scrolling both emit more events than the browser can
    // paint.
    const handleScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(computeStickyState)
    }

    computeStickyState()
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
    }
  }, [stay?.id])

  if (!stay) return <StayNotFound />

  const saved = isSaved(stay.id)
  const location = stayLocationLabel(stay)
  const todayDate = detailDateFromIso(today) ?? new Date()
  const guests = guestSummaryLabel(guestSelection)
  const shortLocation =
    stay.area && stay.area !== stay.city ? `${stay.area}, ${stay.city}` : stay.city

  const handleSave = () => {
    const nowSaved = toggle(stay.id)
    toast.success(
      nowSaved
        ? 'Stay saved on this device'
        : 'Stay removed from your saved list',
    )
  }

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: stay.name, url: window.location.href })
      } else {
        await navigator.clipboard?.writeText(window.location.href)
      }
    } catch {
      /* ignore */
    }
  }

  return (
    <>
      <StickyNavHeader
        show={showStickyTitle}
        title={stay.name}
        onBack={handleBack}
        className="sticky-nav-header--stay"
      />
      <div className="stay-detail-page">
      <SEO
        title={`${stay.name} | Stays in Ghana`}
        description={stay.description}
        canonical={`https://www.travioghana.com/stays/${stay.slug}`}
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'Hotel',
            name: stay.name,
            description: stay.description,
            image: stay.photos.map((photo) =>
              photo.startsWith('http') ? photo : `https://www.travioghana.com${photo}`,
            ),
            address: {
              '@type': 'PostalAddress',
              addressLocality: stay.city,
              addressRegion: stay.region,
              addressCountry: 'GH',
            },
          },
        ]}
      />

      <main className="td-shell">
        <div className="td-breadcrumb">
          Ghana &nbsp;›&nbsp; {stay.region} &nbsp;›&nbsp; <b>{shortLocation}</b>
        </div>

        <div className="td-title-row" ref={titleRowRef}>
          <div className="td-title-wrap">
            <div className="vertical-detail-kicker">Hotels &amp; Stays</div>
            <h1 className="td-title">{stay.name}</h1>
            <div className="td-subline">
              <span className="td-rating"><span className="star">★</span> {stay.rating.toFixed(1)}</span>
              <span>({stay.reviewCount} reviews)</span>
              <span className="td-dot">•</span>
              <span>{stay.type}</span>
              <span className="td-dot">•</span>
              <span>{shortLocation}, Ghana</span>
            </div>
          </div>
          <button
            className={`td-save${saved ? ' saved' : ''}`}
            type="button"
            onClick={handleSave}
            aria-pressed={saved}
          >
            <Heart size={15} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
            {saved ? 'Saved' : 'Save'}
          </button>
        </div>

        <div className="td-layout">
          <div className="td-main">
            <StayGallery
              stay={stay}
              onBack={handleBack}
              hideBack={showStickyTitle}
              isSaved={saved}
              onToggleSave={handleSave}
              onShare={handleShare}
            />

            <div className="td-quick-grid">
              <div className="td-quick">
                <BedDouble className="td-quick-icon" size={20} aria-hidden="true" />
                <div className="td-quick-label">Stay type</div>
                <div className="td-quick-value">{stay.type}</div>
              </div>
              <div className="td-quick">
                <MapPin className="td-quick-icon" size={20} aria-hidden="true" />
                <div className="td-quick-label">Location</div>
                <div className="td-quick-value">{location}</div>
              </div>
              <div className="td-quick">
                <CalendarDays className="td-quick-icon" size={20} aria-hidden="true" />
                <div className="td-quick-label">Booking</div>
                <div className="td-quick-value">Request confirmation</div>
              </div>
              <div className="td-quick">
                <ShieldCheck className="td-quick-icon" size={20} aria-hidden="true" />
                <div className="td-quick-label">Partner</div>
                <div className="td-quick-value">Ghana listing</div>
              </div>
            </div>

            <aside
              className="td-book-card"
              data-lenis-prevent={isStickyBookingCard ? '' : undefined}
            >
              <div className="td-price-label">From</div>
              <div className="td-price">
                <FormattedPrice usdPrice={stayPriceUsd(stay)} /> <small>per night</small>
              </div>
              <div className="vertical-book-context">
                Your dates and guest details are carried into this request. The property confirms
                rooms and the final rate before payment.
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  setRequested(true)
                }}
              >
                <div className="td-book-field">
                  <label>Select dates</label>
                  <StayDateRangePicker
                    variant="booking"
                    range={dateRange}
                    onChange={(range) => {
                      setDateRange(range)
                      setRequested(false)
                    }}
                    minDate={todayDate}
                  />
                </div>
                <div className="td-book-field">
                  <label>Rooms &amp; guests</label>
                  <StayGuestPicker
                    variant="booking"
                    value={guestSelection}
                    onChange={(value) => {
                      setGuestSelection(value)
                      setRequested(false)
                    }}
                    summary={guests}
                  />
                </div>
                <button className="td-check" type="submit">
                  Request this stay
                </button>
              </form>

              <div className={`td-book-toast${requested ? ' show' : ''}`} role="status">
                Stay request ready — the property will confirm rooms and the final rate.
              </div>

              <div className="td-reserve-points">
                <div><Check size={14} aria-hidden="true" /> Secure booking request</div>
                <div><Check size={14} aria-hidden="true" /> Local support from Travio Ghana</div>
                <div><Check size={14} aria-hidden="true" /> Final availability confirmed before payment</div>
              </div>
            </aside>

            <div className="td-sections">
              <section className="td-section">
                <h2>About this stay</h2>
                <p>{stay.description}</p>
              </section>

              <section className="td-section">
                <h2>Highlights</h2>
                <ul className="td-list">
                  {stay.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                  <li>Book through Travio Ghana&apos;s Ghana-focused marketplace experience</li>
                </ul>
              </section>

              <section className="td-section">
                <h2>Location</h2>
                <p>
                  {location}, {stay.region} Region, Ghana. Exact check-in and reservation
                  instructions are confirmed with the property.
                </p>
              </section>

              <section className="td-section">
                <h2>Before you book</h2>
                <p>
                  This page uses prototype inventory while stays partner feeds are being connected.
                  The property name and Ghana location are real; photos, displayed price, rating and
                  availability are illustrative until live inventory is available.
                </p>
              </section>
            </div>
          </div>
        </div>
      </main>

      <Footer />
      </div>
    </>
  )
}
