import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react'

export type WeatherTone = 'sun' | 'cloud' | 'rain' | 'storm' | 'snow'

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
    case 'fog':
      return CloudFog
    case 'drizzle':
      return CloudDrizzle
    case 'rain':
    case 'freezing_rain':
      return CloudRain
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
    case 'thunderstorm':
      return 'storm'
    case 'snow':
    case 'sleet':
      return 'snow'
    case 'cloudy':
    case 'haze':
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
        key: 'tourDetail.weather.headline.hotShowers',
        defaultLabel: hot ? 'Hot with scattered showers' : 'Scattered showers nearby',
        tone: 'cloud',
        iconCondition: 'drizzle',
        backdropCondition: 'cloudy',
      }
    }
    if (daily === 'clear' || chance <= 25) {
      return {
        key: 'tourDetail.weather.headline.hotSunny',
        defaultLabel: hot ? 'Hot & sunny' : 'Mostly sunny',
        tone: 'sun',
        iconCondition: 'clear',
        backdropCondition: 'clear',
      }
    }
    return {
      key: 'tourDetail.weather.headline.hotIsolatedShowers',
      defaultLabel: hot ? 'Hot with isolated showers' : 'Isolated showers nearby',
      tone: 'sun',
      iconCondition: 'patchy_rain',
      backdropCondition: 'partly_cloudy',
    }
  }

  if (condition === 'haze') {
    return {
      key: 'tourDetail.weather.headline.hotHaze',
      defaultLabel: hot ? 'Hot & hazy' : 'Haze',
      tone: 'cloud',
      iconCondition: 'cloudy',
      backdropCondition: 'cloudy',
    }
  }

  return {
    key: `tourDetail.weather.condition.${condition}`,
    defaultLabel: input.conditionText || WEATHER_CONDITION_LABELS[condition] || 'Current weather',
    tone: weatherTone(condition),
    iconCondition: condition,
    backdropCondition: condition,
  }
}

export interface WeatherTipInput {
  condition?: string | null
  temperatureC?: number | null
  precipitationChance?: number | null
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
      defaultValue: 'Thunderstorms are possible — keep an eye on the sky and follow your guide’s advice.',
    }
  }
  if (condition === 'snow' || condition === 'sleet' || condition === 'freezing_rain') {
    return {
      key: 'tourDetail.weather.tipCold',
      defaultValue: 'Cold, wintry conditions — bring a warm layer.',
    }
  }
  if (condition === 'rain' || condition === 'drizzle' || rainChance >= 60) {
    return {
      key: 'tourDetail.weather.tipRain',
      defaultValue: 'Rain is likely — bring a light rain jacket or umbrella.',
    }
  }
  if (condition === 'patchy_rain') {
    return {
      key: 'tourDetail.weather.tipPatchyRain',
      defaultValue: 'Patchy rain is possible nearby — keep a light rain layer handy.',
    }
  }
  if (uv >= 8) {
    return {
      key: 'tourDetail.weather.tipUv',
      defaultValue: 'High UV today — sunscreen, a hat and drinking water recommended.',
    }
  }
  if (temp >= 33) {
    return {
      key: 'tourDetail.weather.tipHeat',
      defaultValue: 'Hot conditions — carry water and plan shade breaks.',
    }
  }
  if (condition === 'clear' || condition === 'partly_cloudy') {
    return {
      key: 'tourDetail.weather.tipGood',
      defaultValue: 'Good conditions for sightseeing — comfortable layers should be enough.',
    }
  }
  return {
    key: 'tourDetail.weather.tipMild',
    defaultValue: 'Mild conditions — light layers are usually enough.',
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

/** Local hour label in the tour location's timezone (e.g. "1 PM" / "Now"). */
export function formatHour(iso: string | null | undefined, timezone: string, nowLabel = 'Now', isFirst = false): string {
  if (isFirst) return nowLabel
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      hour12: true,
      timeZone: timezone || 'Africa/Accra',
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', hour12: true }).format(date)
  }
}

/** "Today", "Tomorrow", or a short weekday from a YYYY-MM-DD date. */
export function formatDayLabel(
  date: string | null | undefined,
  index: number,
  todayLabel: string,
  tomorrowLabel: string,
): string {
  if (index === 0) return todayLabel
  if (index === 1) return tomorrowLabel
  if (!date) return ''
  const parsed = new Date(`${date}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return date
  return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(parsed)
}

export function formatRelativeUpdated(fetchedAt: string | null | undefined, justNowLabel = 'Updated just now'): string {
  if (!fetchedAt) return ''
  const ts = Date.parse(fetchedAt)
  if (Number.isNaN(ts)) return ''
  const minutes = Math.max(0, Math.round((Date.now() - ts) / 60000))
  if (minutes < 1) return justNowLabel
  return `Updated ${minutes} min ago`
}
