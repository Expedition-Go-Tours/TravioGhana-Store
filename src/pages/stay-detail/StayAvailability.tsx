import type { ReactNode } from 'react'
import {
  AlertCircle,
  BedDouble,
  CalendarDays,
  Check,
  Maximize2,
  RefreshCw,
  Users,
} from 'lucide-react'
import type { DateRange } from 'react-day-picker'
import FormattedPrice from '../../components/FormattedPrice'
import StayDateRangePicker from '../../components/StayDateRangePicker'
import StayGuestPicker, {
  DEFAULT_GUEST_SELECTION,
  type GuestSelection,
} from '../../components/StayGuestPicker'
import type { StayRoom } from '../../data/stays'
import type { StayAvailabilityState } from '../../hooks/useStayAvailability'
import type { ApiCalendarDay } from '../../lib/staysApi'
import type { CalendarAvailabilityWindow } from '../../lib/stayCalendar'
import { formatRoomSize } from '../../lib/stayDetail'
import { policyLabel } from '../../lib/staysFormat'
import './StayAvailability.css'

interface StayAvailabilityProps {
  rooms?: StayRoom[]
  availability: StayAvailabilityState
  dateRange: DateRange | undefined
  onDateChange: (range: DateRange | undefined) => void
  guestSelection: GuestSelection | null
  onGuestChange: (value: GuestSelection) => void
  minDate: Date
  guestSummary: string
  selectedRoomId: string
  selectedPlanId: string
  onSelectRoom: (roomId: string, planId: string) => void
  checkoutEnabled: boolean
  calendarAvailability?: Record<string, ApiCalendarDay>
  calendarAvailabilityLoading?: boolean
  calendarAvailabilityError?: boolean
  onCalendarVisibleRangeChange?: (range: CalendarAvailabilityWindow) => void
}

function RoomMeta({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="sd-room-meta">
      {icon}
      {children}
    </span>
  )
}

function sleepsLabel(room: StayRoom | undefined): string | null {
  if (!room) return null
  const total = Math.max(1, Number(room.adults) || 1) + Math.max(0, Number(room.children) || 0)
  return `Sleeps up to ${total} guest${total === 1 ? '' : 's'}`
}

