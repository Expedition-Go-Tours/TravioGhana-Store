import {
  createElement,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronDown,
  Droplets,
  MapPin,
  Sun,
  Umbrella,
  Wind,
  X,
} from 'lucide-react'
import { useEntityWeather } from '../../hooks/useTourWeather'
import TourWeatherBackdrop from './TourWeatherBackdrop'
import {
  formatDayLabel,
  formatHour,
  formatPrecip,
  formatTemp,
  formatTempParts,
  formatWind,
  updatedAgeMinutes,
  weatherConditionLabel,
  weatherIcon,
  weatherHeadline,
  weatherTip,
  type WeatherUnit,
} from '../../lib/weather'
import './TourWeather.css'

interface TourWeatherProps {
  slug?: string | null
  /** Geo coordinates for place / restaurant detail (uses the geo endpoint). */
  coords?: { lat: number; lng: number; name: string; region?: string | null }
}

const UNIT_STORAGE_KEY = 'travio:weather-unit'

function readStoredUnit(): WeatherUnit {
  try {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(UNIT_STORAGE_KEY) : null
    return stored === 'F' ? 'F' : 'C'
  } catch {
    return 'C'
  }
}

/** Renders the condition glyph without creating a component inside render. */
function weatherGlyph(
  condition: string | null | undefined,
  isDay: boolean | undefined,
  size: number,
  strokeWidth = 2,
) {
  return createElement(weatherIcon(condition, isDay ?? true), {
    size,
    strokeWidth,
    'aria-hidden': true,
  })
}

function conditionKey(condition: string | null | undefined): string {
  const normalised = String(condition || 'cloudy')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
  return `tourDetail.weather.condition.${normalised}`
}

/**
 * Current weather for the tour's destination + expandable forecast.
 *
 * Renders directly under the tour header's info card. Loading and
 * unavailable/error states render nothing so the tour page never breaks,
 * flashes a placeholder, or shows fabricated weather.
 */
