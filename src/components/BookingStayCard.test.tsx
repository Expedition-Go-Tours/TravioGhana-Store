import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { BookingProperty } from '../lib/serpApiBooking'
import BookingStayCard from './BookingStayCard'

vi.mock('../contexts/CurrencyContext', () => ({
  useCurrency: () => ({
    formatPrice: (value: number) => `€${Math.round(value * 0.9)}`,
  }),
}))
vi.mock('./shared/OptimizedImage', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}))

const property: BookingProperty = {
  propertyId: 1,
  name: 'Test Hotel',
  type: 'Hotel',
  hotelClass: 4,
  preferredPartner: false,
  link: null,
  location: 'Accra',
  address: '1 Test Road',
  distance: null,
  publicTransport: null,
  lat: null,
  lng: null,
  rating: 8.5,
  ratingText: 'Very good',
  reviews: 12,
  locationRating: null,
  externalRating: null,
  externalReviews: null,
  price: 100,
  pricePerNight: 100,
  oldPrice: null,
  taxesAndFees: null,
  currency: 'USD',
  rooms: [],
  mealPlan: null,
  freeCancellation: true,
  freeCancellationUntil: null,
  noPrepayment: true,
  availability: null,
  soldOut: false,
  deals: [],
  thumbnail: null,
}

describe('BookingStayCard currency display', () => {
  it('converts USD Booking.com prices through the selected display currency', () => {
    render(<BookingStayCard property={property} />)

    expect(screen.getByText('€90')).toBeInTheDocument()
  })

  it('keeps a non-USD source price in its own currency', () => {
    render(<BookingStayCard property={{ ...property, currency: 'GHS', pricePerNight: 500 }} />)

    expect(screen.getByText('GHS 500')).toBeInTheDocument()
  })
})
