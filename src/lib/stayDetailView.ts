import { stayPriceUsd, type Stay } from '../data/stays'
import type { BookingProperty, BookingRoom } from './serpApiBooking'
import {
  getStayAddress,
  getStayCoordinates,
  getStayNights,
  getStayRatingLabel,
} from './stayDetail'

export type StayRateStatus = 'loading' | 'live' | 'fallback' | 'sold_out'

export interface StayRateView {
  status: StayRateStatus
  source: 'booking' | 'indicative'
  sourceLabel: string
  currency: string
  nightlyUsd: number | null
  totalUsd: number | null
  taxesUsd: number | null
  oldPriceUsd: number | null
  room: BookingRoom | null
  rooms: number
  nights: number
  mealPlan: string | null
  freeCancellation: boolean
  freeCancellationUntil: string | null
  noPrepayment: boolean
  availability: string | null
  soldOut: boolean
  deals: string[]
  bookingUrl: string | null
}

export interface StayRatingView {
  value: number
  scale: 5 | 10
  label: string
  count: number
  source: 'Booking.com' | 'Travio Ghana'
}

export interface StayLocationView {
  address: string
  city: string
  area: string
  region: string
  lat: number | null
  lng: number | null
  distance: string | null
  publicTransport: string | null
  locationRating: number | null
  source: 'Booking.com' | 'Travio Ghana'
}

export interface StayDetailView {
  stay: Stay
  booking: BookingProperty | null
  status: StayRateStatus
  rate: StayRateView
  rating: StayRatingView
  location: StayLocationView
  nights: number
  rooms: number
  bookingUrl: string | null
}

function liveAddress(booking: BookingProperty, stay: Stay): string {
  const address = booking.address?.trim() ?? ''
  const location = booking.location?.trim() ?? ''
  const parts: string[] = []
  if (address) parts.push(address)
  if (
    location
    && !address
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .includes(location.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
  ) {
    parts.push(location)
  }
  if (parts.length === 0) return getStayAddress(stay)
  const joined = parts.join(', ')
  return /ghana/i.test(joined) ? joined : `${joined}, Ghana`
}

function liveNightly(booking: BookingProperty, nights: number): number | null {
  if (booking.pricePerNight !== null) return booking.pricePerNight
  if (booking.price !== null && nights > 0) return booking.price / nights
  return null
}

function liveTotal(booking: BookingProperty, nightly: number | null, nights: number): number | null {
  if (booking.price !== null) return booking.price
  if (nightly !== null && nights > 0) return nightly * nights
  return null
}

export function buildStayDetailView({
  stay,
  booking,
  status,
  checkIn,
  checkOut,
  rooms,
}: {
  stay: Stay
  booking: BookingProperty | null
  status: StayRateStatus
  checkIn: string | null | undefined
  checkOut: string | null | undefined
  rooms: number
}): StayDetailView {
  const nights = getStayNights(checkIn, checkOut)
  const localNightly = stayPriceUsd(stay)
  const liveApiStay = stay.source === 'live-api'
  const live = booking && status === 'live'
  const liveNightlyPrice = live && booking ? liveNightly(booking, nights) : null
  const liveStayTotal = live && booking ? liveTotal(booking, liveNightlyPrice, nights) : null
  const room = live ? (booking?.rooms[0] ?? null) : null

  const rate: StayRateView = live && booking
    ? {
        status,
        source: 'booking',
        sourceLabel: 'Live Booking.com rate',
        currency: booking.currency ?? 'USD',
        nightlyUsd: liveNightlyPrice,
        totalUsd: liveStayTotal,
        taxesUsd: booking.taxesAndFees,
        oldPriceUsd: booking.oldPrice,
        room,
        rooms,
        nights,
        mealPlan: booking.mealPlan,
        freeCancellation: booking.freeCancellation,
        freeCancellationUntil: booking.freeCancellationUntil,
        noPrepayment: booking.noPrepayment,
        availability: booking.availability,
        soldOut: false,
        deals: booking.deals,
        bookingUrl: booking.link,
      }
    : {
        status,
        source: 'indicative',
        sourceLabel: liveApiStay
          ? (status === 'loading' ? 'Checking Travio Ghana rates…' : 'Travio Ghana rate')
          : status === 'sold_out'
            ? 'Sold out on Booking.com'
            : status === 'loading'
              ? 'Checking live rates…'
              : 'Indicative rate',
        currency: 'USD',
        nightlyUsd: status === 'sold_out' ? null : localNightly,
        totalUsd: status === 'sold_out'
          ? null
          : nights > 0
            ? localNightly * nights * rooms
            : null,
        taxesUsd: null,
        oldPriceUsd: null,
        room: null,
        rooms,
        nights,
        mealPlan: null,
        freeCancellation: false,
        freeCancellationUntil: null,
        noPrepayment: false,
        availability: null,
        soldOut: status === 'sold_out',
        deals: [],
        bookingUrl: booking?.link ?? null,
      }

  const liveRating = booking?.rating
  const rating: StayRatingView = liveRating != null
    ? {
        value: liveRating,
        scale: 10,
        label: booking?.ratingText || getStayRatingLabel(liveRating, 10),
        count: booking?.reviews ?? stay.reviewCount,
        source: 'Booking.com',
      }
    : {
        value: stay.rating,
        scale: 5,
        label: getStayRatingLabel(stay.rating, 5),
        count: stay.reviewCount,
        source: 'Travio Ghana',
      }

  const fallbackCoordinates = getStayCoordinates(stay)
  const location: StayLocationView = booking
    ? {
        address: liveAddress(booking, stay),
        city: booking.location || stay.city,
        area: stay.area,
        region: stay.region,
        lat: booking.lat ?? fallbackCoordinates?.lat ?? null,
        lng: booking.lng ?? fallbackCoordinates?.lng ?? null,
        distance: booking.distance,
        publicTransport: booking.publicTransport,
        locationRating: booking.locationRating,
        source: 'Booking.com',
      }
    : {
        address: getStayAddress(stay),
        city: stay.city,
        area: stay.area,
        region: stay.region,
        lat: fallbackCoordinates?.lat ?? null,
        lng: fallbackCoordinates?.lng ?? null,
        distance: null,
        publicTransport: null,
        locationRating: null,
        source: 'Travio Ghana',
      }

  return {
    stay,
    booking,
    status,
    rate,
    rating,
    location,
    nights,
    rooms,
    bookingUrl: booking?.link ?? null,
  }
}
