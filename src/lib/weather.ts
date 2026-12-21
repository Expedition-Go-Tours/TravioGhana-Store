import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Haze,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react'

export type WeatherTone = 'sun' | 'haze' | 'cloud' | 'rain' | 'storm' | 'snow'

export type WeatherScene =
  | 'clear-day'
  | 'clear-night'
  | 'partly-day'
  | 'partly-night'
  | 'cloudy'
  | 'haze'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm'
  | 'snow'
  | 'sleet'
  | 'freezing-rain'

export const WEATHER_CONDITION_LABELS: Record<string, string> = {
  clear: 'Clear sky',
  partly_cloudy: 'Partly cloudy',
  cloudy: 'Cloudy',
  haze: 'Haze',
  patchy_rain: 'Patchy rain nearby',
  fog: 'Fog',
  drizzle: 'Drizzle',
  rain: 'Rain',
  thunderstorm: 'Thunderstorm',
  snow: 'Snow',
  sleet: 'Sleet',
  freezing_rain: 'Freezing rain',
}

export function weatherConditionLabel(
  condition: string | null | undefined,
  providerText?: string | null,
): string {
  const key = String(condition || '').toLowerCase()
  return WEATHER_CONDITION_LABELS[key] || providerText || 'Current weather'
}

export function weatherIcon(condition: string | null | undefined, isDay = true): LucideIcon {
  switch (String(condition || '').toLowerCase()) {
    case 'clear':
      return isDay ? Sun : Moon
    case 'partly_cloudy':
    case 'patchy_rain':
      return isDay ? CloudSun : CloudMoon
    case 'haze':
      return Haze
    case 'fog':
      return CloudFog
    case 'drizzle':
      return CloudDrizzle
    case 'rain':
      return CloudRain
    case 'freezing_rain':
      return CloudHail
    case 'thunderstorm':
      return CloudLightning
    case 'snow':
    case 'sleet':
      return CloudSnow
    case 'cloudy':
    default:
      return Cloud
  }
}

/**
 * The animated backdrop scene for a condition + day/night state. Kept in one
 * place so the canvas palette/animation and the card gradient agree on what
 * the weather actually is.
 */
export function weatherScene(
  condition: string | null | undefined,
  isDay = true,
): WeatherScene {
  switch (String(condition || '').toLowerCase()) {
    case 'clear':
      return isDay ? 'clear-day' : 'clear-night'
    case 'partly_cloudy':
    case 'patchy_rain':
      return isDay ? 'partly-day' : 'partly-night'
    case 'haze':
      return 'haze'
    case 'fog':
      return 'fog'
    case 'drizzle':
      return 'drizzle'
    case 'rain':
      return 'rain'
    case 'thunderstorm':
      return 'storm'
    case 'snow':
      return 'snow'
    case 'sleet':
      return 'sleet'
    case 'freezing_rain':
      return 'freezing-rain'
    case 'cloudy':
    default:
      return 'cloudy'
  }
}

export function weatherTone(condition: string | null | undefined): WeatherTone {
  switch (String(condition || '').toLowerCase()) {
    case 'clear':
    case 'partly_cloudy':
      return 'sun'
    case 'rain':
    case 'drizzle':
    case 'freezing_rain':
    case 'fog':
      return 'rain'
    case 'haze':
      return 'haze'
    case 'thunderstorm':
      return 'storm'
    case 'snow':
    case 'sleet':
      return 'snow'
    case 'cloudy':
    case 'patchy_rain':
    default:
      return 'cloud'
  }
}

export interface WeatherHeadlineInput {
  condition?: string | null
  conditionText?: string | null
  temperatureC?: number | null
  feelsLikeC?: number | null
  precipitationMm?: number | null
  precipitationChance?: number | null
  dailyCondition?: string | null
  isDay?: boolean | null
}

export interface WeatherHeadline {
  key: string
  defaultLabel: string
  tone: WeatherTone
  iconCondition: string
  backdropCondition: string
}

/**
 * Human headline for the widget. WeatherAPI's 1063 "Patchy rain nearby" is a
 * forecast-nearby flag that routinely arrives with 0 mm of rain, low rain
 * chance and a 35°C feels-like temperature in Ghana. Showing that raw text as
 * the headline makes a hot day look like a washout, so lead with what the
 * traveller will actually feel and only mention rain when it is meaningful.
 */
