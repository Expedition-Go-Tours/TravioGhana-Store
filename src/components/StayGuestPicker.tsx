import { useState } from 'react'
import { ChevronDown, Minus, Plus, Users } from 'lucide-react'

import { Button } from './ui/button'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import './StayGuestPicker.css'

export interface GuestSelection {
  adults: number
  children: number
  /** Ages at check-out. Required by Booking.com when children are present. */
  childAges: number[]
  rooms: number
}

/** Starting point when an empty picker is opened for the first time. */
export const DEFAULT_GUEST_SELECTION: GuestSelection = {
  adults: 2,
  children: 0,
  childAges: [],
  rooms: 1,
}

export function guestSummaryLabel({ adults, children, rooms }: GuestSelection): string {
  const guests = adults + children
  return `${rooms} ${rooms === 1 ? 'room' : 'rooms'} · ${guests} ${
    guests === 1 ? 'guest' : 'guests'
  }`
}

const CHILD_AGES = Array.from({ length: 18 }, (_, age) => age)

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <div className="stay-guest-picker__row">
      <span className="stay-guest-picker__row-label">{label}</span>
      <div className="stay-guest-picker__stepper" role="group" aria-label={label}>
        <button
          type="button"
          className="stay-guest-picker__step"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
        >
          <Minus size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <span className="stay-guest-picker__count" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          className="stay-guest-picker__step"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
        >
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

interface StayGuestPickerProps {
  value: GuestSelection
  onChange: (value: GuestSelection) => void
  summary: string
  /** Search-bar field (default) or a compact booking-card trigger. */
  variant?: 'search' | 'booking'
}

/**
 * Stays passenger picker: Adults, Children and Rooms steppers in the Radix
 * popover shell.
 */
function ChildAgeSelect({
  index,
  value,
  onChange,
}: {
  index: number
  value: number
  onChange: (age: number) => void
}) {
  return (
    <label className="stay-guest-picker__age">
      <span className="stay-guest-picker__age-label">Child {index + 1}</span>
      <select
        className="stay-guest-picker__age-select"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={`Age of child ${index + 1} at check-out`}
      >
        {CHILD_AGES.map((age) => (
          <option key={age} value={age}>
            {age === 0 ? 'Under 1' : `${age} years`}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function StayGuestPicker({
  value,
  onChange,
  summary,
  variant = 'search',
}: StayGuestPickerProps) {
  const [open, setOpen] = useState(false)

  const update = (patch: Partial<GuestSelection>) => {
    const next: GuestSelection = { ...value, ...patch }

    if (patch.children !== undefined) {
      if (patch.children > value.children) {
        next.childAges = [
          ...value.childAges,
          ...Array.from({ length: patch.children - value.children }, () => 8),
        ]
      } else {
        next.childAges = value.childAges.slice(0, patch.children)
      }
    }

    // Booking.com requires one room per adult at minimum (rooms <= adults).
    if (next.rooms > next.adults) next.rooms = next.adults

    onChange(next)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {variant === 'booking' ? (
          <button
            type="button"
            className="td-book-input td-book-picker-trigger td-book-guest-trigger"
            aria-label="Rooms & guests"
          >
            <Users size={16} strokeWidth={2} aria-hidden="true" />
            <span>{summary}</span>
            <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="stays-search__field stays-search__field--guests"
            aria-label="Rooms & guests"
          >
            <Users size={20} strokeWidth={1.9} className="stays-search__icon" aria-hidden="true" />
            <span className="stays-search__copy">
              <span className="stays-search__label">Rooms &amp; guests</span>
              <span className="stays-search__value">{summary}</span>
            </span>
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        className={`stay-guest-picker max-w-[calc(100vw-32px)] p-0 ${
          variant === 'booking' ? 'stay-guest-picker--booking' : 'w-[380px]'
        }`}
        align={variant === 'booking' ? 'start' : 'center'}
        sideOffset={10}
        collisionPadding={16}
      >
        <div className="stay-guest-picker__inner">
          <Stepper
            label="Adults"
            value={value.adults}
            min={1}
            max={16}
            onChange={(adults) => update({ adults })}
          />
          <Stepper
            label="Children"
            value={value.children}
            min={0}
            max={8}
            onChange={(children) => update({ children })}
          />
          {value.children > 0 && (
            <div className="stay-guest-picker__ages">
              <span className="stay-guest-picker__ages-title">Child ages at check-out</span>
              <div className="stay-guest-picker__age-list">
                {value.childAges.map((age, index) => (
                  <ChildAgeSelect
                    key={`child-${index}`}
                    index={index}
                    value={age}
                    onChange={(nextAge) => {
                      const childAges = [...value.childAges]
                      childAges[index] = nextAge
                      update({ childAges })
                    }}
                  />
                ))}
              </div>
            </div>
          )}
          <Stepper
            label="Rooms"
            value={value.rooms}
            min={1}
            max={Math.min(8, value.adults)}
            onChange={(rooms) => update({ rooms })}
          />

          <Button
            type="button"
            variant="outline"
            className="stay-guest-picker__done"
            onClick={() => {
              // Commit the current/default values so closing an empty picker
              // with Done is a real selection, not a silent no-op.
              onChange(value)
              setOpen(false)
            }}
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
