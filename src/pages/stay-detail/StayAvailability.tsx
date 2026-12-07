import type { ReactNode } from 'react'
import {
  AlertCircle,
  BedDouble,
  CalendarDays,
  Check,
  ExternalLink,
  Maximize2,
  RefreshCw,
  Tag,
  Users,
} from 'lucide-react'
import type { DateRange } from 'react-day-picker'
import FormattedPrice from '../../components/FormattedPrice'
import StayDateRangePicker from '../../components/StayDateRangePicker'
import StayGuestPicker, {
  DEFAULT_GUEST_SELECTION,
  type GuestSelection,
} from '../../components/StayGuestPicker'
import {
  formatBookingDate,
  formatRoomSize,
  getStayRatingLabel,
} from '../../lib/stayDetail'
import type { StayDetailView } from '../../lib/stayDetailView'
import './StayAvailability.css'

interface StayAvailabilityProps {
  view: StayDetailView
  dateRange: DateRange | undefined
  onDateChange: (range: DateRange | undefined) => void
  guestSelection: GuestSelection | null
  onGuestChange: (value: GuestSelection) => void
  minDate: Date
  guestSummary: string
  selectedRoomName: string | null
  onSelectRoom: (roomName: string) => void
  isFetching: boolean
  onRefresh: () => void
}

function RoomMeta({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="sd-room-meta">
      {icon}
      {children}
    </span>
  )
}

