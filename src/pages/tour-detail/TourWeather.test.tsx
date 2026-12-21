import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { TourWeatherData } from '../../hooks/useTourWeather'

const hookState = vi.hoisted(() => ({
  value: { data: undefined as TourWeatherData | undefined, isLoading: false },
}))

vi.mock('../../hooks/useTourWeather', () => ({
  useTourWeather: () => hookState.value,
}))

import TourWeather from './TourWeather'

const weatherData: TourWeatherData = {
  available: true,
  location: {
    name: 'Accra',
    region: 'Greater Accra',
    latitude: 5.6037,
    longitude: -0.187,
    precision: 'city',
    timezone: 'Africa/Accra',
  },
  current: {
    temperatureC: 29.4,
    feelsLikeC: 33.1,
    condition: 'partly_cloudy',
    conditionCode: 1003,
    conditionText: 'Partly cloudy',
    isDay: true,
    humidity: 74,
    windKph: 14.2,
    windDirection: 'SW',
    precipitationMm: 0.2,
    uvIndex: 8,
    observedAt: '2026-12-20T12:00:00.000Z',
  },
  hourly: [
    {
      time: '2026-12-20T12:00:00.000Z',
      temperatureC: 29,
      condition: 'partly_cloudy',
      conditionCode: 1003,
      isDay: true,
      precipitationChance: 20,
    },
    {
      time: '2026-12-20T13:00:00.000Z',
      temperatureC: 31,
      condition: 'rain',
      conditionCode: 1183,
      isDay: true,
      precipitationChance: 60,
    },
  ],
  daily: [
    {
      date: '2026-12-20',
      condition: 'partly_cloudy',
      conditionCode: 1003,
      highC: 32.4,
      lowC: 26.1,
      precipitationChance: 20,
      uvIndexMax: 9,
    },
    {
      date: '2026-12-21',
      condition: 'rain',
      conditionCode: 1183,
      highC: 30,
      lowC: 25,
      precipitationChance: 70,
      uvIndexMax: 6,
    },
  ],
  fetchedAt: new Date().toISOString(),
  provider: { name: 'WeatherAPI.com', url: 'https://www.weatherapi.com/' },
}

beforeEach(() => {
  cleanup()
  hookState.value = { data: weatherData, isLoading: false }
})

describe('TourWeather', () => {
  it('renders nothing while loading so an unavailable response never flashes', () => {
    hookState.value = { data: undefined, isLoading: true }
    const { container } = render(<TourWeather slug="accra-tour" />)
    expect(container.firstChild).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('renders nothing when weather is unavailable', () => {
    hookState.value = { data: { available: false }, isLoading: false }
    const { container } = render(<TourWeather slug="accra-tour" />)
    expect(container.firstChild).toBeNull()
  })

  it('shows the current weather chip and expands the forecast panel', () => {
    render(<TourWeather slug="accra-tour" />)

    const chip = screen.getByRole('button', { name: /29°C.*Partly cloudy.*Accra/i })
    expect(chip).toHaveAttribute('aria-expanded', 'false')
    expect(chip).toHaveTextContent('Forecast')

    fireEvent.click(chip)

    expect(chip).toHaveAttribute('aria-expanded', 'true')
    const panel = screen.getByRole('region', { name: /Current weather and forecast/i })
    expect(panel).toHaveTextContent('Weather in Accra')
    expect(panel).toHaveTextContent('85°F')
    expect(panel).toHaveTextContent('Feels like 33°C')
    expect(panel).toHaveTextContent('Humidity 74%')
    expect(panel).toHaveTextContent('Wind 14 km/h')
    expect(panel).toHaveTextContent('UV 8')
    expect(panel).toHaveTextContent('Next hours')
    expect(panel).toHaveTextContent('Next days')
    expect(panel).toHaveTextContent('High UV today')
    expect(panel).toHaveTextContent('Weather data by WeatherAPI.com')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('region', { name: /Current weather and forecast/i })).toBeNull()
    expect(chip).toHaveAttribute('aria-expanded', 'false')
  })

  it('switches to the moonlit night treatment after dark', () => {
    hookState.value = {
      data: {
        ...weatherData,
        current: {
          ...weatherData.current!,
          condition: 'clear',
          conditionCode: 1000,
          conditionText: 'Sunny',
          isDay: false,
        },
      },
      isLoading: false,
    }
    const { container } = render(<TourWeather slug="accra-tour" />)
    expect(container.querySelector('.tour-weather')?.className).toContain('tour-weather--night')
    expect(screen.getByRole('button')).toHaveTextContent('Clear')
  })

  it('labels meeting-point precision honestly', () => {
    hookState.value = {
      data: {
        ...weatherData,
        location: { ...weatherData.location!, precision: 'meeting_point' },
      },
      isLoading: false,
    }
    render(<TourWeather slug="accra-tour" />)
    fireEvent.click(screen.getByRole('button', { name: /29°C/i }))
    expect(screen.getByRole('region')).toHaveTextContent('Weather at the meeting point')
  })

  it('renders nothing without a slug', () => {
    const { container } = render(<TourWeather slug={null} />)
    expect(container.firstChild).toBeNull()
  })
})