function RoomDirectory({ rooms }: { rooms: StayRoom[] }) {
  if (rooms.length === 0) return null
  return (
    <div className="sd-room-directory">
      {rooms.map((room) => {
        const nightly = Number(room.ratePlans?.[0]?.priceUsd ?? room.priceUsd ?? 0)
        const size = room.size != null ? formatRoomSize(String(room.size)) : ''
        return (
          <article className="sd-room-directory-card" key={room.id}>
            <div className="sd-room-directory-head">
              <div>
                <h3>{room.name}</h3>
                {sleepsLabel(room) && <p>{sleepsLabel(room)}</p>}
              </div>
              {nightly > 0 && (
                <div className="sd-room-directory-price">
                  <small>From</small>
                  <b><FormattedPrice usdPrice={nightly} /></b>
                  <span>/ night</span>
                </div>
              )}
            </div>
            <div className="sd-room-meta-row">
              {room.beds && (
                <RoomMeta icon={<BedDouble size={15} aria-hidden="true" />}>
                  {room.beds}
                </RoomMeta>
              )}
              {size && (
                <RoomMeta icon={<Maximize2 size={15} aria-hidden="true" />}>
                  {size}
                </RoomMeta>
              )}
              {room.meal && (
                <RoomMeta icon={<Check size={15} aria-hidden="true" />}>
                  {room.meal}
                </RoomMeta>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}

/**
 * Live Travio availability section.
 *
 * Rendered for `source === 'live-api'` properties only. Reference/Booking.com
 * stays keep their existing Booking.com rate panel and never use this block.
 */
export default function StayAvailability({
  rooms = [],
  availability,
  dateRange,
  onDateChange,
  guestSelection,
  onGuestChange,
  minDate,
  guestSummary,
  selectedRoomId,
  selectedPlanId,
  onSelectRoom,
  checkoutEnabled,
  calendarAvailability,
  calendarAvailabilityLoading,
  calendarAvailabilityError,
  onCalendarVisibleRangeChange,
}: StayAvailabilityProps) {
  const pickerValue = guestSelection ?? DEFAULT_GUEST_SELECTION
  const hasDates = Boolean(dateRange?.from && dateRange?.to)
  const hasSelection = hasDates && guestSelection !== null
  const nights = availability.data?.nights ?? 0
  const roomCount = availability.rooms.length
  const availableCount = availability.availableRooms.length

  let subtitle = 'Choose your dates and guests to see live room availability and prices.'
  if (rooms.length === 0) {
    subtitle = 'Room types for this property will appear here once they are published.'
  } else if (!checkoutEnabled) {
    subtitle = 'Live room availability and online booking are temporarily unavailable for this property.'
  } else if (hasSelection) {
    if (availability.isChecking && !availability.data) {
      subtitle = 'Checking live availability for your dates…'
    } else if (availability.isError) {
      subtitle = 'We could not load live availability. Try again or choose different dates.'
    } else if (availability.data) {
      subtitle = availableCount === 0
        ? `No rooms are available for ${nights} ${nights === 1 ? 'night' : 'nights'} · ${guestSummary}`
        : `${availableCount} of ${roomCount} room ${roomCount === 1 ? 'type' : 'types'} available for ${nights} ${nights === 1 ? 'night' : 'nights'} · ${guestSummary}`
    }
  }

  return (
    <section className="sd-availability" id="stay-availability" aria-labelledby="stay-availability-title">
      <div className="sd-section-heading-row">
        <div>
          <h2 id="stay-availability-title">Availability</h2>
          <p className="sd-section-subtitle">{subtitle}</p>
        </div>
        {hasSelection && checkoutEnabled && (
          <button
            type="button"
            className={`sd-availability-refresh${availability.isChecking ? ' is-busy' : ''}`}
            onClick={availability.refetch}
            disabled={availability.isChecking}
            aria-label="Refresh live availability"
          >
            <RefreshCw size={16} aria-hidden="true" />
            {availability.isChecking ? 'Checking…' : 'Refresh'}
          </button>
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
            availability={calendarAvailability}
            availabilityLoading={calendarAvailabilityLoading}
            availabilityError={calendarAvailabilityError}
            onVisibleRangeChange={onCalendarVisibleRangeChange}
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
      </div>

      {!hasSelection ? (
        <>
          <div className="sd-room-fallback sd-room-fallback--empty">
            <div className="sd-room-fallback-icon" aria-hidden="true">
              <CalendarDays size={22} />
            </div>
            <div className="sd-room-fallback-copy">
              <h3>Select your stay dates</h3>
              <p>
                {hasDates
                  ? 'Add your rooms and guests to see which rooms are available for your stay.'
                  : 'Choose check-in and check-out dates to see live room availability and prices.'}
              </p>
            </div>
          </div>
          <RoomDirectory rooms={rooms} />
        </>
      ) : !checkoutEnabled ? (
        <RoomDirectory rooms={rooms} />
      ) : availability.isChecking && !availability.data ? (
        <div className="sd-room-fallback" role="status">
          <div className="sd-room-fallback-icon" aria-hidden="true">
            <BedDouble size={22} />
          </div>
          <div className="sd-room-fallback-copy">
            <h3>Checking live availability…</h3>
            <p>We are checking the property&apos;s live room inventory for your dates.</p>
          </div>
        </div>
      ) : availability.isError ? (
        <div className="sd-room-fallback is-sold-out">
          <div className="sd-room-fallback-icon" aria-hidden="true">
            <AlertCircle size={22} />
          </div>
          <div className="sd-room-fallback-copy">
            <h3>Live availability is temporarily unavailable</h3>
            <p>Try again in a moment or choose different dates.</p>
            <div className="sd-room-fallback-actions">
              <button
                type="button"
                className="sd-inline-button"
                onClick={availability.refetch}
                disabled={availability.isChecking}
              >
                {availability.isChecking ? 'Checking…' : 'Try again'}
              </button>
            </div>
          </div>
        </div>
      ) : availability.data ? (
        <>
          {availableCount === 0 && (
            <div className="sd-room-fallback is-sold-out">
              <div className="sd-room-fallback-icon" aria-hidden="true">
                <AlertCircle size={22} />
              </div>
              <div className="sd-room-fallback-copy">
                <h3>No rooms available for these dates</h3>
                <p>Try different dates or adjust your rooms and guests.</p>
              </div>
            </div>
          )}

          <div className="sd-room-list">
            {availability.rooms.map((room) => {
              const meta = rooms.find((item) => item.id === room.id)
              const availablePlans = room.ratePlans.filter((plan) => plan.available)
              const isAvailable = room.available && availablePlans.length > 0
              const unavailableReason = room.ratePlans.find((plan) => !plan.available && plan.reason)?.reason
              const size = meta?.size != null ? formatRoomSize(String(meta.size)) : ''

              return (
                <article
                  className={`sd-room-card${isAvailable ? '' : ' is-unavailable'}`}
                  key={room.id}
                >
                  <div className="sd-room-heading">
                    <div>
                      <h3>{meta?.name || room.name}</h3>
                      <p>
                        {meta?.kind && meta.kind !== meta.name ? `${meta.kind} · ` : ''}
                        {sleepsLabel(meta) || `Sleeps up to ${Number(room.adults || 1) + Number(room.children || 0)}`}
                      </p>
                    </div>
                    <span className={`sd-live-pill${isAvailable ? '' : ' sd-live-pill--off'}`}>
                      <span className="sd-live-dot" aria-hidden="true" />
                      {isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  <div className="sd-room-meta-row">
                    {meta?.beds && (
                      <RoomMeta icon={<BedDouble size={15} aria-hidden="true" />}>
                        {meta.beds}
                      </RoomMeta>
                    )}
                    {size && (
                      <RoomMeta icon={<Maximize2 size={15} aria-hidden="true" />}>
                        {size}
                      </RoomMeta>
                    )}
                    <RoomMeta icon={<Users size={15} aria-hidden="true" />}>
                      {guestSelection!.rooms} {guestSelection!.rooms === 1 ? 'room' : 'rooms'} requested
                    </RoomMeta>
                    {meta?.meal && (
                      <RoomMeta icon={<Check size={15} aria-hidden="true" />}>
                        {meta.meal}
                      </RoomMeta>
                    )}
                  </div>

                  {isAvailable ? (
                    <div className="sd-room-plans">
                      {availablePlans.map((plan) => {
                        const planId = plan.ratePlanId || ''
                        const selected = selectedRoomId === room.id && selectedPlanId === planId
                        const amount = Number(plan.amount ?? 0)
                        return (
                          <button
                            key={`${room.id}:${planId || 'standard'}`}
                            type="button"
                            className={`sd-plan-option${selected ? ' is-selected' : ''}`}
                            onClick={() => onSelectRoom(room.id, planId)}
                            aria-pressed={selected}
                          >
                            <span className="sd-plan-option-main">
                              <span className="sd-plan-option-name">
                                {plan.ratePlanName || 'Standard rate'}
                              </span>
                              <span className="sd-plan-option-policy">
                                {policyLabel(plan.cancellationPolicy)}
                              </span>
                            </span>
                            <span className="sd-plan-option-price">
                              <b><FormattedPrice usdPrice={amount} /></b>
                              <small>
                                total · {nights} {nights === 1 ? 'night' : 'nights'}
                              </small>
                            </span>
                            {selected && (
                              <span className="sd-plan-option-check" aria-hidden="true">
                                <Check size={14} />
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="sd-room-unavailable-note">
                      No availability for these dates{unavailableReason ? ` · ${unavailableReason}` : ''}.
                    </p>
                  )}
                </article>
              )
            })}
          </div>
        </>
      ) : (
        <>
          <div className="sd-room-fallback">
            <div className="sd-room-fallback-icon" aria-hidden="true">
              <BedDouble size={22} />
            </div>
            <div className="sd-room-fallback-copy">
              <h3>Room details</h3>
              <p>Select dates and guests to check live availability.</p>
            </div>
          </div>
          <RoomDirectory rooms={rooms} />
        </>
      )}
    </section>
  )
}
