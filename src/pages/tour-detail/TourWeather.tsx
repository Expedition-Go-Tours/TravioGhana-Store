import { createElement, useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronDown,
  Droplets,
  MapPin,
  Sun,
  Umbrella,
  Wind,
} from 'lucide-react'
import { useTourWeather } from '../../hooks/useTourWeather'
import TourWeatherBackdrop from './TourWeatherBackdrop'
import {
  formatDayLabel,
  formatHour,
  formatRelativeUpdated,
  formatTempC,
  formatTempF,
  weatherIcon,
  weatherHeadline,
  weatherTip,
} from '../../lib/weather'
import './TourWeather.css'

interface TourWeatherProps {
  slug?: string | null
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

/**
 * Current weather for the tour's destination + expandable forecast.
 *
 * Renders directly under the tour header's info card. Loading and
 * unavailable/error states render nothing so the tour page never breaks,
 * flashes a placeholder, or shows fabricated weather.
 */
export default function TourWeather({ slug }: TourWeatherProps) {
  const { t } = useTranslation()
  const { data, isLoading } = useTourWeather(slug)
  const [open, setOpen] = useState(false)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!slug) return null

  // No loading skeleton: when the provider is unavailable (e.g. missing API key
  // or upstream failure) the endpoint answers `available:false` quickly and the
  // widget must disappear silently rather than flashing a placeholder first.
  if (isLoading) return null

  const current = data?.current
  const location = data?.location
  if (!data?.available || !current || !location || current.temperatureC == null) return null

  const condition = current.condition || 'cloudy'
  const isDay = current.isDay !== false
  const conditionClass = String(condition).toLowerCase().replace(/[^a-z0-9_]+/g, '-')
  const tempC = formatTempC(current.temperatureC)
  const tempF = formatTempF(current.temperatureC)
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
  const updated = formatRelativeUpdated(
    data.fetchedAt,
    t('tourDetail.weather.updatedJustNow', 'Updated just now'),
  )
  const placePhrase =
    location.precision === 'meeting_point'
      ? t('tourDetail.weather.atMeetingPoint', 'Weather at the meeting point')
      : location.precision === 'pickup'
        ? t('tourDetail.weather.atPickup', 'Weather near the pickup area — {{place}}', {
            place: location.name,
          })
        : t('tourDetail.weather.inPlace', 'Weather in {{place}}', { place: location.name })
  const widgetLabel = `${tempC} ${conditionLabel}, ${location.name}`
  const hasCelsiusUnit = tempC.endsWith('°C')
  const tempValue = hasCelsiusUnit ? tempC.slice(0, -2) : tempC
  const tempUnit = hasCelsiusUnit ? '°C' : ''

  return (
    <div
      className={`tour-weather tour-weather--${tone} tour-weather--cond-${conditionClass}${isDay ? '' : ' tour-weather--night'}${open ? ' tour-weather--open' : ''}`}
    >
      <button
        type="button"
        className="tour-weather__widget"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={widgetLabel}
        onClick={() => setOpen((value) => !value)}
      >
        <TourWeatherBackdrop condition={headline.backdropCondition} isDay={current.isDay} />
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
              {tempValue}
              {tempUnit && <span className="tour-weather__widget-unit">{tempUnit}</span>}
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
                      <span className="tour-weather__widget-hl">H</span> {Math.round(todayHigh)}°
                    </span>
                  )}
                  {todayHigh != null && todayLow != null && (
                    <span className="tour-weather__widget-sep" aria-hidden="true">·</span>
                  )}
                  {todayLow != null && (
                    <span>
                      <span className="tour-weather__widget-hl">L</span> {Math.round(todayLow)}°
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
        <div
          id={panelId}
          className="tour-weather__panel"
          role="region"
          aria-label={t('tourDetail.weather.panelLabel', 'Current weather and forecast')}
        >
          <TourWeatherBackdrop condition={headline.backdropCondition} isDay={current.isDay} />
          <div className="tour-weather__panel-head">
            <span className="tour-weather__panel-title">{placePhrase}</span>
            {updated && <span className="tour-weather__updated">{updated}</span>}
          </div>

          <div className="tour-weather__now">
            <span className="tour-weather__now-icon" aria-hidden="true">
              {weatherGlyph(displayCondition, current.isDay, 40, 1.6)}
            </span>
            <div className="tour-weather__now-temp">
              <span className="tour-weather__temp-c">{tempC}</span>
              {tempF && <span className="tour-weather__temp-f">{tempF}</span>}
            </div>
            <div className="tour-weather__now-meta">
              <strong>{conditionLabel}</strong>
              {current.feelsLikeC != null && (
                <span>
                  {t('tourDetail.weather.feelsLike', 'Feels like {{temp}}', {
                    temp: formatTempC(current.feelsLikeC),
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
                {t('tourDetail.weather.wind', 'Wind')} {Math.round(current.windKph)} km/h
                {current.windDirection ? ` ${current.windDirection}` : ''}
              </span>
            )}
            {current.precipitationMm != null && (
              <span className="tour-weather__stat">
                <Umbrella size={14} aria-hidden="true" />
                {t('tourDetail.weather.rain', 'Rain')} {current.precipitationMm} mm
              </span>
            )}
            {current.uvIndex != null && (
              <span className="tour-weather__stat">
                <Sun size={14} aria-hidden="true" />
                UV {Math.round(current.uvIndex)}
              </span>
            )}
          </div>

          {hourly.length > 0 && (
            <div className="tour-weather__section">
              <p className="tour-weather__section-title">
                {t('tourDetail.weather.nextHours', 'Next hours')}
              </p>
              <div className="tour-weather__hours">
                {hourly.map((hour, index) => (
                  <div className="tour-weather__hour" key={hour.time || index}>
                    <span className="tour-weather__hour-time">
                      {formatHour(
                        hour.time,
                        timezone,
                        t('tourDetail.weather.now', 'Now'),
                        index === 0,
                      )}
                    </span>
                    {weatherGlyph(hour.condition, hour.isDay, 16)}
                    <span className="tour-weather__hour-temp">
                      {hour.temperatureC != null ? `${Math.round(hour.temperatureC)}°` : '—'}
                    </span>
                    {hour.precipitationChance != null && hour.precipitationChance > 0 && (
                      <span className="tour-weather__hour-rain">
                        {Math.round(hour.precipitationChance)}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {daily.length > 0 && (
            <div className="tour-weather__section">
              <p className="tour-weather__section-title">
                {t('tourDetail.weather.nextDays', 'Next days')}
              </p>
              <ul className="tour-weather__days">
                {daily.map((day, index) => (
                  <li className="tour-weather__day" key={day.date || index}>
                    <span className="tour-weather__day-name">
                      {formatDayLabel(
                        day.date,
                        index,
                        t('tourDetail.weather.today', 'Today'),
                        t('tourDetail.weather.tomorrow', 'Tomorrow'),
                      )}
                    </span>
                    {weatherGlyph(day.condition, true, 16)}
                    <span className="tour-weather__day-temp">
                      <strong>{day.highC != null ? `${Math.round(day.highC)}°` : '—'}</strong>
                      <span>{day.lowC != null ? `${Math.round(day.lowC)}°` : ''}</span>
                    </span>
                    {day.precipitationChance != null && (
                      <span className="tour-weather__day-rain">
                        <Droplets size={12} aria-hidden="true" />
                        {Math.round(day.precipitationChance)}%
                      </span>
                    )}
                  </li>
                ))}
              </ul>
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
      )}
    </div>
  )
}
