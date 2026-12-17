import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import PhoneNumberField from './PhoneNumberField'

function ControlledPhoneField({
  initialCountryCode = '+233',
  initialPhone = '',
  onChange,
}: {
  initialCountryCode?: string
  initialPhone?: string
  onChange?: (next: { countryCode: string; phone: string }) => void
}) {
  const [value, setValue] = useState({ countryCode: initialCountryCode, phone: initialPhone })
  return (
    <PhoneNumberField
      countryCode={value.countryCode}
      phone={value.phone}
      placeholder="e.g. 024 123 4567"
      onChange={(next) => {
        setValue(next)
        onChange?.(next)
      }}
    />
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('PhoneNumberField', () => {
  it('renders the country picker horizontally beside the national number placeholder', () => {
    const { container } = render(<ControlledPhoneField />)

    const picker = screen.getByRole('combobox', { name: /Country calling code: Ghana \(\+233\)/i })
    const input = screen.getByPlaceholderText('e.g. 024 123 4567')
    const shell = container.querySelector('.phone-input-shell')

    expect(shell).toContainElement(picker)
    expect(shell).toContainElement(input)
    expect(picker).toHaveTextContent('+233')
    expect(input).toHaveAttribute('type', 'tel')
    expect(input).toHaveAttribute('inputmode', 'tel')
  })

  it('uses self-hosted flag SVGs rather than the blocked Twemoji CDN', () => {
    const { container } = render(<ControlledPhoneField />)

    fireEvent.click(screen.getByRole('combobox', { name: /Country calling code/i }))
    const flags = Array.from(container.querySelectorAll('img'))
    expect(flags.length).toBeGreaterThan(0)
    for (const flag of flags) {
      const src = flag.getAttribute('src') || ''
      expect(src).not.toContain('cdnjs.cloudflare.com')
      expect(src).toMatch(/^\/flags\/4x3\/[a-z]{2}\.svg$/)
    }
    expect(flags.some((flag) => flag.getAttribute('src') === '/flags/4x3/gh.svg')).toBe(true)
  })

  it('opens the country list and emits the selected calling code', () => {
    const onChange = vi.fn()
    render(<ControlledPhoneField onChange={onChange} />)

    fireEvent.click(screen.getByRole('combobox', { name: /Country calling code/i }))
    const uk = screen.getByRole('option', { name: /United Kingdom \+44/i })
    fireEvent.click(uk)

    expect(onChange).toHaveBeenLastCalledWith({ countryCode: '+44', phone: '' })
    expect(screen.getByRole('combobox', { name: /Country calling code: United Kingdom \(\+44\)/i })).toBeInTheDocument()
  })

  it('opts the country list out of Lenis so the wheel scrolls the list, not the page', () => {
    render(<ControlledPhoneField />)

    fireEvent.click(screen.getByRole('combobox', { name: /Country calling code/i }))

    expect(screen.getByRole('listbox')).toHaveAttribute('data-lenis-prevent')
  })

  it('emits national digits while keeping the existing country code shape', () => {
    const onChange = vi.fn()
    render(<ControlledPhoneField onChange={onChange} />)

    fireEvent.change(screen.getByPlaceholderText('e.g. 024 123 4567'), {
      target: { value: '0241234567' },
    })

    expect(onChange).toHaveBeenLastCalledWith({ countryCode: '+233', phone: '0241234567' })
  })

  it('hydrates from an existing E.164-derived country code and national number', () => {
    render(<ControlledPhoneField initialCountryCode="+44" initialPhone="2079460958" />)

    expect(screen.getByRole('combobox', { name: /Country calling code: United Kingdom \(\+44\)/i })).toBeInTheDocument()
    const input = screen.getByLabelText('Phone number') as HTMLInputElement
    expect(input.value.replace(/\D/g, '')).toBe('2079460958')
  })

  it('shows the error message and valid state', () => {
    cleanup()
    render(
      <PhoneNumberField
        countryCode="+233"
        phone="0241234567"
        onChange={() => {}}
        valid
      />,
    )
    expect(document.querySelector('.phone-number-field')).toHaveClass('is-valid')
    expect(document.querySelector('.phone-valid-icon')).toBeInTheDocument()

    cleanup()
    render(
      <PhoneNumberField
        countryCode="+233"
        phone="024"
        onChange={() => {}}
        error="Enter a valid phone number"
      />,
    )
    expect(screen.getByText('Enter a valid phone number')).toBeInTheDocument()
    expect(document.querySelector('.phone-number-field')).toHaveClass('is-error')
  })
})
