import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import type { DateRange } from 'react-day-picker'

import useMediaQuery from '../hooks/useMediaQuery'
import { Calendar } from './ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import './StayDateRangePicker.css'

function parseDay(value: string | null): Date | undefined {
  if (!value) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? undefined : date
}

function rangeLabel(range: DateRange | undefined): string {
  const from = range?.from ? format(range.from, 'EEE, MMM d') : ''
  const to = range?.to ? format(range.to, 'EEE, MMM d') : ''
  if (from && to) return `${from} — ${to}`
  return from || 'Select dates'
}

interface StayDateRangePickerProps {
  range: DateRange | undefined
  onChange: (range: DateRange | undefined) => void
  minDate: Date
  /** Search-bar field (default) or a compact booking-card trigger. */
  variant?: 'search' | 'booking'
}

/**
 * Single stays date field backed by a Radix popover and a two-month range
 * calendar. Dragging from one day to another selects the whole range.
 */
export default function StayDateRangePicker({
  range,
  onChange,
  minDate,
  variant = 'search',
}: StayDateRangePickerProps) {
  const [open, setOpen] = useState(false)
  const isMobile = useMediaQuery('(max-width: 768px)')
  const dragRef = useRef<{ active: boolean; start: Date | null; moved: boolean }>({
    active: false,
    start: null,
    moved: false,
  })
  const suppressClickRef = useRef(false)

  const resetDrag = () => {
    dragRef.current = { active: false, start: null, moved: false }
    document.body.style.userSelect = ''
  }

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-day]')
    if (!cell || cell.getAttribute('data-disabled') === 'true') return
    const day = parseDay(cell.getAttribute('data-day'))
    if (!day) return
    dragRef.current = { active: true, start: day, moved: false }
    document.body.style.userSelect = 'none'
  }

  const handleDayMouseEnter = (day: Date) => {
    const drag = dragRef.current
    if (!drag.active || !drag.start) return
    if (day.getTime() === drag.start.getTime()) return

    const from = drag.start < day ? drag.start : day
    const to = drag.start < day ? day : drag.start
    drag.moved = true
    onChange({ from, to })
  }

  const handleSelect = (next: DateRange | undefined) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    onChange(next)
    if (next?.from && next?.to) setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const finishDrag = () => {
      const drag = dragRef.current
      if (!drag.active) return
      const moved = drag.moved
      resetDrag()
      if (moved) {
        // The pointer release still emits a click on the final day; don't let
        // it collapse the dragged range back to a single-day selection.
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
        setOpen(false)
      }
    }
    document.addEventListener('mouseup', finishDrag)
    return () => document.removeEventListener('mouseup', finishDrag)
  }, [open])

  useEffect(() => () => resetDrag(), [])

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) resetDrag()
      }}
    >
      <PopoverTrigger asChild>
        {variant === 'booking' ? (
          <button
            type="button"
            className="td-book-input td-book-picker-trigger"
            aria-label="Select dates"
          >
            <CalendarDays size={16} strokeWidth={2} aria-hidden="true" />
            <span>{rangeLabel(range)}</span>
          </button>
        ) : (
          <button
            type="button"
            className="stays-search__field stays-search__field--dates"
            aria-label="Select dates"
          >
            <CalendarDays
              size={20}
              strokeWidth={1.9}
              className="stays-search__icon"
              aria-hidden="true"
            />
            <span className="stays-search__copy">
              <span className="stays-search__label">Select dates</span>
              <span className="stays-search__value">{rangeLabel(range)}</span>
            </span>
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        className={`stay-range-picker p-0 ${
          isMobile
            ? 'w-[calc(100vw-32px)] max-w-[380px]'
            : 'w-auto max-w-[calc(100vw-32px)]'
        }`}
        align={isMobile ? 'center' : variant === 'booking' ? 'end' : 'start'}
        sideOffset={10}
        collisionPadding={16}
      >
        <div
          className="stay-range-picker__calendar"
          onMouseDown={handleMouseDown}
          role="presentation"
        >
          <Calendar
            mode="range"
            selected={range}
            onSelect={handleSelect}
            onDayMouseEnter={handleDayMouseEnter}
            numberOfMonths={isMobile ? 1 : 2}
            defaultMonth={range?.from ?? minDate}
            disabled={{ before: minDate }}
            autoFocus
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
