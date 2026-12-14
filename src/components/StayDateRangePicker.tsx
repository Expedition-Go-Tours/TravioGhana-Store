import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import type { DateRange, DayButtonProps } from 'react-day-picker'

import useMediaQuery from '../hooks/useMediaQuery'
import type { ApiCalendarDay } from '../lib/staysApi'
import {
  calendarAvailabilityWindow,
  calendarDayStatusDescription,
  calendarDayStatusLabel,
  localIsoDay,
  validateAvailabilityRange,
  type CalendarAvailabilityWindow,
} from '../lib/stayCalendar'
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
  /** Per-date availability keyed by YYYY-MM-DD. Omitted for reference stays/search. */
  availability?: Record<string, ApiCalendarDay>
  availabilityLoading?: boolean
  availabilityError?: boolean
  onVisibleRangeChange?: (range: CalendarAvailabilityWindow) => void
}

/**
 * Single stays date field backed by a Radix popover and a two-month range
 * calendar. Dragging from one day to another selects the whole range.
 *
 * When `availability` is supplied (live property detail only), each day cell
 * shows the live room count/status and range selection is validated night by
 * night before it is applied.
 */
export default function StayDateRangePicker({
  range,
  onChange,
  minDate,
  variant = 'search',
  availability,
  availabilityLoading = false,
  availabilityError = false,
  onVisibleRangeChange,
}: StayDateRangePickerProps) {
  const [open, setOpen] = useState(false)
  const [rangeError, setRangeError] = useState<string | null>(null)
  const isMobile = useMediaQuery('(max-width: 768px)')
  const monthsShown = isMobile ? 1 : 2
  const dragRef = useRef<{ active: boolean; start: Date | null; moved: boolean; invalid: boolean }>({
    active: false,
    start: null,
    moved: false,
    invalid: false,
  })
  const suppressClickRef = useRef(false)
  const onVisibleRangeChangeRef = useRef(onVisibleRangeChange)
  const initialMonthRef = useRef(range?.from ?? minDate)

  useEffect(() => {
    onVisibleRangeChangeRef.current = onVisibleRangeChange
  }, [onVisibleRangeChange])

  useEffect(() => {
    initialMonthRef.current = range?.from ?? minDate
  }, [range?.from, minDate])

  const resetDrag = () => {
    dragRef.current = { active: false, start: null, moved: false, invalid: false }
    document.body.style.userSelect = ''
  }

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-day]')
    if (!cell || cell.getAttribute('data-disabled') === 'true') return
    const day = parseDay(cell.getAttribute('data-day'))
    if (!day) return
    dragRef.current = { active: true, start: day, moved: false, invalid: false }
    document.body.style.userSelect = 'none'
  }

  const handleDayMouseEnter = (day: Date) => {
    const drag = dragRef.current
    if (!drag.active || !drag.start) return
    if (day.getTime() === drag.start.getTime()) return

    const from = drag.start < day ? drag.start : day
    const to = drag.start < day ? day : drag.start
    const error = availability ? validateAvailabilityRange(from, to, availability) : null
    if (error) {
      drag.invalid = true
      setRangeError(error)
      return
    }
    drag.invalid = false
    drag.moved = true
    setRangeError(null)
    onChange({ from, to })
  }

  const handleSelect = (selected: DateRange | undefined) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    // react-day-picker v10 fills both `from` and `to` with the clicked day on
    // the first click. Treat that as an incomplete range so the second click
    // can set the check-out date.
    const next = selected?.from && selected?.to
      && selected.from.getTime() === selected.to.getTime()
      ? { from: selected.from, to: undefined }
      : selected
    if (!availability) {
      onChange(next)
      if (next?.from && next?.to) setOpen(false)
      return
    }
    if (!next?.from) {
      setRangeError(null)
      onChange(next)
      return
    }
    const error = validateAvailabilityRange(next.from, next.to, availability)
    if (error) {
      setRangeError(error)
      return
    }
    setRangeError(null)
    onChange(next)
    if (next.to) setOpen(false)
  }

  const handleMonthChange = (month: Date) => {
    if (!onVisibleRangeChangeRef.current) return
    setRangeError(null)
    onVisibleRangeChangeRef.current(calendarAvailabilityWindow(month, monthsShown))
  }

  const DayButtonComponent = useMemo(() => {
    if (!availability && !availabilityLoading) return undefined
    return function AvailabilityDayButton({
      day,
      modifiers,
      ...buttonProps
    }: DayButtonProps) {
      const iso = localIsoDay(day.date)
      const info = availability?.[iso]
      const showMeta = !modifiers.outside && !modifiers.disabled
      const label = info ? calendarDayStatusLabel(info) : null
      const description = info
        ? calendarDayStatusDescription(info)
        : availabilityLoading
          ? 'Checking availability'
          : null
      const baseClass = buttonProps.className || ''
      const statusClass = info ? ` stay-cal-day--${info.status}` : ''
      const withMetaClass = showMeta ? ' stay-cal-day--with-availability' : ''
      const mergedLabel = [buttonProps['aria-label'], description].filter(Boolean).join(' — ')

      return (
        <button
          {...buttonProps}
          className={`${baseClass} stay-cal-day${statusClass}${withMetaClass}`.trim()}
          aria-label={mergedLabel || undefined}
        >
          <span className="stay-cal-day__number">{day.date.getDate()}</span>
          {showMeta && label ? (
            <span className="stay-cal-day__count">{label}</span>
          ) : showMeta && availabilityLoading && !info ? (
            <span className="stay-cal-day__count stay-cal-day__count--loading" aria-hidden="true">
              …
            </span>
          ) : null}
        </button>
      )
    }
  }, [availability, availabilityLoading])

  useEffect(() => {
    if (!open) return
    const notify = onVisibleRangeChangeRef.current
    if (!notify) return
    notify(calendarAvailabilityWindow(initialMonthRef.current, isMobile ? 1 : 2))
  }, [open, isMobile])

  useEffect(() => {
    if (!open) return
    const finishDrag = () => {
      const drag = dragRef.current
      if (!drag.active) return
      const moved = drag.moved
      const invalid = drag.invalid
      resetDrag()
      if (moved) {
        // The pointer release still emits a click on the final day; don't let
        // it collapse the dragged range back to a single-day selection.
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
        setOpen(false)
      } else if (invalid) {
        // Keep the calendar open so the availability error stays visible.
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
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
        if (!next) {
          resetDrag()
          setRangeError(null)
        }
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
            <span className="stays-search__label">Select dates</span>
            <span className="stays-search__value">{rangeLabel(range)}</span>
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        className={`stay-range-picker p-0 ${
          availability ? 'stay-range-picker--availability' : ''
        } ${
          isMobile
            ? 'w-[calc(100vw-32px)] max-w-[380px]'
            : 'w-auto max-w-[calc(100vw-32px)]'
        }`.trim()}
        align={isMobile ? 'center' : variant === 'booking' ? 'end' : 'start'}
        sideOffset={10}
        collisionPadding={16}
      >
        <div
          className={`stay-range-picker__calendar${
            availability ? ' stay-range-picker__calendar--availability' : ''
          }`}
          onMouseDown={handleMouseDown}
          role="presentation"
        >
          <Calendar
            mode="range"
            resetOnSelect
            selected={range}
            onSelect={handleSelect}
            onDayMouseEnter={handleDayMouseEnter}
            numberOfMonths={monthsShown}
            defaultMonth={range?.from ?? minDate}
            onMonthChange={availability ? handleMonthChange : undefined}
            disabled={{ before: minDate }}
            autoFocus
            className={availability ? 'stay-calendar--availability' : undefined}
            components={DayButtonComponent ? { DayButton: DayButtonComponent } : undefined}
          />
        </div>

        {availability && (
          <div className="stay-range-picker__availability">
            <div className="stay-range-picker__legend" aria-label="Availability legend">
              <span>
                <i className="stay-range-picker__dot stay-range-picker__dot--available" />
                Available
              </span>
              <span>
                <i className="stay-range-picker__dot stay-range-picker__dot--limited" />
                Limited
              </span>
              <span>
                <i className="stay-range-picker__dot stay-range-picker__dot--sold_out" />
                Sold out
              </span>
              <span>
                <i className="stay-range-picker__dot stay-range-picker__dot--closed" />
                Closed
              </span>
            </div>
            {availabilityLoading && !availabilityError && (
              <span className="stay-range-picker__checking" role="status">
                Checking availability…
              </span>
            )}
            {availabilityError && !availabilityLoading && (
              <span className="stay-range-picker__checking" role="status">
                Live availability could not be refreshed.
              </span>
            )}
          </div>
        )}

        {rangeError && (
          <p className="stay-range-picker__error" role="alert">
            {rangeError}
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}