export default function StayAvailability({
  view,
  dateRange,
  onDateChange,
  guestSelection,
  onGuestChange,
  minDate,
  guestSummary,
  selectedRoomName,
  onSelectRoom,
  isFetching,
  onRefresh,
}: StayAvailabilityProps) {
  const { rate, rating } = view
  const liveApiStay = view.stay.source === 'live-api'
  const liveRoom = rate.room
  const live = rate.status === 'live' && liveRoom !== null
  const soldOut = rate.status === 'sold_out'
  const loading = rate.status === 'loading'
  const hasLiveProperty = view.booking !== null && rate.source === 'booking'
  const hasDates = Boolean(dateRange?.from && dateRange?.to)
  const hasGuests = guestSelection !== null
  const hasSelection = hasDates && hasGuests
  const pickerValue = guestSelection ?? DEFAULT_GUEST_SELECTION

  return (
    <section className="sd-availability" id="stay-availability" aria-labelledby="stay-availability-title">
      <div className="sd-section-heading-row">
        <div>
          <h2 id="stay-availability-title">Availability</h2>
          <p className="sd-section-subtitle">
            {!hasSelection
              ? (hasDates
                  ? 'Add your rooms and guests to see available rooms.'
                  : 'Choose your dates to see available rooms.')
              : liveApiStay
                ? (rating.count > 0
                    ? `Travio Ghana rate for your selected dates · ${rating.source} score ${rating.value.toFixed(1)}/${rating.scale === 10 ? 10 : 5} (${rating.count.toLocaleString()})`
                    : 'Travio Ghana rate for your selected dates')
                : live
                  ? (rating.count > 0
                      ? `Live Booking.com rate for your selected dates · ${rating.source} score ${rating.value.toFixed(1)}/${rating.scale === 10 ? 10 : 5} (${rating.count.toLocaleString()})`
                      : 'Live Booking.com rate for your selected dates · new listing')
                  : soldOut
                    ? 'Booking.com has no availability for these dates. Travio live availability is checked on the next step.'
                    : loading
                      ? 'Checking live Booking.com rates for your dates…'
                      : 'Live Booking.com rates are temporarily unavailable for these dates. Travio live availability is checked on the next step.'}
          </p>
        </div>
        {rate.bookingUrl && (
          <a
            className="sd-text-link"
            href={rate.bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on Booking.com
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="sd-availability-search">
        <div className="sd-availability-field">
          <span className="sd-availability-label">Dates</span>
          <StayDateRangePicker
            variant="booking"
            range={dateRange}
            onChange={onDateChange}
            minDate={minDate}
          />
        </div>
        <div className="sd-availability-field">
          <span className="sd-availability-label">Rooms &amp; guests</span>
          <StayGuestPicker
            variant="booking"
            value={pickerValue}
            onChange={onGuestChange}
            summary={guestSummary}
          />
        </div>
        {hasSelection && (
          <button
            type="button"
            className={`sd-availability-refresh${isFetching ? ' is-busy' : ''}`}
            onClick={onRefresh}
            disabled={isFetching}
            aria-label="Refresh live rate"
          >
            <RefreshCw size={16} aria-hidden="true" />
            {isFetching ? 'Checking…' : 'Refresh'}
          </button>
        )}
      </div>

      {!hasSelection ? (
        <div className="sd-room-fallback sd-room-fallback--empty">
          <div className="sd-room-fallback-icon" aria-hidden="true">
            <CalendarDays size={22} />
          </div>
          <div className="sd-room-fallback-copy">
            <h3>{hasDates ? 'Add your rooms and guests' : 'Select your stay dates'}</h3>
            <p>
              {hasDates
                ? 'Choose how many rooms and guests are travelling to see available rooms and rates.'
                : 'Choose check-in and check-out dates to see available rooms and rates.'}
            </p>
          </div>
        </div>
      ) : rate.status === 'live' && liveRoom ? (
        <article className="sd-room-card">
          <div className="sd-room-main">
            <div className="sd-room-heading">
              <div>
                <h3>{liveRoom.name}</h3>
                <p>
                  {liveRoom.type ? `${liveRoom.type} · ` : ''}
                  Recommended for your group of {guestSelection.adults + guestSelection.children}{' '}
                  {guestSelection.adults + guestSelection.children === 1 ? 'guest' : 'guests'}
                </p>
              </div>
              <span className="sd-live-pill">
                <span className="sd-live-dot" aria-hidden="true" />
                Live rate
              </span>
            </div>

            <div className="sd-room-meta-row">
              {liveRoom.bedOptions.length > 0 && (
                <RoomMeta icon={<BedDouble size={15} aria-hidden="true" />}>
                  {liveRoom.bedOptions.join(' · ')}
                </RoomMeta>
              )}
              {liveRoom.size && (
                <RoomMeta icon={<Maximize2 size={15} aria-hidden="true" />}>
                  {formatRoomSize(liveRoom.size)}
                </RoomMeta>
              )}
              <RoomMeta icon={<Users size={15} aria-hidden="true" />}>
                {guestSelection.rooms} {guestSelection.rooms === 1 ? 'room' : 'rooms'}
              </RoomMeta>
            </div>

            <div className="sd-room-perks">
              {rate.mealPlan && (
                <span className="sd-room-perk">
                  <Check size={14} aria-hidden="true" />
                  {rate.mealPlan}
                </span>
              )}
              {rate.freeCancellation && (
                <span className="sd-room-perk">
                  <Check size={14} aria-hidden="true" />
                  Free cancellation
                  {rate.freeCancellationUntil
                    ? ` until ${formatBookingDate(rate.freeCancellationUntil)}`
                    : ''}
                </span>
              )}
              {rate.noPrepayment && (
                <span className="sd-room-perk">
                  <Check size={14} aria-hidden="true" />
                  No prepayment needed
                </span>
              )}
              {rate.availability && (
                <span className="sd-room-perk sd-room-perk--warn">
                  <AlertCircle size={14} aria-hidden="true" />
                  {rate.availability}
                </span>
              )}
              {rate.deals.map((deal) => (
                <span className="sd-room-perk sd-room-perk--deal" key={deal}>
                  <Tag size={14} aria-hidden="true" />
                  {deal}
                </span>
              ))}
            </div>

            <div className="sd-room-links">
              {rate.bookingUrl && (
                <a
                  className="sd-text-link"
                  href={rate.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  See all room types and photos on Booking.com
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
              <span className="sd-fine-note">
                Booking.com returns its best available room for these dates and guests.
              </span>
            </div>
          </div>

          <div className="sd-room-price">
            <div className="sd-room-price-label">From</div>
            <div className="sd-room-nightly">
              {rate.nightlyUsd !== null ? <FormattedPrice usdPrice={rate.nightlyUsd} /> : '—'}
              <small>/ night</small>
            </div>
            {rate.oldPriceUsd !== null && (
              <div className="sd-room-old-price">
                <s><FormattedPrice usdPrice={rate.oldPriceUsd} /></s>
              </div>
            )}
            {rate.totalUsd !== null && rate.nights > 0 && (
              <div className="sd-room-total">
                {rate.nights} {rate.nights === 1 ? 'night' : 'nights'} ·{' '}
                <b><FormattedPrice usdPrice={rate.totalUsd} /></b>
              </div>
            )}
            {rate.taxesUsd !== null && (
              <div className="sd-room-taxes">
                + <FormattedPrice usdPrice={rate.taxesUsd} /> taxes and fees
              </div>
            )}
            <button
              type="button"
              className={`sd-room-select${selectedRoomName === liveRoom.name ? ' is-selected' : ''}`}
              onClick={() => onSelectRoom(liveRoom.name)}
            >
              {selectedRoomName === liveRoom.name ? 'Selected' : 'Select room'}
            </button>
            <span className="sd-fine-note">Final rate confirmed by the property.</span>
          </div>
        </article>
      ) : (
        <div className={`sd-room-fallback${soldOut ? ' is-sold-out' : ''}`}>
          <div className="sd-room-fallback-icon" aria-hidden="true">
            {soldOut ? <AlertCircle size={22} /> : <BedDouble size={22} />}
          </div>
          <div className="sd-room-fallback-copy">
            <h3>
              {soldOut
                ? (liveApiStay ? 'No Travio availability for these dates' : 'No availability on Booking.com for these dates')
                : loading
                  ? (liveApiStay ? 'Checking Travio Ghana availability…' : 'Checking live Booking.com rates…')
                  : liveApiStay
                    ? 'Room details confirmed by the property'
                    : 'Live room details are temporarily unavailable'}
            </h3>
            <p>
              {soldOut
                ? (liveApiStay
                    ? 'Try different dates or contact the property.'
                    : 'Try different dates, or view the full listing on Booking.com for other room options.')
                : loading
                  ? (liveApiStay
                      ? 'The property content and Travio Ghana rate are shown while availability is confirmed.'
                      : 'The property content and indicative price are shown while we fetch the live rate.')
                  : liveApiStay
                    ? 'The page is showing the Travio Ghana rate. The property confirms the exact room and final rate before payment.'
                    : 'The page is showing its indicative Travio rate. The property confirms the exact room and final rate before payment.'}
            </p>
            {!soldOut && rate.nightlyUsd !== null && (
              <p className="sd-room-fallback-price">
                Indicative from <b><FormattedPrice usdPrice={rate.nightlyUsd} /></b> per night
              </p>
            )}
            <div className="sd-room-fallback-actions">
              {rate.bookingUrl && (
                <a
                  className="sd-text-link"
                  href={rate.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View all rooms on Booking.com
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
              <button type="button" className="sd-inline-button" onClick={onRefresh} disabled={isFetching}>
                {isFetching ? 'Checking…' : 'Check again'}
              </button>
            </div>
            <p className="sd-fine-note">
              {hasLiveProperty
                ? 'Live Booking.com data is updated for your dates.'
                : rating.count > 0
                  ? `Travio guest score ${rating.value.toFixed(1)}/${rating.scale === 10 ? 10 : 5} · ${getStayRatingLabel(rating.value, rating.scale)}`
                  : 'New property · no guest score yet'}
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
