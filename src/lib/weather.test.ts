import { describe, expect, it } from 'vitest'
import {
  WEATHER_CONDITION_LABELS,
  formatDayLabel,
  formatHour,
  formatPrecip,
  formatRelativeUpdated,
  formatTemp,
  formatTempC,
  formatTempF,
  formatTempParts,
  formatWind,
  updatedAgeMinutes,
  weatherConditionLabel,
  weatherHeadline,
  weatherIcon,
  weatherScene,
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
    expect(weatherTone('haze')).toBe('haze')
    expect(weatherIcon('haze', true)).toBeTruthy()
    expect(weatherScene('clear', true)).toBe('clear-day')
    expect(weatherScene('clear', false)).toBe('clear-night')
    expect(weatherScene('partly_cloudy', true)).toBe('partly-day')
    expect(weatherScene('partly_cloudy', false)).toBe('partly-night')
    expect(weatherScene('haze')).toBe('haze')
    expect(weatherScene('freezing_rain')).toBe('freezing-rain')
    expect(weatherScene('thunderstorm')).toBe('storm')
    expect(weatherScene('unknown')).toBe('cloudy')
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
      backdropCondition: 'drizzle',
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
      tone: 'haze',
      iconCondition: 'haze',
      backdropCondition: 'haze',
    })
    expect(
      weatherHeadline({ condition: 'clear', conditionText: 'Sunny', temperatureC: 32 }),
    ).toMatchObject({ defaultLabel: 'Sunny', tone: 'sun', backdropCondition: 'clear' })
    expect(
      weatherHeadline({
        condition: 'clear',
        conditionText: 'Sunny',
        temperatureC: 27,
        isDay: false,
      }),
    ).toMatchObject({ defaultLabel: 'Clear', tone: 'sun', backdropCondition: 'clear' })
    // Patchy rain after dark should not claim the sun is out.
    expect(
      weatherHeadline({
        condition: 'patchy_rain',
        temperatureC: 30,
        feelsLikeC: 34,
        precipitationMm: 0,
        precipitationChance: 15,
        dailyCondition: 'clear',
        isDay: false,
      }),
    ).toMatchObject({
      defaultLabel: 'Warm & clear',
      tone: 'sun',
      backdropCondition: 'clear',
    })
  })

  it('formats temperatures in Celsius and Fahrenheit', () => {
    expect(formatTempC(29.4)).toBe('29°C')
    expect(formatTempC(null)).toBe('—')
    expect(formatTempF(29)).toBe('84°F')
    expect(formatTempF(null)).toBeNull()
    expect(formatTemp(29.4, 'C')).toBe('29°C')
    expect(formatTemp(29.4, 'F')).toBe('85°F')
    expect(formatTemp(null, 'F')).toBe('—')
    expect(formatTempParts(29.4, 'C')).toEqual({ value: '29', unit: '°C' })
    expect(formatTempParts(29.4, 'F')).toEqual({ value: '85', unit: '°F' })
    expect(formatTempParts(null, 'C')).toEqual({ value: '—', unit: '' })
  })

  it('converts wind and rain with the selected unit', () => {
    expect(formatWind(14.2, 'C')).toBe('14 km/h')
    expect(formatWind(14.2, 'F')).toBe('9 mph')
    expect(formatWind(null, 'C')).toBe('—')
    expect(formatPrecip(0.2, 'C')).toBe('0.2 mm')
    expect(formatPrecip(25.4, 'F')).toBe('1.00 in')
    expect(formatPrecip(0.1, 'F')).toBe('<0.01 in')
    expect(formatPrecip(0, 'F')).toBe('0 in')
    expect(formatPrecip(null, 'F')).toBe('—')
  })

  it('describes freshness from the observation timestamp', () => {
    const now = Date.parse('2026-12-21T12:00:00.000Z')
    expect(updatedAgeMinutes('2026-12-21T11:58:30.000Z', now)).toBe(1)
    expect(updatedAgeMinutes('2026-12-21T12:05:00.000Z', now)).toBe(0)
    expect(updatedAgeMinutes(null, now)).toBeNull()
    expect(formatRelativeUpdated('2026-12-21T12:00:00.000Z', 'Updated just now', now)).toBe(
      'Updated just now',
    )
    expect(formatRelativeUpdated('2026-12-21T11:55:00.000Z', 'Updated just now', now)).toBe(
      'Updated 5 min ago',
    )
    expect(formatRelativeUpdated('2026-12-21T09:00:00.000Z', 'Updated just now', now)).toBe(
      'Updated 3 hr ago',
    )
    expect(formatRelativeUpdated(null, 'Updated just now', now)).toBe('')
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
    // Hot, dry patchy-rain days should not show a rain advisory.
    expect(
      weatherTip({ condition: 'patchy_rain', temperatureC: 28, precipitationChance: 15, uvIndex: 5 }).key,
    ).toBe('tourDetail.weather.tipGood')
    expect(
      weatherTip({ condition: 'patchy_rain', temperatureC: 28, precipitationChance: 45, uvIndex: 5 }).key,
    ).toBe('tourDetail.weather.tipPatchyRain')
    expect(weatherTip({ condition: 'haze', temperatureC: 30, uvIndex: 5 }).key).toBe(
      'tourDetail.weather.tipHaze',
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
