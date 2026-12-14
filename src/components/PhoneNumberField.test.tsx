import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PhoneNumberField from './PhoneNumberField'

function Harness({
  initialCountry = '+233',
  initialNumber = '',
  allowEmpty = true,
  error = null,
}: {
  initialCountry?: string
  initialNumber?: string
  allowEmpty?: boolean
  error?: string | null
}) {
  const [countryCode, setCountryCode] = useState(initialCountry)
  const [nationalNumber, setNationalNumber] = useState(initialNumber)
  return (
    <PhoneNumberField
      label="Phone number"
      countryCode={countryCode}
      nationalNumber={nationalNumber}
      onCountryCodeChange={setCountryCode}
      onNationalNumberChange={setNationalNumber}
      allowEmpty={allowEmpty}
      error={error}
    />
  )
}

describe('PhoneNumberField', () => {
  it('renders the full country calling code list with Ghana as default', () => {
    render(<Harness />)
    const select = screen.getByLabelText('Country calling code') as HTMLSelectElement
    expect(select.value).toBe('+233')
    expect(select.options.length).toBeGreaterThan(100)
    expect(Array.from(select.options).some((option) => option.textContent === 'United Kingdom (+44)'))
      .toBe(true)
  })

  it('updates the country code and national number', () => {
    render(<Harness />)
    const input = screen.getByLabelText('Phone number') as HTMLInputElement
    fireEvent.change(screen.getByLabelText('Country calling code'), { target: { value: '+44' } })
    fireEvent.change(input, { target: { value: '20 7946 0958' } })
    expect(input.value).toBe('20 7946 0958')
    expect((screen.getByLabelText('Country calling code') as HTMLSelectElement).value).toBe('+44')
  })

  it('normalizes a complete pasted international number with "+" or "00"', () => {
    render(<Harness />)
    const input = screen.getByLabelText('Phone number') as HTMLInputElement
    fireEvent.change(input, { target: { value: '+1 (202) 555-1234' } })
    expect((screen.getByLabelText('Country calling code') as HTMLSelectElement).value).toBe('+1')
    expect(input.value).toBe('2025551234')

    fireEvent.change(input, { target: { value: '0044 20 7946 0958' } })
    expect((screen.getByLabelText('Country calling code') as HTMLSelectElement).value).toBe('+44')
    expect(input.value).toBe('2079460958')
  })

  it('marks invalid values and shows the supplied error message', () => {
    render(<Harness error="Enter a valid phone number." initialNumber="123" />)
    const input = screen.getByLabelText('Phone number')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid phone number.')
    expect(input).toHaveAccessibleDescription('Enter a valid phone number.')
  })

  it('allows an empty optional value without marking it invalid', () => {
    render(<Harness allowEmpty />)
    expect(screen.getByLabelText('Phone number')).not.toHaveAttribute('aria-invalid')
  })
})
