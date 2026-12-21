import { describe, expect, it } from 'vitest'
import {
  WEATHER_CONDITION_LABELS,
  formatDayLabel,
  formatHour,
  formatTempC,
  formatTempF,
  weatherConditionLabel,
  weatherIcon,
  weatherTip,
  weatherTone,
} from './weather'

describe('weather helpers', () => {
  it('maps conditions to labels, tones and icons', () => {
    expect(weatherConditionLabel('partly_cloudy')).toBe('Partly cloudy')
    expect(weatherConditionLabel('unknown', 'Patchy rain')).toBe('Patchy rain')
    expect(weatherConditionLabel('unknown')).toBe('Current weather')
    expect(weatherTone('clear')).toBe('sun')
    expect(weatherTone('thunderstorm')).toBe('storm')
    expect(weatherTone('drizzle')).toBe('rain')
    expect(weatherTone('snow')).toBe('snow')
    expect(weatherTone('cloudy')).toBe('cloud')
    expect(weatherIcon('clear', true)).not.toBe(weatherIcon('clear', false))
    expect(Object.keys(WEATHER_CONDITION_LABELS)).toContain('rain')
    expect(WEATHER_CONDITION_LABELS.patchy_rain).toBe('Patchy rain nearby')
    expect(weatherTone('patchy_rain')).toBe('cloud')
    expect(weatherTone('haze')).toBe('cloud')
  })

  it('formats temperatures in Celsius and Fahrenheit', () => {
    expect(formatTempC(29.4)).toBe('29°C')
    expect(formatTempC(null)).toBe('—')
    expect(formatTempF(29)).toBe('84°F')
    expect(formatTempF(null)).toBeNull()
  })

  it('picks a travel tip from the dominant condition', () => {
    expect(weatherTip({ condition: 'thunderstorm' }).key).toBe('tourDetail.weather.tipStorm')
    expect(weatherTip({ condition: 'rain' }).key).toBe('tourDetail.weather.tipRain')
    expect(weatherTip({ condition: 'clear', precipitationChance: 70 }).key).toBe('tourDetail.weather.tipRain')
    expect(weatherTip({ condition: 'clear', uvIndex: 9 }).key).toBe('tourDetail.weather.tipUv')
    expect(weatherTip({ condition: 'clear', temperatureC: 34 }).key).toBe('tourDetail.weather.tipHeat')
    expect(weatherTip({ condition: 'clear', temperatureC: 28, uvIndex: 5 }).key).toBe(
      'tourDetail.weather.tipGood',
    )
  })

  it('formats local hours and day labels', () => {
    const iso = '2026-12-20T13:00:00.000Z'
    expect(formatHour(iso, 'Africa/Accra')).toMatch(/1\s?pm/i)
    expect(formatHour(iso, 'Africa/Accra', 'Now', true)).toBe('Now')
    expect(formatDayLabel('2026-12-20', 0, 'Today', 'Tomorrow')).toBe('Today')
    expect(formatDayLabel('2026-12-21', 1, 'Today', 'Tomorrow')).toBe('Tomorrow')
    expect(formatDayLabel('2026-12-22', 2, 'Today', 'Tomorrow')).not.toBe('')
  })
})
