import { useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PhoneNumberField from './PhoneNumberField'

beforeAll(() => {
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = vi.fn()
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn()
  }
})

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

function openCountryPicker() {
  const trigger = screen.getByRole('combobox', { name: 'Country calling code' })
  fireEvent.click(trigger)
  return trigger
}

describe('PhoneNumberField', () => {
  it('renders the full country calling code list with flags in a Radix dropdown', () => {
    render(<Harness />)
    const trigger = screen.getByRole('combobox', { name: 'Country calling code' })
    expect(trigger).toHaveTextContent('🇬🇭')
    expect(trigger).toHaveTextContent('+233')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    openCountryPicker()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const options = screen.getAllByRole('option')
    expect(options.length).toBeGreaterThan(100)
    const ukOption = screen.getByRole('option', { name: 'United Kingdom (+44)' })
    expect(ukOption).toBeInTheDocument()
    const ukFlag = ukOption.querySelector('.phone-number-field__flag')
    expect(ukFlag).toHaveTextContent('🇬🇧')
    expect(ukFlag).toHaveAttribute('aria-hidden', 'true')
  })

  it('keeps the picker and number input in the same inline controls row', () => {
    render(<Harness />)
    const trigger = screen.getByRole('combobox', { name: 'Country calling code' })
    const input = screen.getByLabelText('Phone number')
    expect(trigger.parentElement).toBe(input.parentElement)
    expect(trigger.parentElement).toHaveClass('phone-number-field__controls')
  })

  it('updates the country code and national number', () => {
    render(<Harness />)
    const input = screen.getByLabelText('Phone number') as HTMLInputElement
    openCountryPicker()
    fireEvent.click(screen.getByRole('option', { name: 'United Kingdom (+44)' }))
    fireEvent.change(input, { target: { value: '20 7946 0958' } })
    expect(input.value).toBe('20 7946 0958')
    const trigger = screen.getByRole('combobox', { name: 'Country calling code' })
    expect(trigger).toHaveTextContent('🇬🇧')
    expect(trigger).toHaveTextContent('+44')
  })

  it('normalizes a complete pasted international number with "+" or "00"', () => {
    render(<Harness />)
    const input = screen.getByLabelText('Phone number') as HTMLInputElement
    fireEvent.change(input, { target: { value: '+1 (202) 555-1234' } })
    expect(screen.getByRole('combobox', { name: 'Country calling code' })).toHaveTextContent('🇺🇸')
    expect(screen.getByRole('combobox', { name: 'Country calling code' })).toHaveTextContent('+1')
    expect(input.value).toBe('2025551234')

    fireEvent.change(input, { target: { value: '0044 20 7946 0958' } })
    expect(screen.getByRole('combobox', { name: 'Country calling code' })).toHaveTextContent('🇬🇧')
    expect(screen.getByRole('combobox', { name: 'Country calling code' })).toHaveTextContent('+44')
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
