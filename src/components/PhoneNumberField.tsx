import { useId } from 'react'
import {
  COUNTRY_CODES,
  DEFAULT_COUNTRY_CODE,
  isValidPhoneInput,
  normalizePhoneInput,
  splitE164Phone,
} from '../lib/phone'
import './PhoneNumberField.css'

export interface PhoneNumberFieldProps {
  /** Country calling code, e.g. "+233". */
  countryCode?: string
  /** National number or a complete pasted international number. */
  nationalNumber: string
  onCountryCodeChange: (value: string) => void
  onNationalNumberChange: (value: string) => void
  onBlur?: () => void
  id?: string
  label?: string
  placeholder?: string
  error?: string | null
  helperText?: string
  required?: boolean
  allowEmpty?: boolean
  disabled?: boolean
  autoComplete?: string
  className?: string
  inputClassName?: string
  selectClassName?: string
}

/**
 * Reusable international phone-number field backed by libphonenumber-js.
 *
 * The selector covers every country calling code from libphonenumber-js
 * metadata. The tel input accepts national formatting or a complete
 * international number pasted/typed with "+" or "00"; when a complete
 * international number is detected, the country selector and national input
 * are normalized automatically.
 */
export default function PhoneNumberField({
  countryCode = DEFAULT_COUNTRY_CODE,
  nationalNumber,
  onCountryCodeChange,
  onNationalNumberChange,
  onBlur,
  id,
  label,
  placeholder = 'e.g. 024 123 4567',
  error = null,
  helperText,
  required = false,
  allowEmpty = false,
  disabled = false,
  autoComplete = 'tel',
  className = '',
  inputClassName = '',
  selectClassName = '',
}: PhoneNumberFieldProps) {
  const generatedId = useId()
  const inputId = id || `phone-number-${generatedId}`
  const value = String(nationalNumber ?? '')
  const hasValue = value.trim().length > 0
  const valid = hasValue
    ? isValidPhoneInput(countryCode, value)
    : allowEmpty
  const invalid = Boolean(error) || (hasValue && !valid)

  const handleNumberChange = (raw: string) => {
    const trimmed = raw.trim()
    if (trimmed.startsWith('+') || /^00\s*\d/.test(trimmed)) {
      const normalized = normalizePhoneInput(countryCode, trimmed)
      if (normalized) {
        const split = splitE164Phone(normalized)
        if (split) {
          onCountryCodeChange(split.countryCode)
          onNationalNumberChange(split.nationalNumber)
          return
        }
      }
    }
    onNationalNumberChange(raw)
  }

  return (
    <div className={`phone-number-field ${className}`.trim()}>
      {label && (
        <label className="phone-number-field__label" htmlFor={inputId}>
          {label}
          {required ? ' *' : ''}
        </label>
      )}
      <div className={`phone-number-field__controls${invalid ? ' is-invalid' : ''}`}>
        <select
          aria-label="Country calling code"
          className={`phone-number-field__country ${selectClassName}`.trim()}
          value={countryCode}
          onChange={(event) => onCountryCodeChange(event.target.value)}
          disabled={disabled}
        >
          {COUNTRY_CODES.map((country) => (
            <option key={country.value} value={country.value}>
              {country.label}
            </option>
          ))}
        </select>
        <input
          id={inputId}
          type="tel"
          inputMode="tel"
          autoComplete={autoComplete}
          className={`phone-number-field__input ${inputClassName}`.trim()}
          value={value}
          onChange={(event) => handleNumberChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={40}
          aria-invalid={invalid || undefined}
          aria-describedby={
            error
              ? `${inputId}-error`
              : helperText
                ? `${inputId}-helper`
                : undefined
          }
        />
      </div>
      {error ? (
        <p className="phone-number-field__error" id={`${inputId}-error`} role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="phone-number-field__helper" id={`${inputId}-helper`}>
          {helperText}
        </p>
      ) : null}
    </div>
  )
}
