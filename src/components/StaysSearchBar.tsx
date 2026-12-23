import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BedDouble, MapPin, Search } from 'lucide-react'
import type { DateRange } from 'react-day-picker'
import { toast } from 'sonner'
import { searchStayPlaces, searchStaySuggestions, type Stay } from '../data/stays'
import { useSearchAutocomplete } from '../hooks/useSearchAutocomplete'
import { useStays } from '../hooks/useStays'
import {
  buildStaySearchHref,
  todayIsoDate,
} from '../lib/staysScope'
import { parseStayGuestSummary } from '../lib/staySearchContext'
import StayDateRangePicker from './StayDateRangePicker'
import StayGuestPicker, {
  DEFAULT_GUEST_SELECTION,
  guestSummaryLabel,
  type GuestSelection,
} from './StayGuestPicker'
import './StaysSearchBar.css'

interface DestinationSuggestion {
  id: string
  name: string
  subtitle: string
  kind: 'city' | 'area' | 'region' | 'place' | 'stay'
  stay?: Stay
}

interface StaysSearchBarProps {
  initialDestination?: string
  initialCheckIn?: string
  initialCheckOut?: string
  initialGuests?: string
  /** Whether the initial value came from a place field or a keyword/property search. */
  initialSearchScope?: 'place' | 'keyword'
}

function dateFromIso(value: string | undefined): Date | undefined {
  if (!value) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? undefined : date
}

function isoFromDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * The stays search: destination, date range and rooms/guests. Destination
 * suggestions use the same smart place/region autocomplete as Tours &
 * Activities, merged with the stays catalogue's own cities and areas.
 */
