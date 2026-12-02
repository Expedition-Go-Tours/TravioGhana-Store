import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { BedDouble, CalendarDays, Check, Heart, MapPin, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import SEO from '../components/SEO'
import Footer from '../components/Footer'
import FormattedPrice from '../components/FormattedPrice'
import OptimizedImage from '../components/shared/OptimizedImage'
import { useStay } from '../hooks/useStays'
import { useSavedStays } from '../hooks/useSavedStays'
import { stayPriceUsd, type Stay } from '../data/stays'
import {
  addDaysIso,
  formatStayDate,
  stayLocationLabel,
  todayIsoDate,
} from '../lib/staysScope'
import './StayDetailPage.css'

const GUEST_OPTIONS = [
  '1 room · 2 guests',
  '1 room · 1 guest',
  '2 rooms · 2 guests',
  '2 rooms · 4 guests',
  '3 rooms · 6 guests',
]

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

function StayGallery({ stay }: { stay: Stay }) {
  return (
    <div className="td-gallery">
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
          {index === stay.photos.length - 1 && (
            <span className="td-gallery-more">View all photos</span>
          )}
        </figure>
      ))}
    </div>
  )
}

export default function StayDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const stay = useStay(slug)
  const [searchParams] = useSearchParams()
  const { isSaved, toggle } = useSavedStays()
  const today = todayIsoDate()
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || addDaysIso(today, 1))
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || addDaysIso(today, 4))
  const [guests, setGuests] = useState(searchParams.get('guests') || GUEST_OPTIONS[0])
  const [requested, setRequested] = useState(false)

  if (!stay) return <StayNotFound />

  const saved = isSaved(stay.id)
  const location = stayLocationLabel(stay)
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

  const handleCheckIn = (value: string) => {
    setCheckIn(value)
    if (value && checkOut <= value) setCheckOut(addDaysIso(value, 3))
    setRequested(false)
  }

  return (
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
        <Link className="td-back" to="/stays">
          ← Back to stays
        </Link>
        <div className="td-breadcrumb">
          Ghana &nbsp;›&nbsp; {stay.region} &nbsp;›&nbsp; <b>{shortLocation}</b>
        </div>

        <div className="td-title-row">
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

        <StayGallery stay={stay} />

        <div className="td-layout">
          <main className="td-main">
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
          </main>

          <aside className="td-book-card">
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
                <label htmlFor="stay-detail-check-in">Check-in</label>
                <input
                  id="stay-detail-check-in"
                  className="td-book-input"
                  type="date"
                  min={today}
                  value={checkIn}
                  aria-label={`Check-in date, ${formatStayDate(checkIn)}`}
                  onChange={(event) => handleCheckIn(event.target.value)}
                />
              </div>
              <div className="td-book-field">
                <label htmlFor="stay-detail-check-out">Check-out</label>
                <input
                  id="stay-detail-check-out"
                  className="td-book-input"
                  type="date"
                  min={checkIn || today}
                  value={checkOut}
                  aria-label={`Check-out date, ${formatStayDate(checkOut)}`}
                  onChange={(event) => {
                    setCheckOut(event.target.value)
                    setRequested(false)
                  }}
                />
              </div>
              <div className="td-book-field">
                <label htmlFor="stay-detail-guests">Rooms &amp; guests</label>
                <select
                  id="stay-detail-guests"
                  className="td-book-input"
                  value={guests}
                  onChange={(event) => {
                    setGuests(event.target.value)
                    setRequested(false)
                  }}
                >
                  {GUEST_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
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
        </div>
      </main>

      <Footer />
    </div>
  )
}
