import { describe, expect, it } from 'vitest'
import {
  WEATHER_CONDITION_LABELS,
  formatDayLabel,
  formatHour,
  formatTempC,
  formatTempF,
  weatherConditionLabel,
  weatherHeadline,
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

  it('turns hot patchy-rain forecasts into a human headline', () => {
    expect(
      weatherHeadline({
        condition: 'patchy_rain',
        temperatureC: 32,
        feelsLikeC: 36,
        precipitationMm: 0,
        precipitationChance: 17,
        dailyCondition: 'clear',
      }),
    ).toMatchObject({
      defaultLabel: 'Hot & sunny',
      tone: 'sun',
      iconCondition: 'clear',
      backdropCondition: 'clear',
    })
    expect(
      weatherHeadline({
        condition: 'patchy_rain',
        temperatureC: 32,
        feelsLikeC: 36,
        precipitationMm: 0.1,
        precipitationChance: 36,
        dailyCondition: 'patchy_rain',
      }),
    ).toMatchObject({
      defaultLabel: 'Hot with isolated showers',
      tone: 'sun',
      iconCondition: 'patchy_rain',
      backdropCondition: 'partly_cloudy',
    })
    expect(
      weatherHeadline({
        condition: 'patchy_rain',
        temperatureC: 32,
        feelsLikeC: 36,
        precipitationMm: 0.1,
        precipitationChance: 60,
        dailyCondition: 'patchy_rain',
      }),
    ).toMatchObject({
      defaultLabel: 'Hot with scattered showers',
      tone: 'cloud',
      iconCondition: 'drizzle',
      backdropCondition: 'cloudy',
    })
    expect(
      weatherHeadline({
        condition: 'patchy_rain',
        temperatureC: 30,
        feelsLikeC: 33,
        precipitationMm: 1.2,
        precipitationChance: 40,
      }),
    ).toMatchObject({
      defaultLabel: 'Light rain nearby',
      tone: 'rain',
      backdropCondition: 'drizzle',
    })
    expect(weatherHeadline({ condition: 'haze', temperatureC: 36, feelsLikeC: 38 })).toMatchObject({
      defaultLabel: 'Hot & hazy',
      tone: 'cloud',
    })
    expect(
      weatherHeadline({ condition: 'clear', conditionText: 'Sunny', temperatureC: 32 }),
    ).toMatchObject({ defaultLabel: 'Sunny', tone: 'sun', backdropCondition: 'clear' })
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
