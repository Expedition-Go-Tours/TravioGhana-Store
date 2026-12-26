import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { TourWeatherData } from '../../hooks/useTourWeather'

const hookState = vi.hoisted(() => ({
  value: { data: undefined as TourWeatherData | undefined, isLoading: false },
}))

vi.mock('../../hooks/useTourWeather', () => ({
  useEntityWeather: () => hookState.value,
}))

import TourWeather from './TourWeather'

function makeWeatherData(): TourWeatherData {
  const now = new Date().toISOString()
  return {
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
      observedAt: now,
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
    fetchedAt: now,
    provider: { name: 'WeatherAPI.com', url: 'https://www.weatherapi.com/' },
  }
}

let weatherData: TourWeatherData

beforeEach(() => {
  cleanup()
  window.localStorage.clear()
  weatherData = makeWeatherData()
  hookState.value = { data: weatherData, isLoading: false }
})

afterEach(() => {
  cleanup()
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

  it('renders with geo coordinates (no slug) for place and restaurant detail', () => {
    const { container } = render(
      <TourWeather coords={{ lat: 5.55, lng: -0.19, name: 'Cape Coast Castle', region: 'Central' }} />,
    )
    expect(container.firstChild).not.toBeNull()
    expect(screen.getByText('Forecast')).toBeTruthy()
  })

  it('shows the current weather chip and expands the forecast dialog', () => {
    render(<TourWeather slug="accra-tour" />)

    const chip = screen.getByRole('button', { name: /29°C.*Partly cloudy.*Accra/i })
    expect(chip).toHaveAttribute('aria-expanded', 'false')
    expect(chip).toHaveTextContent('Forecast')

    fireEvent.click(chip)

    expect(chip).toHaveAttribute('aria-expanded', 'true')
    const panel = screen.getByRole('dialog', { name: /Current weather and forecast/i })
    expect(panel).toHaveTextContent('Weather in Accra')
    expect(panel).toHaveTextContent('Updated just now')
    expect(panel).toHaveTextContent('Feels like 33°C')
    expect(panel).toHaveTextContent('Humidity 74%')
    expect(panel).toHaveTextContent('Wind 14 km/h')
    expect(panel).toHaveTextContent('Rain 0.2 mm')
    expect(panel).toHaveTextContent('UV 8')
    expect(panel).toHaveTextContent('Next hours')
    expect(panel).toHaveTextContent('Next days')
    expect(panel).toHaveTextContent('UV is high')
    expect(panel).toHaveTextContent('Weather data by WeatherAPI.com')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: /Current weather and forecast/i })).toBeNull()
    expect(chip).toHaveAttribute('aria-expanded', 'false')
  })

  it('bases freshness on the provider observation time, not our fetch time', () => {
    hookState.value = {
      data: {
        ...weatherData,
        fetchedAt: new Date().toISOString(),
        current: {
          ...weatherData.current!,
          observedAt: new Date(Date.now() - 2 * 60 * 60_000).toISOString(),
        },
      },
      isLoading: false,
    }
    render(<TourWeather slug="accra-tour" />)
    fireEvent.click(screen.getByRole('button', { name: /29°C/i }))
    const panel = screen.getByRole('dialog')
    expect(panel).toHaveTextContent('Updated 2 hr ago')
    expect(panel).not.toHaveTextContent('Updated just now')
  })

  it('switches °C / °F, converts values and remembers the preference', () => {
    const first = render(<TourWeather slug="accra-tour" />)
    fireEvent.click(screen.getByRole('button', { name: /29°C/i }))
    const panel = screen.getByRole('dialog')
    expect(panel).toHaveTextContent('29°C')
    expect(panel).toHaveTextContent('Wind 14 km/h')
    expect(panel).toHaveTextContent('Rain 0.2 mm')

    fireEvent.click(within(panel).getByRole('button', { name: '°F' }))
    expect(panel).toHaveTextContent('85°F')
    expect(panel).toHaveTextContent('Wind 9 mph')
    expect(panel).toHaveTextContent('Rain <0.01 in')
    expect(window.localStorage.getItem('travio:weather-unit')).toBe('F')

    first.unmount()
    render(<TourWeather slug="accra-tour" />)
    expect(screen.getByRole('button', { name: /85°F.*Partly cloudy.*Accra/i })).toBeInTheDocument()
  })

  it('lets visitors select an hour and a day for detail', () => {
    render(<TourWeather slug="accra-tour" />)
    fireEvent.click(screen.getByRole('button', { name: /29°C/i }))
    const panel = screen.getByRole('dialog')

    const firstHour = within(panel).getByRole('button', { name: /Now.*Partly cloudy.*29°C/i })
    const rainHour = within(panel).getByRole('button', { name: /1\s?PM.*Rain.*31°C/i })
    expect(firstHour).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(rainHour)
    expect(rainHour).toHaveAttribute('aria-pressed', 'true')
    expect(panel).toHaveTextContent(/1 PM\s*Rain\s*31°C · 60% chance of rain/)

    const tomorrow = within(panel).getByRole('button', {
      name: /Tomorrow.*Rain.*High 30°C.*Low 25°C/i,
    })
    fireEvent.click(tomorrow)
    expect(tomorrow).toHaveAttribute('aria-pressed', 'true')
    expect(panel).toHaveTextContent(
      /Tomorrow\s*Rain\s*High 30°C · Low 25°C · 70% chance of rain · UV 6/,
    )
  })

  it('supports arrow-key navigation between forecast hours', () => {
    render(<TourWeather slug="accra-tour" />)
    fireEvent.click(screen.getByRole('button', { name: /29°C/i }))
    const panel = screen.getByRole('dialog')
    const firstHour = within(panel).getByRole('button', { name: /Now.*Partly cloudy.*29°C/i })
    const rainHour = within(panel).getByRole('button', { name: /1\s?PM.*Rain.*31°C/i })
    firstHour.focus()
    fireEvent.keyDown(firstHour, { key: 'ArrowRight' })
    expect(rainHour).toHaveAttribute('aria-pressed', 'true')
    expect(document.activeElement).toBe(rainHour)
  })

  it('closes from the close button and from an outside click', () => {
    render(<TourWeather slug="accra-tour" />)
    const chip = screen.getByRole('button', { name: /29°C/i })
    fireEvent.click(chip)
    fireEvent.click(screen.getByRole('button', { name: /Close forecast/i }))
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(chip)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes the mobile sheet on a downward swipe from the top', () => {
    render(<TourWeather slug="accra-tour" />)
    fireEvent.click(screen.getByRole('button', { name: /29°C/i }))
    const panel = screen.getByRole('dialog')
    fireEvent.touchStart(panel, { touches: [{ clientX: 100, clientY: 100 }] })
    fireEvent.touchMove(panel, { touches: [{ clientX: 102, clientY: 200 }] })
    fireEvent.touchEnd(panel)
    expect(screen.queryByRole('dialog')).toBeNull()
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
    expect(screen.getByRole('dialog')).toHaveTextContent('Weather at the meeting point')
  })

  it('renders nothing without a slug', () => {
    const { container } = render(<TourWeather slug={null} />)
    expect(container.firstChild).toBeNull()
  })
})
