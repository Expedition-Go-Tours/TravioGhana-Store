import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { LocationSearchProvider, useLocationSearch } from './LocationSearchContext'
import { resetPendingWrites } from '../lib/consentGatedStorage'
import { clearConsent, writeConsent } from '../lib/cookieConsent'

const STORAGE_KEY = 'expedition_go_location_search'

function Probe() {
  const { currentLocation, previousLocations, setLocation } = useLocationSearch()
  return (
    <div>
      <div data-testid="state">{JSON.stringify({ currentLocation, previousLocations })}</div>
      {['Kumasi', 'Accra', 'Tamale'].map((location) => (
        <button key={location} type="button" onClick={() => setLocation(location)}>
          {location}
        </button>
      ))}
    </div>
  )
}

function renderProbe() {
  return render(
    <LocationSearchProvider>
      <Probe />
    </LocationSearchProvider>,
  )
}

beforeEach(() => {
  resetPendingWrites()
  clearConsent()
  window.localStorage.removeItem(STORAGE_KEY)
})

describe('LocationSearchContext', () => {
  it('shifts the previous current into history and keeps two entries', () => {
    renderProbe()

    fireEvent.click(screen.getByRole('button', { name: 'Kumasi' }))
    fireEvent.click(screen.getByRole('button', { name: 'Accra' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tamale' }))

    expect(screen.getByTestId('state')).toHaveTextContent(
      '{"currentLocation":"Tamale","previousLocations":["Accra","Kumasi"]}',
    )
  })

  it('does not repeat the chosen place when restored history had no current', () => {
    writeConsent({ functional: true }, 'preferences')
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ currentLocation: null, previousLocations: ['Kumasi', 'Accra'] }),
    )
    renderProbe()

    fireEvent.click(screen.getByRole('button', { name: 'Kumasi' }))

    expect(screen.getByTestId('state')).toHaveTextContent(
      '{"currentLocation":"Kumasi","previousLocations":["Accra"]}',
    )
  })
})
