import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, MapPin, Search, Users } from 'lucide-react'
import { searchStayPlaces, type StayPlace } from '../data/stays'
import {
  addDaysIso,
  buildStaySearchHref,
  formatStayDate,
  todayIsoDate,
} from '../lib/staysScope'
import './StaysSearchBar.css'

const GUEST_OPTIONS = [
  '1 room · 2 guests',
  '1 room · 1 guest',
  '2 rooms · 2 guests',
  '2 rooms · 4 guests',
  '3 rooms · 6 guests',
]

/**
 * The reference's four-field stays search: destination, check-in, check-out
 * and rooms/guests. Destination suggestions come from the catalogue's Ghana
 * cities, areas and regions, so the search works without a separate places API.
 */
export default function StaysSearchBar() {
  const navigate = useNavigate()
  const today = todayIsoDate()
  const [destination, setDestination] = useState('Accra')
  const [checkIn, setCheckIn] = useState(addDaysIso(today, 1))
  const [checkOut, setCheckOut] = useState(addDaysIso(today, 4))
  const [guests, setGuests] = useState(GUEST_OPTIONS[0])
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)

  const suggestions = useMemo(
    () => (open ? searchStayPlaces(destination, 6) : []),
    [open, destination],
  )

  function choosePlace(place: StayPlace) {
    setDestination(place.name)
    setOpen(false)
    setHighlighted(-1)
    inputRef.current?.blur()
  }

  function submit() {
    const place = destination.trim() || 'Accra'
    const safeCheckOut = checkOut > checkIn ? checkOut : addDaysIso(checkIn, 3)
    navigate(
      buildStaySearchHref({
        place,
        checkIn,
        checkOut: safeCheckOut,
        guests,
      }),
    )
  }

  const handleCheckIn = (value: string) => {
    setCheckIn(value)
    if (value && checkOut <= value) setCheckOut(addDaysIso(value, 3))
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
          <div className="stays-search__copy">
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
              onChange={(event) => {
                setDestination(event.target.value)
                setOpen(true)
                setHighlighted(-1)
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => {
                window.setTimeout(() => setOpen(false), 120)
              }}
              onKeyDown={handleKeyDown}
            />
          </div>

          {open && suggestions.length > 0 && (
            <ul className="stays-search__suggestions" id="stays-destination-list" role="listbox">
              {suggestions.map((place, index) => (
                <li key={`${place.kind}-${place.name}`}>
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
                      <MapPin size={16} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="stays-search__suggestion-copy">
                      <b>{place.name}</b>
                      <small>{place.subtitle}</small>
                    </span>
                    <span className="stays-search__suggestion-kind">
                      {place.kind === 'region' ? 'Region' : place.kind === 'city' ? 'City' : 'Area'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <label className="stays-search__field stays-search__field--date" htmlFor="stays-check-in">
          <CalendarDays size={20} strokeWidth={1.9} className="stays-search__icon" aria-hidden="true" />
          <span className="stays-search__copy">
            <span className="stays-search__label">Check-in</span>
            <span className="stays-search__value">{formatStayDate(checkIn)}</span>
            <input
              id="stays-check-in"
              className="stays-search__date-input"
              type="date"
              min={today}
              value={checkIn}
              aria-label={`Check-in date, ${formatStayDate(checkIn)}`}
              onChange={(event) => handleCheckIn(event.target.value)}
            />
          </span>
        </label>

        <label className="stays-search__field stays-search__field--date" htmlFor="stays-check-out">
          <CalendarDays size={20} strokeWidth={1.9} className="stays-search__icon" aria-hidden="true" />
          <span className="stays-search__copy">
            <span className="stays-search__label">Check-out</span>
            <span className="stays-search__value">{formatStayDate(checkOut)}</span>
            <input
              id="stays-check-out"
              className="stays-search__date-input"
              type="date"
              min={checkIn || today}
              value={checkOut}
              aria-label={`Check-out date, ${formatStayDate(checkOut)}`}
              onChange={(event) => setCheckOut(event.target.value)}
            />
          </span>
        </label>

        <label className="stays-search__field" htmlFor="stays-guests">
          <Users size={20} strokeWidth={1.9} className="stays-search__icon" aria-hidden="true" />
          <span className="stays-search__copy">
            <span className="stays-search__label">Rooms &amp; guests</span>
            <select
              id="stays-guests"
              className="stays-search__input stays-search__select"
              value={guests}
              onChange={(event) => setGuests(event.target.value)}
            >
              {GUEST_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </span>
        </label>

        <button className="stays-search__submit" type="submit">
          <Search size={17} strokeWidth={2.4} aria-hidden="true" />
          Search stays
        </button>
      </form>
    </div>
  )
}
