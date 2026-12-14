import type { ReactNode } from 'react'
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  Users,
} from 'lucide-react'
import type { DateRange } from 'react-day-picker'
import FacilityIcon from '../../components/FacilityIcon'
import FormattedPrice from '../../components/FormattedPrice'
import type { GuestSelection } from '../../components/StayGuestPicker'
import type { StayRoom } from '../../data/stays'
import type { StayAvailabilityState } from '../../hooks/useStayAvailability'
import { formatRoomSize } from '../../lib/stayDetail'
import { policyLabel } from '../../lib/staysFormat'
import './StayAvailability.css'

interface StayAvailabilityProps {
  rooms?: StayRoom[]
  propertyFeatures?: string[]
  availability: StayAvailabilityState
  dateRange: DateRange | undefined
  guestSelection: GuestSelection | null
  guestSummary: string
  selectedRoomId: string
  selectedPlanId: string
  onSelectRoom: (roomId: string, planId: string) => void
  onBookRoom?: (roomId: string, planId: string) => void
  checkoutEnabled: boolean
  onOpenBooking?: () => void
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

function roomSizeLabel(size: StayRoom['size']): string {
  const value = String(size ?? '').trim()
  if (!value) return ''
  if (/^\d+(?:\.\d+)?$/.test(value)) return `${value} m²`
  return formatRoomSize(value)
}

/**
 * Room features shown inside every room card: explicit room amenities plus
 * the room facts the builder already publishes, then shared property features.
 */
function roomFeatures(room: StayRoom | undefined, propertyFeatures: string[]): string[] {
  const seen = new Set<string>()
  const features: string[] = []
  const add = (value: unknown) => {
    const text = String(value ?? '').trim()
    if (!text) return
    const key = text.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    features.push(text)
  }

  if (room) {
    for (const amenity of room.amenities || []) add(amenity)
    if (room.bathroom) add(`${room.bathroom} bathroom`)
    if (room.beds) add(room.beds)
    const size = roomSizeLabel(room.size)
    if (size) add(size)
    if (room.meal) add(room.meal)
  }
  for (const feature of propertyFeatures || []) add(feature)

  return features
}

function RoomFeatureStrip({
  room,
  propertyFeatures,
}: {
  room: StayRoom | undefined
  propertyFeatures: string[]
}) {
  const features = roomFeatures(room, propertyFeatures)
  if (features.length === 0) return null
  return (
    <div className="sd-room-features" aria-label="Room features">
      {features.map((feature) => (
        <span className="sd-room-feature" key={feature}>
          <FacilityIcon label={feature} size={13} />
          {feature}
        </span>
      ))}
    </div>
  )
}

function RoomAvailabilitySkeleton() {
  return (
    <div className="sd-room-skeletons" role="status" aria-live="polite">
      <span className="sd-sr-only">Checking live room availability…</span>
      {[0, 1].map((index) => (
        <div className="sd-room-card sd-room-skeleton" key={index} aria-hidden="true">
          <div className="sd-room-skeleton-head">
            <div className="sd-skeleton-lines">
              <span className="sd-skeleton-block sd-skeleton-title" />
              <span className="sd-skeleton-block sd-skeleton-subtitle" />
            </div>
            <span className="sd-skeleton-block sd-skeleton-pill" />
          </div>
          <div className="sd-skeleton-meta">
            <span className="sd-skeleton-block sd-skeleton-chip-sm" />
          </div>
          <div className="sd-skeleton-features">
            {[0, 1, 2, 3].map((chip) => (
              <span className="sd-skeleton-block sd-skeleton-chip" key={chip} />
            ))}
          </div>
          <div className="sd-room-skeleton-plan">
            <div className="sd-skeleton-lines">
              <span className="sd-skeleton-block sd-skeleton-plan-title" />
              <span className="sd-skeleton-block sd-skeleton-plan-sub" />
            </div>
            <div className="sd-skeleton-price">
              <span className="sd-skeleton-block sd-skeleton-price-main" />
              <span className="sd-skeleton-block sd-skeleton-price-sub" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function RoomDirectory({
  rooms,
  propertyFeatures,
}: {
  rooms: StayRoom[]
  propertyFeatures: string[]
}) {
  if (rooms.length === 0) return null
  return (
    <div className="sd-room-directory">
      {rooms.map((room) => {
        const nightly = Number(room.ratePlans?.[0]?.priceUsd ?? room.priceUsd ?? 0)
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
            <RoomFeatureStrip room={room} propertyFeatures={propertyFeatures} />
          </article>
        )
      })}
    </div>
  )
}

/**
 * Live Travio availability section.
 *
 * Rendered for `source === 'live-api'` properties only. Dates and guests are
 * controlled by the booking widget; this section only displays live rooms and
 * rate plans for that selection.
 */
export default function StayAvailability({
  rooms = [],
  propertyFeatures = [],
  availability,
  dateRange,
  guestSelection,
  guestSummary,
  selectedRoomId,
  selectedPlanId,
  onSelectRoom,
  onBookRoom,
  checkoutEnabled,
  onOpenBooking,
}: StayAvailabilityProps) {
  const hasDates = Boolean(dateRange?.from && dateRange?.to)
  const hasSelection = hasDates && guestSelection !== null
  const nights = availability.data?.nights ?? 0
  const roomCount = availability.rooms.length
  const availableCount = availability.availableRooms.length

  let subtitle = 'Choose your dates and guests in the booking panel to see live room availability and prices.'
  if (rooms.length === 0) {
    subtitle = 'Room types for this property will appear here once they are published.'
  } else if (!checkoutEnabled) {
    subtitle = 'Live room availability and online booking are temporarily unavailable for this property.'
  } else if (!hasSelection) {
    subtitle = hasDates
      ? 'Complete your rooms and guests in the booking panel to see live room availability.'
      : 'Choose your dates and guests in the booking panel to see live room availability and prices.'
  } else if (availability.isChecking && !availability.data) {
    subtitle = 'Checking live availability for your dates…'
  } else if (availability.isError) {
    subtitle = 'We could not load live availability. Try again or choose different dates in the booking panel.'
  } else if (availability.data) {
    subtitle = availableCount === 0
      ? `No rooms are available for ${nights} ${nights === 1 ? 'night' : 'nights'} · ${guestSummary}`
      : `${availableCount} of ${roomCount} room ${roomCount === 1 ? 'type' : 'types'} available for ${nights} ${nights === 1 ? 'night' : 'nights'} · ${guestSummary}`
  }

  return (
    <section
      className="sd-availability"
      id="stay-availability"
      aria-labelledby="stay-availability-title"
      aria-busy={hasSelection && availability.isChecking ? true : undefined}
    >
      <div className="sd-section-heading-row">
        <div>
          <h2 id="stay-availability-title">Availability</h2>
          <p className="sd-section-subtitle">{subtitle}</p>
        </div>
        {hasSelection && onOpenBooking && checkoutEnabled && (
          <button
            type="button"
            className="sd-inline-button sd-edit-booking"
            onClick={onOpenBooking}
          >
            Change in booking panel
          </button>
        )}
      </div>

      {!hasSelection ? (
        <>
          <div className="sd-room-fallback sd-room-fallback--empty">
            <div className="sd-room-fallback-icon" aria-hidden="true">
              <CalendarDays size={22} />
            </div>
            <div className="sd-room-fallback-copy">
              <h3>
                {hasDates
                  ? 'Add rooms and guests in the booking panel'
                  : 'Choose dates and guests in the booking panel'}
              </h3>
              <p>
                Use the booking panel to select your check-in, check-out and guests.
                Live room availability updates here automatically.
              </p>
              {onOpenBooking && (
                <div className="sd-room-fallback-actions">
                  <button type="button" className="sd-inline-button" onClick={onOpenBooking}>
                    Go to booking panel
                  </button>
                </div>
              )}
            </div>
          </div>
          <RoomDirectory rooms={rooms} propertyFeatures={propertyFeatures} />
        </>
      ) : !checkoutEnabled ? (
        <RoomDirectory rooms={rooms} propertyFeatures={propertyFeatures} />
      ) : availability.isChecking && !availability.data ? (
        <RoomAvailabilitySkeleton />
      ) : availability.isError ? (
        <div className="sd-room-fallback is-sold-out">
          <div className="sd-room-fallback-icon" aria-hidden="true">
            <AlertCircle size={22} />
          </div>
          <div className="sd-room-fallback-copy">
            <h3>Live availability is temporarily unavailable</h3>
            <p>Try again in a moment or choose different dates in the booking panel.</p>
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
                <p>Try different dates or adjust your rooms and guests in the booking panel.</p>
              </div>
            </div>
          )}

          <div className="sd-room-list">
            {availability.rooms.map((room) => {
              const meta = rooms.find((item) => item.id === room.id)
              const availablePlans = room.ratePlans.filter((plan) => plan.available)
              const isAvailable = room.available && availablePlans.length > 0
              const unavailableReason = room.ratePlans.find((plan) => !plan.available && plan.reason)?.reason
              const roomSelected = selectedRoomId === room.id
              const selectedPlanForRoom = roomSelected
                ? availablePlans.find((plan) => (plan.ratePlanId || '') === selectedPlanId)
                  || availablePlans[0]
                : availablePlans[0]
              const bookPlanId = selectedPlanForRoom?.ratePlanId || ''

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
                    <RoomMeta icon={<Users size={15} aria-hidden="true" />}>
                      {guestSelection?.rooms ?? 1} {(guestSelection?.rooms ?? 1) === 1 ? 'room' : 'rooms'} requested
                    </RoomMeta>
                  </div>

                  <RoomFeatureStrip room={meta} propertyFeatures={propertyFeatures} />

                  {isAvailable ? (
                    <>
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
                      {checkoutEnabled && onBookRoom && availablePlans.length > 0 && (
                        <button
                          type="button"
                          className={`sd-room-book-btn${roomSelected ? ' is-selected' : ''}`}
                          onClick={() => onBookRoom(room.id, bookPlanId)}
                        >
                          {roomSelected ? 'Continue to booking' : 'Book this room'}
                          <ArrowRight size={16} aria-hidden="true" />
                        </button>
                      )}
                    </>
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
              <p>Select dates and guests in the booking panel to check live availability.</p>
            </div>
          </div>
          <RoomDirectory rooms={rooms} propertyFeatures={propertyFeatures} />
        </>
      )}
    </section>
  )
}
