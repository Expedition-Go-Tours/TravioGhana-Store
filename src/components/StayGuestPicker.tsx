import { useState } from 'react'
import { Minus, Plus, Users } from 'lucide-react'

import { Button } from './ui/button'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import './StayGuestPicker.css'

export interface GuestSelection {
  adults: number
  children: number
  rooms: number
}

export function guestSummaryLabel({ adults, children, rooms }: GuestSelection): string {
  const guests = adults + children
  return `${rooms} ${rooms === 1 ? 'room' : 'rooms'} · ${guests} ${
    guests === 1 ? 'guest' : 'guests'
  }`
}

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
}

/**
 * Stays passenger picker: Adults, Children and Rooms steppers in the Radix
 * popover shell.
 */
export default function StayGuestPicker({ value, onChange, summary }: StayGuestPickerProps) {
  const [open, setOpen] = useState(false)
  const update = (patch: Partial<GuestSelection>) => onChange({ ...value, ...patch })

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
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
      </PopoverTrigger>

      <PopoverContent
        className="stay-guest-picker w-[380px] max-w-[calc(100vw-32px)] p-0"
        align="end"
        sideOffset={10}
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
          <Stepper
            label="Rooms"
            value={value.rooms}
            min={1}
            max={8}
            onChange={(rooms) => update({ rooms })}
          />

          <Button
            type="button"
            variant="outline"
            className="stay-guest-picker__done"
            onClick={() => setOpen(false)}
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