export function weatherHeadline(input: WeatherHeadlineInput): WeatherHeadline {
  const condition = String(input.condition || 'cloudy').toLowerCase()
  const temp = Number(input.temperatureC ?? 0)
  const feels = Number(input.feelsLikeC ?? input.temperatureC ?? 0)
  const hot = temp >= 32 || feels >= 34
  const chance = Number(input.precipitationChance ?? 0)
  const daily = String(input.dailyCondition || '').toLowerCase()
  const isDay = input.isDay !== false

  if (condition === 'patchy_rain') {
    const precip = Number(input.precipitationMm ?? 0)
    if (precip >= 0.5) {
      return {
        key: 'tourDetail.weather.headline.lightRainNearby',
        defaultLabel: 'Light rain nearby',
        tone: 'rain',
        iconCondition: 'drizzle',
        backdropCondition: 'drizzle',
      }
    }
    if (chance >= 50) {
      return {
        key: hot
          ? 'tourDetail.weather.headline.hotShowers'
          : 'tourDetail.weather.headline.scatteredShowers',
        defaultLabel: hot ? 'Hot with scattered showers' : 'Scattered showers nearby',
        tone: 'cloud',
        iconCondition: 'drizzle',
        backdropCondition: 'drizzle',
      }
    }
    if (daily === 'clear' || chance <= 25) {
      const key = isDay
        ? hot
          ? 'tourDetail.weather.headline.hotSunny'
          : 'tourDetail.weather.headline.mostlySunny'
        : hot
          ? 'tourDetail.weather.headline.warmClearNight'
          : 'tourDetail.weather.headline.clearSky'
      return {
        key,
        defaultLabel: isDay
          ? hot
            ? 'Hot & sunny'
            : 'Mostly sunny'
          : hot
            ? 'Warm & clear'
            : 'Clear skies',
        tone: 'sun',
        iconCondition: 'clear',
        backdropCondition: 'clear',
      }
    }
    const key = isDay
      ? hot
        ? 'tourDetail.weather.headline.hotIsolatedShowers'
        : 'tourDetail.weather.headline.isolatedShowers'
      : hot
        ? 'tourDetail.weather.headline.warmIsolatedShowers'
        : 'tourDetail.weather.headline.nightIsolatedShowers'
    return {
      key,
      defaultLabel: isDay
        ? hot
          ? 'Hot with isolated showers'
          : 'Isolated showers nearby'
        : hot
          ? 'Warm with isolated showers'
          : 'Isolated showers',
      tone: 'sun',
      iconCondition: 'patchy_rain',
      backdropCondition: 'partly_cloudy',
    }
  }

  if (condition === 'haze') {
    return {
      key: hot ? 'tourDetail.weather.headline.hotHaze' : 'tourDetail.weather.condition.haze',
      defaultLabel: hot ? 'Hot & hazy' : 'Haze',
      tone: 'haze',
      iconCondition: 'haze',
      backdropCondition: 'haze',
    }
  }

  const providerText = input.conditionText || ''
  const nightSafeText =
    !isDay && condition === 'clear' && /sun/i.test(providerText) ? 'Clear' : providerText

  return {
    key: `tourDetail.weather.condition.${condition}`,
    defaultLabel: nightSafeText || WEATHER_CONDITION_LABELS[condition] || 'Current weather',
    tone: weatherTone(condition),
    iconCondition: condition,
    backdropCondition: condition,
  }
}

export interface WeatherTipInput {
  condition?: string | null
  temperatureC?: number | null
  precipitationChance?: number | null
  precipitationMm?: number | null
  uvIndex?: number | null
}

/** Small advisory line shown in the expanded panel — never a cancellation promise. */
export function weatherTip(input: WeatherTipInput): { key: string; defaultValue: string } {
  const condition = String(input.condition || '').toLowerCase()
  const uv = input.uvIndex ?? 0
  const rainChance = input.precipitationChance ?? 0
  const temp = input.temperatureC ?? 0

  if (condition === 'thunderstorm') {
    return {
      key: 'tourDetail.weather.tipStorm',
      defaultValue: 'Thunderstorms are possible. Watch the sky and follow your guide’s lead.',
    }
  }
  if (condition === 'snow' || condition === 'sleet' || condition === 'freezing_rain') {
    return {
      key: 'tourDetail.weather.tipCold',
      defaultValue: 'It’s cold out there. Bring a warm layer.',
    }
  }
  if (condition === 'rain' || condition === 'drizzle' || rainChance >= 60) {
    return {
      key: 'tourDetail.weather.tipRain',
      defaultValue: 'Rain is likely. Bring a light jacket or umbrella.',
    }
  }
  if (condition === 'patchy_rain' && ((input.precipitationMm ?? 0) >= 0.5 || rainChance >= 40)) {
    return {
      key: 'tourDetail.weather.tipPatchyRain',
      defaultValue: 'Patchy rain may pass through. A light rain layer is worth packing.',
    }
  }
  if (condition === 'haze') {
    return {
      key: 'tourDetail.weather.tipHaze',
      defaultValue: 'Hazy today. Sensitive travellers may want a mask and a slower pace outdoors.',
    }
  }
  if (uv >= 8) {
    return {
      key: 'tourDetail.weather.tipUv',
      defaultValue: 'UV is high. Wear sunscreen, a hat, and carry water.',
    }
  }
  if (temp >= 33) {
    return {
      key: 'tourDetail.weather.tipHeat',
      defaultValue: 'It’s hot. Carry water and plan shade breaks.',
    }
  }
  if (condition === 'clear' || condition === 'partly_cloudy' || condition === 'patchy_rain') {
    return {
      key: 'tourDetail.weather.tipGood',
      defaultValue: 'Good conditions for sightseeing. Light layers should be enough.',
    }
  }
  return {
    key: 'tourDetail.weather.tipMild',
    defaultValue: 'Mild out. A light layer is usually enough.',
  }
}