export default function StaysSearchBar({
  initialDestination,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  initialSearchScope = 'place',
}: StaysSearchBarProps = {}) {
  const navigate = useNavigate()
  const today = todayIsoDate()
  const [destination, setDestination] = useState(initialDestination || '')
  const [searchScope, setSearchScope] = useState<'place' | 'keyword'>(initialSearchScope)
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    const initialFrom = dateFromIso(initialCheckIn)
    const initialTo = dateFromIso(initialCheckOut)
    return initialFrom && initialTo ? { from: initialFrom, to: initialTo } : undefined
  })
  const [guestSelection, setGuestSelection] = useState<GuestSelection | null>(() => (
    initialGuests ? parseStayGuestSummary(initialGuests) : null
  ))
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const allStays = useStays({})

  const { suggestions: apiSuggestions, isSearching: isDestinationSearching } =
    useSearchAutocomplete(destination, { enabled: open && destination.trim().length >= 2 })

  const guests = guestSelection ? guestSummaryLabel(guestSelection) : 'Select guests'
  const todayDate = dateFromIso(today) ?? new Date()
  const checkIn = dateRange?.from ? isoFromDate(dateRange.from) : ''
  const checkOut = dateRange?.to ? isoFromDate(dateRange.to) : ''
  const searchReady = Boolean(checkIn && checkOut && checkOut > checkIn && guestSelection)

  const suggestions = useMemo<DestinationSuggestion[]>(() => {
    const local = searchStayPlaces(destination, 5).map((place) => ({
      id: `local-${place.kind}-${place.name}`,
      name: place.name,
      subtitle: place.subtitle,
      kind: place.kind,
    }))
    const remote = apiSuggestions
      .filter((place) => place.kind === 'place' || place.kind === 'region')
      .map((place) => ({
        id: place.id,
        name: place.name,
        subtitle: place.subtitle,
        kind: place.kind as 'place' | 'region',
      }))
    const stays = searchStaySuggestions(destination, allStays, 4).map((stay) => ({
      id: `stay-${stay.id}`,
      name: stay.name,
      subtitle: [stay.area, stay.city].filter(Boolean).join(', ') || 'Travio stay',
      kind: 'stay' as const,
      stay,
    }))

    const seen = new Set<string>()
    return [...stays, ...remote, ...local]
      .filter((place) => {
        const key = `${place.kind}:${place.name.trim().toLowerCase()}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, 8)
  }, [allStays, apiSuggestions, destination])

  function choosePlace(place: DestinationSuggestion) {
    // Updating the destination must only update the search field. Property
    // suggestions become a keyword search rather than opening the detail page.
    setSearchScope(place.kind === 'stay' ? 'keyword' : 'place')
    setDestination(place.name)
    setOpen(false)
    setHighlighted(-1)
    inputRef.current?.blur()
  }

  function submit() {
    if (!searchReady) {
      const missing: string[] = []
      if (!checkIn || !checkOut || checkOut <= checkIn) missing.push('check-in and check-out dates')
      if (!guestSelection) missing.push('rooms & guests')
      toast.error(`Select ${missing.join(' and ')} to search stays.`)
      return
    }
    const destinationText = destination.trim()
    const selectedGuests = guestSelection ? guestSummaryLabel(guestSelection) : ''
    navigate(
      buildStaySearchHref({
        ...(searchScope === 'keyword'
          ? { q: destinationText || undefined }
          : { place: destinationText || undefined }),
        checkIn: checkIn || undefined,
        checkOut: checkOut && checkOut > checkIn ? checkOut : undefined,
        guests: selectedGuests || undefined,
      }),
    )
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setHighlighted((index) => (index < suggestions.length - 1 ? index + 1 : 0))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((index) => (index > 0 ? index - 1 : suggestions.length - 1))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (open && highlighted >= 0 && suggestions[highlighted]) {
        choosePlace(suggestions[highlighted])
      } else {
        setOpen(false)
        submit()
      }
      return
    }
    if (event.key === 'Escape') {
      setOpen(false)
      setHighlighted(-1)
      inputRef.current?.blur()
    }
  }

  return (
    <div className="stays-search" id="hero-search-bar">
      <form
        className="stays-search__form"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        role="search"
        aria-label="Search stays in Ghana"
      >
        <div className={`stays-search__field stays-search__field--primary${open ? ' is-open' : ''}`}>
          <MapPin size={20} strokeWidth={1.9} className="stays-search__icon" aria-hidden="true" />
          <label className="stays-search__label" htmlFor="stays-destination">
            Destination
          </label>
          <input
            ref={inputRef}
            id="stays-destination"
            className="stays-search__input"
            type="text"
            value={destination}
            placeholder="Where do you want to stay?"
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls="stays-destination-list"
            aria-autocomplete="list"
            aria-busy={isDestinationSearching}
            onChange={(event) => {
              setDestination(event.target.value)
              setSearchScope('place')
              setOpen(true)
              setHighlighted(-1)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              window.setTimeout(() => setOpen(false), 120)
            }}
            onKeyDown={handleKeyDown}
          />

          {open && (suggestions.length > 0 || isDestinationSearching || destination.trim().length >= 2) && (
            <ul className="stays-search__suggestions" id="stays-destination-list" role="listbox">
              {suggestions.map((place, index) => (
                <li key={place.id}>
                  <button
                    type="button"
                    className={`stays-search__suggestion${index === highlighted ? ' highlighted' : ''}`}
                    role="option"
                    aria-selected={index === highlighted}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      choosePlace(place)
                    }}
                  >
                    <span className="stays-search__suggestion-icon">
                      {place.kind === 'stay'
                        ? <BedDouble size={16} strokeWidth={1.9} aria-hidden="true" />
                        : <MapPin size={16} strokeWidth={1.9} aria-hidden="true" />}
                    </span>
                    <span className="stays-search__suggestion-copy">
                      <b>{place.name}</b>
                      <small>{place.subtitle}</small>
                    </span>
                    <span className="stays-search__suggestion-kind">
                      {place.kind === 'stay'
                        ? 'Stay'
                        : place.kind === 'region'
                          ? 'Region'
                          : place.kind === 'area'
                            ? 'Area'
                            : place.kind === 'city'
                              ? 'City'
                              : 'Place'}
                    </span>
                  </button>
                </li>
              ))}
              {isDestinationSearching && suggestions.length === 0 && (
                <li className="stays-search__suggestion-message">
                  <span className="search-loading-spinner" aria-hidden="true" />
                  Searching destinations…
                </li>
              )}
              {!isDestinationSearching && suggestions.length === 0 && destination.trim().length >= 2 && (
                <li className="stays-search__suggestion-message">
                  No matching destination or stay found. Press Search to look for it on Booking.com.
                </li>
              )}
            </ul>
          )}
        </div>

        <StayDateRangePicker
          range={dateRange}
          onChange={setDateRange}
          minDate={todayDate}
        />

        <StayGuestPicker
          value={guestSelection ?? DEFAULT_GUEST_SELECTION}
          onChange={setGuestSelection}
          summary={guests}
        />

        <button
          className="stays-search__submit"
          type="submit"
          aria-label="Search stays"
          aria-disabled={!searchReady}
          title={!searchReady ? 'Select dates and rooms & guests to search stays.' : undefined}
        >
          <Search size={22} strokeWidth={2.4} aria-hidden="true" />
          <span className="sr-only">Search stays</span>
        </button>
      </form>
    </div>
  )
}
