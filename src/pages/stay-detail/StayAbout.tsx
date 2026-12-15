import type { ReactNode } from 'react'
import { Car, Coffee, MapPin, Plane, ShieldCheck, WavesLadder } from 'lucide-react'
import type { StayDetailView } from '../../lib/stayDetailView'
import './StayAbout.css'

interface GoodToKnowItem {
  icon: ReactNode
  title: string
  detail: string
}

export default function StayAbout({ view }: { view: StayDetailView }) {
  const { stay, booking, rating, location } = view
  const liveApiStay = stay.source === 'live-api'
  const hasFeature = (pattern: RegExp) => stay.features.some((feature) => pattern.test(feature))
  const facts: GoodToKnowItem[] = []

  if (rating.source === 'Booking.com' && location.locationRating !== null && location.locationRating >= 8.5) {
    facts.push({
      icon: <MapPin size={18} />,
      title: 'Top location',
      detail: `Rated ${location.locationRating.toFixed(1)}/10 by recent guests`,
    })
  } else {
    facts.push({
      icon: <MapPin size={18} />,
      title: 'Well located',
      detail: `${location.area && location.area !== location.city ? `${location.area}, ` : ''}${location.city}`,
    })
  }

  if (booking?.mealPlan) {
    facts.push({
      icon: <Coffee size={18} />,
      title: 'Meal plan',
      detail: booking.mealPlan,
    })
  } else if (hasFeature(/breakfast/i)) {
    facts.push({
      icon: <Coffee size={18} />,
      title: 'Breakfast',
      detail: 'Available at the property',
    })
  }

  if (hasFeature(/pool/i)) {
    facts.push({
      icon: <WavesLadder size={18} />,
      title: 'Pool',
      detail: 'Listed among the property facilities',
    })
  }

  if (hasFeature(/parking/i)) {
    facts.push({
      icon: <Car size={18} />,
      title: 'Parking',
      detail: 'Available at the property',
    })
  }

  if (hasFeature(/airport|shuttle/i)) {
    facts.push({
      icon: <Plane size={18} />,
      title: 'Airport access',
      detail: 'Add your arrival details to the request',
    })
  }

  if (facts.length < 4 && booking?.freeCancellation) {
    facts.push({
      icon: <ShieldCheck size={18} />,
      title: 'Flexible booking',
      detail: 'Free cancellation shown on Booking.com',
    })
  }

  return (
    <section className="sd-about" aria-labelledby="stay-about-title">
      <div className="sd-about-grid">
        <div className="sd-about-copy">
          <h2 id="stay-about-title">About this property</h2>
          <p>{stay.description}</p>
          <p>
            {stay.name} is listed in {location.area && location.area !== location.city ? `${location.area}, ` : ''}
            {location.city}. {liveApiStay
              ? 'The rate shown is the Travio Ghana rate. The property confirms availability and the final price before payment.'
              : booking
                ? 'Live Booking.com data for your dates is shown in the availability section; the booking panel also carries the Travio request.'
                : 'The rate shown is indicative while live Booking.com data is unavailable for these dates.'}
          </p>
          <p className="sd-about-note">
            {liveApiStay
              ? 'Description and photos are provided by Travio Ghana. Rates and availability are confirmed by the property before payment.'
              : 'Description and photos are curated by Travio Ghana while partner inventory feeds are being connected. Live rates, availability and policies come from Booking.com.'}
          </p>
        </div>

        <aside className="sd-good-to-know" aria-label="Good to know">
          <h3>Good to know</h3>
          <ul>
            {facts.slice(0, 4).map((fact) => (
              <li key={`${fact.title}-${fact.detail}`}>
                <span className="sd-good-icon" aria-hidden="true">{fact.icon}</span>
                <div>
                  <b>{fact.title}</b>
                  <span>{fact.detail}</span>
                </div>
              </li>
            ))}
          </ul>
          {location.source === 'Booking.com' && (
            <p className="sd-good-source">Location details from Booking.com</p>
          )}
        </aside>
      </div>
    </section>
  )
}