export type WeatherUnit = 'C' | 'F'

export function convertTemperature(valueC: number, unit: WeatherUnit): number {
  return unit === 'F' ? (valueC * 9) / 5 + 32 : valueC
}

export function formatTemp(valueC: number | null | undefined, unit: WeatherUnit): string {
  if (valueC == null || !Number.isFinite(Number(valueC))) return '—'
  return `${Math.round(convertTemperature(Number(valueC), unit))}°${unit}`
}

export function formatTempParts(
  valueC: number | null | undefined,
  unit: WeatherUnit,
): { value: string; unit: string } {
  if (valueC == null || !Number.isFinite(Number(valueC))) return { value: '—', unit: '' }
  return {
    value: String(Math.round(convertTemperature(Number(valueC), unit))),
    unit: `°${unit}`,
  }
}

export function formatTempC(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  return `${Math.round(Number(value))}°C`
}

export function formatTempF(valueC: number | null | undefined): string | null {
  if (valueC == null || !Number.isFinite(Number(valueC))) return null
  return `${Math.round((Number(valueC) * 9) / 5 + 32)}°F`
}

export function formatWind(kph: number | null | undefined, unit: WeatherUnit): string {
  if (kph == null || !Number.isFinite(Number(kph))) return '—'
  if (unit === 'F') return `${Math.round(Number(kph) * 0.621371)} mph`
  return `${Math.round(Number(kph))} km/h`
}

export function formatPrecip(mm: number | null | undefined, unit: WeatherUnit): string {
  if (mm == null || !Number.isFinite(Number(mm))) return '—'
  if (unit === 'F') {
    const value = Number(mm)
    if (value === 0) return '0 in'
    const inches = value / 25.4
    if (inches < 0.01) return '<0.01 in'
    return `${inches.toFixed(2)} in`
  }
  return `${Number(mm)} mm`
}

/** Local hour label in the tour location's timezone (e.g. "1 PM" / "Now"). */
export function formatHour(
  iso: string | null | undefined,
  timezone: string,
  nowLabel = 'Now',
  isFirst = false,
  locale = 'en',
): string {
  if (isFirst) return nowLabel
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      timeZone: timezone || 'Africa/Accra',
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).format(date)
  }
}

/** "Today", "Tomorrow", or a short weekday from a YYYY-MM-DD date. */
export function formatDayLabel(
  date: string | null | undefined,
  index: number,
  todayLabel: string,
  tomorrowLabel: string,
  locale = 'en',
): string {
  if (index === 0) return todayLabel
  if (index === 1) return tomorrowLabel
  if (!date) return ''
  const parsed = new Date(`${date}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return date
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(parsed)
  } catch {
    return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(parsed)
  }
}

/** Minutes since the provider's observation time, clamped at zero. */
export function updatedAgeMinutes(observedAt: string | null | undefined, now = Date.now()): number | null {
  if (!observedAt) return null
  const ts = Date.parse(observedAt)
  if (Number.isNaN(ts)) return null
  return Math.max(0, Math.floor((now - ts) / 60_000))
}

export function formatRelativeUpdated(
  observedAt: string | null | undefined,
  justNowLabel = 'Updated just now',
  now = Date.now(),
): string {
  const minutes = updatedAgeMinutes(observedAt, now)
  if (minutes == null) return ''
  if (minutes < 1) return justNowLabel
  if (minutes < 60) return `Updated ${minutes} min ago`
  return `Updated ${Math.floor(minutes / 60)} hr ago`
}
