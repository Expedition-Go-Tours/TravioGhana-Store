import { BedDouble, ExternalLink, MapPin, ShieldCheck, Star } from 'lucide-react'
import OptimizedImage from './shared/OptimizedImage'
import { useCurrency } from '../contexts/CurrencyContext'
import type { BookingProperty } from '../lib/serpApiBooking'
import './BookingStayCard.css'

function formatSourcePrice(value: number | null, currency: string | null): string | null {
  if (value === null || !Number.isFinite(value)) return null
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(value)
  } catch {
    return `$${Math.round(value)}`
  }
}

/**
 * A live Booking.com result. It is intentionally not a Travio stay card: there
 * is no Travio property record to wishlist or reserve, so the whole card leads
 * to Booking.com while the Travio catalogue keeps its own cards and checkout.
 */
export default function BookingStayCard({ property }: { property: BookingProperty }) {
  const { formatPrice } = useCurrency()
  const location = property.location || property.address || 'Ghana'
  const unitPrice = property.pricePerNight ?? property.price
  const sourceCurrency = String(property.currency || 'USD').toUpperCase()
  const price = unitPrice === null
    ? null
    : sourceCurrency === 'USD'
      ? formatPrice(unitPrice)
      : formatSourcePrice(unitPrice, property.currency)
  const href = property.link || undefined
  const title = href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">{property.name}</a>
  ) : property.name

  return (
    <article className="booking-stay-card">
      <div className="booking-stay-card__media">
        {property.thumbnail ? (
          <OptimizedImage
            src={property.thumbnail}
            alt={property.name}
            width={600}
            height={400}
            fit="crop"
            sizes="(max-width: 640px) 90vw, (max-width: 1024px) 44vw, 23vw"
          />
        ) : (
          <div className="booking-stay-card__placeholder" aria-hidden="true">
            <BedDouble size={34} strokeWidth={1.5} />
          </div>
        )}
        <span className="booking-stay-card__source">Booking.com</span>
        {property.freeCancellation && (
          <span className="booking-stay-card__cancel">
            <ShieldCheck size={12} strokeWidth={2.2} aria-hidden="true" />
            Free cancellation
          </span>
        )}
      </div>

      <div className="booking-stay-card__body">
        <div className="booking-stay-card__meta">
          <span>{property.type || 'Stay'}</span>
          {property.hotelClass ? (
            <span className="booking-stay-card__stars" aria-label={`${property.hotelClass}-star property`}>
              <Star size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              {property.hotelClass}
            </span>
          ) : null}
        </div>

        <h3 className="booking-stay-card__title">{title}</h3>

        <p className="booking-stay-card__location">
          <MapPin size={13} strokeWidth={2} aria-hidden="true" />
          <span>{location}{location.toLowerCase().includes('ghana') ? '' : ', Ghana'}</span>
        </p>

        <div className="booking-stay-card__rating-row">
          {property.rating !== null ? (
            <span className="booking-stay-card__rating">
              <b>{property.rating.toFixed(1)}</b>
              {property.ratingText ? <span>{property.ratingText}</span> : null}
              {property.reviews ? <small>({property.reviews})</small> : null}
            </span>
          ) : (
            <span className="booking-stay-card__rating booking-stay-card__rating--new">New on Booking.com</span>
          )}
          {property.soldOut ? (
            <span className="booking-stay-card__soldout">Sold out</span>
          ) : price ? (
            <span className="booking-stay-card__price">
              <small>From</small>
              <b>{price}</b>
              <small>/ night</small>
            </span>
          ) : null}
        </div>

        {property.availability && !property.soldOut && (
          <p className="booking-stay-card__availability">{property.availability}</p>
        )}

        {href ? (
          <a
            className="booking-stay-card__cta"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {property.soldOut ? 'Check availability' : 'View on Booking.com'}
            <ExternalLink size={13} strokeWidth={2.2} aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </article>
  )
}
