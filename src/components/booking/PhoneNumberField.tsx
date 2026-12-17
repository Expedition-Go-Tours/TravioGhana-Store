import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Check } from 'lucide-react'
import {
  CountrySelector,
  defaultCountries,
  parseCountry,
  usePhoneInput,
  type CountryIso2,
  type CustomFlagImage,
  type ParsedCountry,
} from 'react-international-phone'
import 'react-international-phone/style.css'
import './PhoneNumberField.css'

// Self-hosted flags: the library defaults to Twemoji images on cdnjs, which
// our production CSP blocks. Vite copies the flag-icons SVGs into
// public/flags/4x3 (see vite.config.ts) so they load from our own origin.
function localFlagUrl(iso2: string): string {
  return `/flags/4x3/${iso2}.svg`
}

const LOCAL_FLAGS: CustomFlagImage[] = (() => {
  const seen = new Set<string>()
  const flags: CustomFlagImage[] = []
  for (const raw of defaultCountries) {
    const country = parseCountry(raw)
    if (seen.has(country.iso2)) continue
    seen.add(country.iso2)
    flags.push({ iso2: country.iso2, src: localFlagUrl(country.iso2) })
  }
  return flags
})()

const FLAG_STYLE = { width: 20, height: 15, borderRadius: 3, objectFit: 'cover' as const }
const DROPDOWN_FLAG_STYLE = { width: 18, height: 14, borderRadius: 2, objectFit: 'cover' as const }

/** Popular markets pinned to the top of the library's country list. */
const PREFERRED_COUNTRIES: CountryIso2[] = [
  'gh', 'us', 'gb', 'ng', 'za', 'ca', 'de', 'fr', 'au', 'ae', 'ke', 'eg', 'in', 'es', 'it', 'nl',
]

/** Shared calling codes cannot identify a country on their own; prefer these markets. */
const DEFAULT_ISO_BY_CALLING_CODE: Record<string, CountryIso2> = {
  '+233': 'gh',
  '+1': 'us',
  '+44': 'gb',
  '+234': 'ng',
  '+27': 'za',
  '+254': 'ke',
  '+20': 'eg',
  '+91': 'in',
  '+61': 'au',
  '+971': 'ae',
  '+49': 'de',
  '+33': 'fr',
  '+34': 'es',
  '+39': 'it',
  '+31': 'nl',
}

function resolveCountryIso2(countryCode: string): CountryIso2 {
  const normalized = `+${countryCode.replace(/\D/g, '')}`
  if (DEFAULT_ISO_BY_CALLING_CODE[normalized]) return DEFAULT_ISO_BY_CALLING_CODE[normalized]
  const digits = normalized.slice(1)
  for (const raw of defaultCountries) {
    const country = parseCountry(raw)
    if (country.dialCode === digits) return country.iso2
  }
  return 'gh'
}

export interface PhoneNumberFieldProps {
  /** Calling code, e.g. "+233". */
  countryCode: string
  /** National number digits, e.g. "0241234567". */
  phone: string
  onChange: (next: { countryCode: string; phone: string }) => void
  onBlur?: () => void
  valid?: boolean
  error?: string
  disabled?: boolean
  placeholder?: string
  ariaLabel?: string
  autoComplete?: string
  /** Compact 44px variant used by the combo checkout form. */
  size?: 'default' | 'compact'
}

/**
 * International phone field: a searchable/keyboard-navigable country calling
 * code selector backed by react-international-phone, followed by a national
 * number input on the same horizontal row.
 *
 * It preserves the storefront's existing `{ countryCode, phone }` state shape
 * and E.164 validation in `lib/phone.ts`.
 */
export default function PhoneNumberField({
  countryCode,
  phone,
  onChange,
  onBlur,
  valid,
  error,
  disabled,
  placeholder = 'e.g. 024 123 4567',
  ariaLabel = 'Phone number',
  autoComplete = 'tel-national',
  size = 'default',
}: PhoneNumberFieldProps) {
  const fieldRef = useRef<HTMLDivElement>(null)
  const normalizedCountryCode = `+${countryCode.replace(/\D/g, '')}`
  const phoneDigits = phone.replace(/\D/g, '')
  const defaultCountry = useMemo(() => resolveCountryIso2(normalizedCountryCode), [normalizedCountryCode])

  // Lenis captures wheel events on window, so nested scrollers need this
  // opt-out or the page scrolls instead of the country list. The library does
  // not forward arbitrary data attributes through dropdownStyleProps, so set
  // it on the dropdown node it renders inside this field.
  useEffect(() => {
    const dropdown = fieldRef.current?.querySelector<HTMLElement>(
      '.react-international-phone-country-selector-dropdown',
    )
    dropdown?.setAttribute('data-lenis-prevent', '')
  }, [])

  const handleLibraryChange = useCallback(
    ({
      inputValue,
      country,
    }: {
      phone: string
      inputValue: string
      country: ParsedCountry
    }) => {
      const nextCountryCode = `+${country.dialCode}`
      const nextPhone = inputValue.replace(/\D/g, '')
      if (nextCountryCode !== normalizedCountryCode || nextPhone !== phoneDigits) {
        onChange({ countryCode: nextCountryCode, phone: nextPhone })
      }
    },
    [normalizedCountryCode, phoneDigits, onChange],
  )

  const {
    inputValue,
    country,
    setCountry,
    handlePhoneValueChange,
    inputRef,
  } = usePhoneInput({
    defaultCountry,
    value: phoneDigits ? `${normalizedCountryCode}${phoneDigits}` : '',
    preferredCountries: PREFERRED_COUNTRIES,
    disableDialCodeAndPrefix: true,
    onChange: handleLibraryChange,
  })

  const stateClass = disabled
    ? ' is-disabled'
    : error
      ? ' is-error'
      : valid
        ? ' is-valid'
        : ''

  return (
    <div ref={fieldRef} className={`phone-number-field phone-number-field--${size}${stateClass}`}>
      <div className="phone-input-shell">
        <div className="phone-country-selector">
          <CountrySelector
            selectedCountry={country.iso2}
            onSelect={(next) => setCountry(next.iso2, { focusOnInput: true })}
            preferredCountries={PREFERRED_COUNTRIES}
            flags={LOCAL_FLAGS}
            disabled={disabled}
            flagStyle={FLAG_STYLE}
            dropdownStyleProps={{
              className: 'phone-country-dropdown',
              listItemFlagStyle: DROPDOWN_FLAG_STYLE,
            }}
            renderButtonWrapper={({ children, rootProps }) => (
              <button
                {...rootProps}
                type="button"
                className="phone-country-trigger"
                aria-label={`Country calling code: ${country.name} (+${country.dialCode})`}
              >
                <span className="phone-country-trigger-content">
                  {children}
                  <span className="phone-dial-code">+{country.dialCode}</span>
                </span>
              </button>
            )}
          />
        </div>
        <input
          ref={inputRef}
          type="tel"
          inputMode="tel"
          className="phone-national-input"
          value={inputValue}
          onChange={handlePhoneValueChange}
          onBlur={onBlur}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-label={ariaLabel}
        />
        {valid && !error && (
          <Check className="phone-valid-icon" size={16} aria-hidden="true" />
        )}
      </div>
      {error && <p className="phone-field-error">{error}</p>}
    </div>
  )
}
