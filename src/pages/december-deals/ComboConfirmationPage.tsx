import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Clock, Loader2, XCircle } from 'lucide-react'
import Footer from '../../components/Footer'
import SEO from '../../components/SEO'
import { useComboGroup } from '../../hooks/useDecemberDeals'
import { formatUsd } from '../../lib/decemberDeals'
import './ComboCheckoutPage.css'

function formatDateLabel(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(`${iso.slice(0, 10)}T00:00:00`) : iso
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

function travellerSummary(travelers: Record<string, unknown>): string {
  const parts = [
    ['adults', 'adult'],
    ['children', 'child'],
    ['infants', 'infant'],
    ['seniors', 'senior'],
  ] as const
  const out: string[] = []
  for (const [key, label] of parts) {
    const value = travelers?.[key]
    if (typeof value === 'number' && value > 0) {
      out.push(`${value} ${label}${value === 1 ? '' : 's'}`)
    }
  }
  return out.join(', ') || `${Object.values(travelers).reduce<number>((sum, v) => sum + (typeof v === 'number' && v > 0 ? v : 0), 0)} travelers`
}

const TIER_LABEL: Record<string, string> = {
  COMBO: 'Combo Deal',
  SPECIAL: 'TravioGhana Special',
  SUPER_SALE: 'TravioGhana Super Sale',
}

export default function ComboConfirmationPage() {
  const [searchParams] = useSearchParams()
  const groupId = searchParams.get('group')
  const { data: group, isLoading, isError, error } = useComboGroup(groupId, { poll: true })

  if (!groupId) {
    return (
      <div className="dc-page dc-message-page">
        <SEO title="December Deals confirmation" robots="noindex, nofollow" />
        <div className="dc-message-card">
          <span className="dc-message-icon" aria-hidden="true">
            <XCircle size={24} />
          </span>
          <h1>No booking reference found</h1>
          <p>We couldn’t find which December combo to show. Check your confirmation email or contact support.</p>
          <Link to="/december-deals" className="dc-btn dc-btn-primary">Back to December Deals</Link>
        </div>
        <Footer />
      </div>
    )
  }

  if (isLoading && !group) {
    return (
      <div className="dc-page dc-loading-page" role="status" aria-live="polite">
        <SEO title="December Deals confirmation" robots="noindex, nofollow" />
        <Loader2 size={26} className="dc-spin" aria-hidden="true" />
        <p>Loading your booking…</p>
      </div>
    )
  }

  if (isError || !group) {
    return (
      <div className="dc-page dc-message-page">
        <SEO title="December Deals confirmation" robots="noindex, nofollow" />
        <div className="dc-message-card">
          <span className="dc-message-icon" aria-hidden="true">
            <XCircle size={24} />
          </span>
          <h1>We couldn’t load this booking</h1>
          <p>{error instanceof Error ? error.message : 'This booking link may have expired. If you were charged, our team will be in touch — or contact support.'}</p>
          <Link to="/december-deals" className="dc-btn dc-btn-primary">Back to December Deals</Link>
        </div>
        <Footer />
      </div>
    )
  }

  if (group.status === 'HOLDING') {
    const providerLabel = group.paymentProvider === 'PAYPAL' ? 'PayPal' : 'Stripe'
    return (
      <div className="dc-page">
        <SEO title="December Deals confirmation" robots="noindex, nofollow" />
        <main className="dc-confirm-shell">
          <div className="dc-confirm-waiting" role="status" aria-live="polite">
            <Loader2 size={28} className="dc-spin" aria-hidden="true" />
            <h1>Confirming your payment…</h1>
            <p>
              We’re waiting for {providerLabel} to confirm your payment and release every booking
              in your combo. This page updates automatically — please keep it open.
            </p>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  if (group.status === 'EXPIRED' || group.status === 'REFUNDED') {
    return (
      <div className="dc-page dc-message-page">
        <SEO title="December Deals confirmation" robots="noindex, nofollow" />
        <div className="dc-message-card">
          <span className="dc-message-icon" aria-hidden="true">
            <Clock size={24} />
          </span>
          <h1>{group.status === 'REFUNDED' ? 'Your payment has been refunded' : 'Your hold expired'}</h1>
          <p>
            {group.status === 'REFUNDED'
              ? 'One of the tours in your combo became unavailable before we could confirm it, so we refunded your payment in full. It can take a few business days to appear.'
              : 'The seats we were holding for your combo were released before payment was completed. No payment was taken.'}
          </p>
          <Link to="/december-deals" className="dc-btn dc-btn-primary">Back to December Deals</Link>
        </div>
        <Footer />
      </div>
    )
  }

  const tierName = (group.tier && TIER_LABEL[group.tier]) || 'December combo'
  const leadEmail = group.leadTraveler?.email || null
  const pickupDeferred = Boolean(group.pickup?.pickupLater)
  const pickupAddress = group.pickup?.address
    ? [group.pickup.address.name, group.pickup.address.address].filter(Boolean).find((v, i, arr) => v && arr.indexOf(v) === i)
    : null

  return (
    <div className="dc-page">
      <SEO title="December Deals confirmation" robots="noindex, nofollow" />
      <main className="dc-confirm-shell">
        <section className="dc-confirm-hero">
          <span className="dc-confirm-check" aria-hidden="true">
            <Check size={26} strokeWidth={3} />
          </span>
          <p className="dc-eyebrow" style={{ color: 'var(--dc-gold)' }}>Booking confirmed</p>
          <h1>Your December combo is booked.</h1>
          <p>
            {group.bookings.length} experience{group.bookings.length === 1 ? '' : 's'} confirmed as part of your{' '}
            {tierName}. {leadEmail ? `We’ve sent your confirmation to ${leadEmail}.` : 'Your confirmation email is on its way.'}
          </p>
        </section>

        {group.tier === 'SUPER_SALE' && (
          <section className="dc-confirm-card dc-confirm-reward">
            <h2>Your Super Sale reward is unlocked</h2>
            <p>
              You’ve earned <strong>3% off your next TravioGhana tour operated by Expedition-Go Tours</strong>{' '}
              (any other Expedition-Go Tours tour except the four hero tours) when you book while signed in with{' '}
              {leadEmail ? <strong>{leadEmail}</strong> : 'the same email you used for this Super Sale'}.
              Your one-time reward is valid until 10 January 2027.
            </p>
          </section>
        )}

        <section className="dc-confirm-card">
          <h2>Your bookings</h2>
          <ul className="dc-confirm-bookings">
            {group.bookings.map((booking) => (
              <li key={booking.id} className="dc-confirm-booking">
                <div className="dc-confirm-booking-main">
                  <p className="dc-confirm-booking-title">{booking.title}</p>
                  <p className="dc-confirm-booking-meta">
                    {formatDateLabel(booking.travelDate)} · {travellerSummary(booking.travelers)}
                  </p>
                  <p className="dc-confirm-booking-ref">Ref {booking.bookingNumber}</p>
                </div>
                <div className="dc-confirm-booking-side">
                  <div className="dc-confirm-booking-total">{formatUsd(booking.total)}</div>
                  <span className="dc-confirm-booking-status">{booking.status}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="dc-confirm-card">
          <h2>Combo summary</h2>
          <div className="dc-confirm-meta-grid">
            <div className="dc-confirm-meta-item">
              <span>Package</span>
              <strong>{tierName}</strong>
            </div>
            <div className="dc-confirm-meta-item">
              <span>Total paid</span>
              <strong>{formatUsd(group.pricing.total)}</strong>
            </div>
            {group.pricing.comboDiscount > 0 && (
              <div className="dc-confirm-meta-item">
                <span>Combo savings</span>
                <strong>−{formatUsd(group.pricing.comboDiscount)}</strong>
              </div>
            )}
            <div className="dc-confirm-meta-item">
              <span>Pickup</span>
              <strong>
                {pickupDeferred ? 'To be chosen later' : pickupAddress || 'Shown on each tour booking'}
              </strong>
            </div>
          </div>
        </section>

        <div className="dc-confirm-actions">
          <Link to="/december-deals" className="dc-btn dc-btn-primary">
            Back to December Deals
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link to="/tours" className="dc-btn dc-btn-secondary">
            Browse all experiences
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}