export default function TourWeather({ slug, coords }: TourWeatherProps) {
  const { t, i18n } = useTranslation()
  const { data, isLoading } = useEntityWeather(coords ? { kind: 'geo', ...coords } : { slug })
  const [open, setOpen] = useState(false)
  const [unit, setUnit] = useState<WeatherUnit>(readStoredUnit)
  const [selectedHourIndex, setSelectedHourIndex] = useState(0)
  const [selectedDayIndex, setSelectedDayIndex] = useState(0)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef(true)
  const hourRefs = useRef<Array<HTMLButtonElement | null>>([])
  const dragRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const trigger = triggerRef.current
    const timer = window.setInterval(() => setNowTick(Date.now()), 30_000)
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0)
    const scrollLocked =
      typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches
    const previousOverflow = document.body.style.overflow
    const previousHtmlOverflow = document.documentElement.style.overflow
    if (scrollLocked) {
      document.body.style.overflow = 'hidden'
      document.documentElement.style.overflow = 'hidden'
    }

    const onMouseDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        restoreFocusRef.current = false
        setOpen(false)
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        restoreFocusRef.current = true
        setOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (!panel.contains(active)) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('mousedown', onMouseDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      window.clearInterval(timer)
      document.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('keydown', onKeyDown)
      if (scrollLocked) {
        document.body.style.overflow = previousOverflow
        document.documentElement.style.overflow = previousHtmlOverflow
      }
      if (restoreFocusRef.current) trigger?.focus()
      restoreFocusRef.current = true
    }
  }, [open])

  // Neither a tour slug nor geo coordinates: nothing to fetch.
  if (!slug && !coords) return null

  // No loading skeleton: when the provider is unavailable (e.g. missing API key
  // or upstream failure) the endpoint answers `available:false` quickly and the
  // widget must disappear silently rather than flashing a placeholder first.
  if (isLoading) return null

  const current = data?.current
  const location = data?.location
  if (!data?.available || !current || !location || current.temperatureC == null) return null

  const locale = i18n.language || undefined
  const condition = current.condition || 'cloudy'
  const isDay = current.isDay !== false
  const conditionClass = String(condition).toLowerCase().replace(/[^a-z0-9_]+/g, '-')
  const timezone = location.timezone || 'Africa/Accra'
  const hourly = (data.hourly ?? []).slice(0, 6)
  const daily = data.daily ?? []
  const todayHigh = daily[0]?.highC ?? null
  const todayLow = daily[0]?.lowC ?? null
  const rainChance = daily[0]?.precipitationChance ?? hourly[0]?.precipitationChance ?? null
  const headline = weatherHeadline({
    condition,
    conditionText: current.conditionText,
    temperatureC: current.temperatureC,
    feelsLikeC: current.feelsLikeC,
    precipitationMm: current.precipitationMm,
    precipitationChance: rainChance,
    dailyCondition: daily[0]?.condition,
    isDay,
  })
  const tone = headline.tone
  const displayCondition = headline.iconCondition
  const conditionLabel = t(headline.key, headline.defaultLabel)
  const provider = data.provider ?? { name: 'WeatherAPI.com', url: 'https://www.weatherapi.com/' }
  const tipInfo = weatherTip({
    condition,
    temperatureC: current.temperatureC,
    precipitationChance: rainChance,
    precipitationMm: current.precipitationMm,
    uvIndex: current.uvIndex,
  })
  const tipText = t(tipInfo.key, tipInfo.defaultValue)
  const observedAt = current.observedAt || data.fetchedAt || null
  const ageMinutes = updatedAgeMinutes(observedAt, nowTick)
  const updatedLabel =
    ageMinutes == null
      ? ''
      : ageMinutes < 1
        ? t('tourDetail.weather.updatedJustNow', 'Updated just now')
        : ageMinutes < 60
          ? t('tourDetail.weather.updatedMinutes', {
              minutes: ageMinutes,
              defaultValue: `Updated ${ageMinutes} min ago`,
            })
          : t('tourDetail.weather.updatedHours', {
              hours: Math.floor(ageMinutes / 60),
              defaultValue: `Updated ${Math.floor(ageMinutes / 60)} hr ago`,
            })
  const placePhrase =
    location.precision === 'meeting_point'
      ? t('tourDetail.weather.atMeetingPoint', 'Weather at the meeting point')
      : location.precision === 'pickup'
        ? t('tourDetail.weather.atPickup', 'Weather near pickup, {{place}}', {
            place: location.name,
          })
        : t('tourDetail.weather.inPlace', 'Weather in {{place}}', { place: location.name })
  const tempParts = formatTempParts(current.temperatureC, unit)
  const widgetLabel = `${formatTemp(current.temperatureC, unit)} ${conditionLabel}, ${location.name}`
  const highShort = t('tourDetail.weather.highShort', 'H')
  const lowShort = t('tourDetail.weather.lowShort', 'L')
  const highLabel = t('tourDetail.weather.highLabel', 'High')
  const lowLabel = t('tourDetail.weather.lowLabel', 'Low')
  const conditionLabelFor = (cond: string, conditionText?: string | null) =>
    t(conditionKey(cond), { defaultValue: weatherConditionLabel(cond, conditionText) })
  const rainChanceLabel = (chance: number) =>
    t('tourDetail.weather.rainChance', {
      chance: Math.round(chance),
      defaultValue: '{{chance}}% chance of rain',
    })
  const uvLabel = (uv: number) =>
    t('tourDetail.weather.uvIndex', {
      index: Math.round(uv),
      defaultValue: 'UV {{index}}',
    })

  const safeHourIndex = Math.min(selectedHourIndex, Math.max(hourly.length - 1, 0))
  const selectedHour = hourly[safeHourIndex]
  const safeDayIndex = Math.min(selectedDayIndex, Math.max(daily.length - 1, 0))
  const selectedDay = daily[safeDayIndex]

  const setPreferredUnit = (next: WeatherUnit) => {
    setUnit(next)
    try {
      window.localStorage.setItem(UNIT_STORAGE_KEY, next)
    } catch {
      /* private mode / storage disabled */
    }
  }

  const onHourKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number
    if (event.key === 'ArrowRight') next = Math.min(hourly.length - 1, index + 1)
    else if (event.key === 'ArrowLeft') next = Math.max(0, index - 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = hourly.length - 1
    else return
    event.preventDefault()
    setSelectedHourIndex(next)
    const node = hourRefs.current[next]
    if (node) {
      node.focus()
      if (typeof node.scrollIntoView === 'function') {
        node.scrollIntoView({ block: 'nearest', inline: 'center' })
      }
    }
  }

  const onTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    const panel = panelRef.current
    if (!panel || panel.scrollTop > 0) {
      dragRef.current = null
      return
    }
    const touch = event.touches[0]
    dragRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const onTouchMove = (event: ReactTouchEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const panel = panelRef.current
    if (!drag || !panel) return
    const touch = event.touches[0]
    const dy = touch.clientY - drag.y
    const dx = touch.clientX - drag.x
    if (dy > 0 && Math.abs(dy) > Math.abs(dx)) {
      panel.style.setProperty('--tour-weather-drag', `${Math.min(dy, 140)}px`)
    }
  }

  const finishDrag = () => {
    const panel = panelRef.current
    dragRef.current = null
    if (!panel) return
    const raw = Number.parseFloat(panel.style.getPropertyValue('--tour-weather-drag') || '0')
    panel.style.removeProperty('--tour-weather-drag')
    if (raw > 72) {
      restoreFocusRef.current = false
      setOpen(false)
    }
  }

  return (
    <div
      ref={rootRef}
      className={`tour-weather tour-weather--${tone} tour-weather--cond-${conditionClass}${isDay ? '' : ' tour-weather--night'}${open ? ' tour-weather--open' : ''}`}
    >
      <button
        ref={triggerRef}
        type="button"
        className="tour-weather__widget"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={panelId}
        aria-label={widgetLabel}
        onClick={() => {
          if (open) {
            restoreFocusRef.current = false
          } else {
            setSelectedHourIndex(0)
            setSelectedDayIndex(0)
            setNowTick(Date.now())
          }
          setOpen((value) => !value)
        }}
      >
        {!open && (
          <TourWeatherBackdrop condition={headline.backdropCondition} isDay={current.isDay} />
        )}
        <span className="tour-weather__widget-main">
          <span className="tour-weather__widget-top">
            <span className="tour-weather__widget-place">
              <MapPin size={12} strokeWidth={2.2} aria-hidden="true" />
              {location.name}
            </span>
            <span className="tour-weather__widget-forecast">
              {t('tourDetail.weather.forecast', 'Forecast')}
              <ChevronDown size={14} className="tour-weather__chevron" aria-hidden="true" />
            </span>
          </span>
          <span className="tour-weather__widget-reading">
            <span className="tour-weather__widget-temp">
              {tempParts.value}
              {tempParts.unit && <span className="tour-weather__widget-unit">{tempParts.unit}</span>}
            </span>
            <span className="tour-weather__widget-condition">{conditionLabel}</span>
          </span>
        </span>

        <span className="tour-weather__widget-aside">
          <span className="tour-weather__widget-icon" aria-hidden="true">
            {weatherGlyph(displayCondition, current.isDay, 38, 1.7)}
          </span>
          {(todayHigh != null || todayLow != null || (rainChance != null && rainChance > 0)) && (
            <span className="tour-weather__widget-meta">
              {(todayHigh != null || todayLow != null) && (
                <span className="tour-weather__widget-range">
                  {todayHigh != null && (
                    <span>
                      <span className="tour-weather__widget-hl">{highShort}</span>{' '}
                      {Math.round(unit === 'F' ? (todayHigh * 9) / 5 + 32 : todayHigh)}°
                    </span>
                  )}
                  {todayHigh != null && todayLow != null && (
                    <span className="tour-weather__widget-sep" aria-hidden="true">·</span>
                  )}
                  {todayLow != null && (
                    <span>
                      <span className="tour-weather__widget-hl">{lowShort}</span>{' '}
                      {Math.round(unit === 'F' ? (todayLow * 9) / 5 + 32 : todayLow)}°
                    </span>
                  )}
                </span>
              )}
              {rainChance != null && rainChance > 0 && (
                <span className="tour-weather__widget-rain">
                  <Droplets size={11} aria-hidden="true" />
                  {Math.round(rainChance)}%
                </span>
              )}
            </span>
          )}
        </span>
      </button>

      {open && (
        <>
          <div
            className="tour-weather__scrim"
            aria-hidden="true"
            onClick={() => {
              restoreFocusRef.current = false
              setOpen(false)
            }}
          />
          <div
            id={panelId}
            ref={panelRef}
            className="tour-weather__panel"
            role="dialog"
            aria-label={t('tourDetail.weather.panelLabel', 'Current weather and forecast')}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={finishDrag}
            onTouchCancel={finishDrag}
          >
            <TourWeatherBackdrop condition={headline.backdropCondition} isDay={current.isDay} />
            <div className="tour-weather__handle" aria-hidden="true"><span /></div>
            <div className="tour-weather__panel-head">
              <div className="tour-weather__panel-heading">
                <span className="tour-weather__panel-title">{placePhrase}</span>
                {updatedLabel && <span className="tour-weather__updated">{updatedLabel}</span>}
              </div>
              <div className="tour-weather__panel-controls">
                <div
                  className="tour-weather__unit-toggle"
                  role="group"
                  aria-label={t('tourDetail.weather.temperatureUnit', 'Temperature unit')}
                >
                  <button
                    type="button"
                    className={`tour-weather__unit-btn${unit === 'C' ? ' tour-weather__unit-btn--active' : ''}`}
                    aria-pressed={unit === 'C'}
                    onClick={() => setPreferredUnit('C')}
                  >
                    °C
                  </button>
                  <button
                    type="button"
                    className={`tour-weather__unit-btn${unit === 'F' ? ' tour-weather__unit-btn--active' : ''}`}
                    aria-pressed={unit === 'F'}
                    onClick={() => setPreferredUnit('F')}
                  >
                    °F
                  </button>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  className="tour-weather__close"
                  aria-label={t('tourDetail.weather.close', 'Close forecast')}
                  onClick={() => {
                    restoreFocusRef.current = true
                    setOpen(false)
                  }}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="tour-weather__now">
              <span className="tour-weather__now-icon" aria-hidden="true">
                {weatherGlyph(displayCondition, current.isDay, 40, 1.6)}
              </span>
              <div className="tour-weather__now-temp">
                <span className="tour-weather__temp-main">{formatTemp(current.temperatureC, unit)}</span>
              </div>
              <div className="tour-weather__now-meta">
                <strong>{conditionLabel}</strong>
                {current.feelsLikeC != null && (
                  <span>
                    {t('tourDetail.weather.feelsLike', 'Feels like {{temp}}', {
                      temp: formatTemp(current.feelsLikeC, unit),
                    })}
                  </span>
                )}
              </div>
            </div>

            <div className="tour-weather__stats">
              {current.humidity != null && (
                <span className="tour-weather__stat">
                  <Droplets size={14} aria-hidden="true" />
                  {t('tourDetail.weather.humidity', 'Humidity')} {Math.round(current.humidity)}%
                </span>
              )}
              {current.windKph != null && (
                <span className="tour-weather__stat">
                  <Wind size={14} aria-hidden="true" />
                  {t('tourDetail.weather.wind', 'Wind')} {formatWind(current.windKph, unit)}
                  {current.windDirection ? ` ${current.windDirection}` : ''}
                </span>
              )}
              {current.precipitationMm != null && (
                <span className="tour-weather__stat">
                  <Umbrella size={14} aria-hidden="true" />
                  {t('tourDetail.weather.rain', 'Rain')} {formatPrecip(current.precipitationMm, unit)}
                </span>
              )}
              {current.uvIndex != null && (
                <span className="tour-weather__stat">
                  <Sun size={14} aria-hidden="true" />
                  {uvLabel(current.uvIndex)}
                </span>
              )}
            </div>

            {hourly.length > 0 && (
              <div className="tour-weather__section">
                <p className="tour-weather__section-title">
                  {t('tourDetail.weather.nextHours', 'Next hours')}
                </p>
                <div className="tour-weather__hours" role="group" aria-label={t('tourDetail.weather.nextHours', 'Next hours')}>
                  {hourly.map((hour, index) => {
                    const selected = index === safeHourIndex
                    const hourLabel = formatHour(
                      hour.time,
                      timezone,
                      t('tourDetail.weather.now', 'Now'),
                      index === 0,
                      locale,
                    )
                    const hourConditionLabel = conditionLabelFor(hour.condition, hour.conditionText)
                    return (
                      <button
                        key={hour.time || index}
                        ref={(node) => { hourRefs.current[index] = node }}
                        type="button"
                        className={`tour-weather__hour${selected ? ' tour-weather__hour--selected' : ''}`}
                        aria-pressed={selected}
                        aria-label={`${hourLabel}, ${hourConditionLabel}, ${formatTemp(hour.temperatureC, unit)}`}
                        onClick={() => setSelectedHourIndex(index)}
                        onKeyDown={(event) => onHourKeyDown(event, index)}
                      >
                        <span className="tour-weather__hour-time">{hourLabel}</span>
                        {weatherGlyph(hour.condition, hour.isDay, 17)}
                        <span className="tour-weather__hour-temp">
                          {hour.temperatureC != null
                            ? `${Math.round(unit === 'F' ? (hour.temperatureC * 9) / 5 + 32 : hour.temperatureC)}°`
                            : '—'}
                        </span>
                        {hour.precipitationChance != null && hour.precipitationChance > 0 && (
                          <span className="tour-weather__hour-rain">
                            {Math.round(hour.precipitationChance)}%
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
                {selectedHour && (
                  <div className="tour-weather__detail" aria-live="polite">
                    <span className="tour-weather__detail-primary">
                      <strong>
                        {formatHour(
                          selectedHour.time,
                          timezone,
                          t('tourDetail.weather.now', 'Now'),
                          safeHourIndex === 0,
                          locale,
                        )}
                      </strong>{' '}
                      {conditionLabelFor(selectedHour.condition, selectedHour.conditionText)}
                    </span>
                    <span className="tour-weather__detail-meta">
                      {formatTemp(selectedHour.temperatureC, unit)}
                      {selectedHour.precipitationChance != null &&
                        selectedHour.precipitationChance > 0 &&
                        ` · ${rainChanceLabel(selectedHour.precipitationChance)}`}
                    </span>
                  </div>
                )}
              </div>
            )}

            {daily.length > 0 && (
              <div className="tour-weather__section">
                <p className="tour-weather__section-title">
                  {t('tourDetail.weather.nextDays', 'Next days')}
                </p>
                <ul className="tour-weather__days">
                  {daily.map((day, index) => {
                    const selected = index === safeDayIndex
                    const dayLabel = formatDayLabel(
                      day.date,
                      index,
                      t('tourDetail.weather.today', 'Today'),
                      t('tourDetail.weather.tomorrow', 'Tomorrow'),
                      locale,
                    )
                    const dayConditionLabel = conditionLabelFor(day.condition, day.conditionText)
                    return (
                      <li key={day.date || index}>
                        <button
                          type="button"
                          className={`tour-weather__day${selected ? ' tour-weather__day--selected' : ''}`}
                          aria-pressed={selected}
                          aria-label={`${dayLabel}, ${dayConditionLabel}, ${highLabel} ${formatTemp(day.highC, unit)}, ${lowLabel} ${formatTemp(day.lowC, unit)}`}
                          onClick={() => setSelectedDayIndex(index)}
                        >
                          <span className="tour-weather__day-name">{dayLabel}</span>
                          {weatherGlyph(day.condition, true, 17)}
                          <span className="tour-weather__day-temp">
                            <strong>{day.highC != null ? formatTemp(day.highC, unit) : '—'}</strong>
                            <span>{day.lowC != null ? formatTemp(day.lowC, unit) : ''}</span>
                          </span>
                          {day.precipitationChance != null && (
                            <span className="tour-weather__day-rain">
                              <Droplets size={12} aria-hidden="true" />
                              {Math.round(day.precipitationChance)}%
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {selectedDay && (
                  <div className="tour-weather__detail" aria-live="polite">
                    <span className="tour-weather__detail-primary">
                      <strong>
                        {formatDayLabel(
                          selectedDay.date,
                          safeDayIndex,
                          t('tourDetail.weather.today', 'Today'),
                          t('tourDetail.weather.tomorrow', 'Tomorrow'),
                          locale,
                        )}
                      </strong>{' '}
                      {conditionLabelFor(selectedDay.condition, selectedDay.conditionText)}
                    </span>
                    <span className="tour-weather__detail-meta">
                      {highLabel} {formatTemp(selectedDay.highC, unit)} · {lowLabel}{' '}
                      {formatTemp(selectedDay.lowC, unit)}
                      {selectedDay.precipitationChance != null &&
                        ` · ${rainChanceLabel(selectedDay.precipitationChance)}`}
                      {selectedDay.uvIndexMax != null && ` · ${uvLabel(selectedDay.uvIndexMax)}`}
                    </span>
                  </div>
                )}
              </div>
            )}

            <p className="tour-weather__tip">{tipText}</p>

            {provider?.name && (
              <p className="tour-weather__attribution">
                <a href={provider.url} target="_blank" rel="noopener noreferrer">
                  {t('tourDetail.weather.attribution', 'Weather data by {{provider}}', {
                    provider: provider.name,
                  })}
                </a>
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
