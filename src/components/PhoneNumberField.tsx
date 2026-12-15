import { useId } from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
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
 * The country calling code selector is a Radix UI Select rendered in a portal
 * so opening it never changes document flow. It shows a compact, fixed-width
 * dial code on the trigger while the dropdown lists full country names.
 * The tel input accepts national formatting or a complete international number
 * pasted/typed with "+" or "00"; when a complete international number is
 * detected, the country selector and national input are normalized
 * automatically.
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
  const selectedCountry = COUNTRY_CODES.find((country) => country.value === countryCode)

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
        <SelectPrimitive.Root
          value={countryCode}
          onValueChange={onCountryCodeChange}
          disabled={disabled}
        >
          <SelectPrimitive.Trigger
            className={`phone-number-field__country ${selectClassName}`.trim()}
            aria-label="Country calling code"
            title={selectedCountry?.label ?? countryCode}
          >
            <SelectPrimitive.Value>
              <span className="phone-number-field__selected">
                <span className="phone-number-field__flag" aria-hidden="true">
                  {selectedCountry?.flag ?? '🌐'}
                </span>
                <span>{countryCode}</span>
              </span>
            </SelectPrimitive.Value>
            <SelectPrimitive.Icon asChild>
              <ChevronDown size={14} aria-hidden="true" />
            </SelectPrimitive.Icon>
          </SelectPrimitive.Trigger>
          <SelectPrimitive.Portal>
            <SelectPrimitive.Content
              position="popper"
              side="bottom"
              align="start"
              sideOffset={4}
              collisionPadding={8}
              className="phone-number-field__menu"
            >
              <SelectPrimitive.ScrollUpButton className="phone-number-field__scroll">
                <ChevronUp size={14} aria-hidden="true" />
              </SelectPrimitive.ScrollUpButton>
              <SelectPrimitive.Viewport className="phone-number-field__viewport">
                {COUNTRY_CODES.map((country) => (
                  <SelectPrimitive.Item
                    key={country.value}
                    value={country.value}
                    className="phone-number-field__option"
                  >
                    <span className="phone-number-field__option-indicator" aria-hidden="true">
                      <SelectPrimitive.ItemIndicator>
                        <Check size={14} />
                      </SelectPrimitive.ItemIndicator>
                    </span>
                    <span className="phone-number-field__flag" aria-hidden="true">
                      {country.flag}
                    </span>
                    <SelectPrimitive.ItemText>{country.label}</SelectPrimitive.ItemText>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Viewport>
              <SelectPrimitive.ScrollDownButton className="phone-number-field__scroll">
                <ChevronDown size={14} aria-hidden="true" />
              </SelectPrimitive.ScrollDownButton>
            </SelectPrimitive.Content>
          </SelectPrimitive.Portal>
        </SelectPrimitive.Root>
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
