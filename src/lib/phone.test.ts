import { describe, it, expect } from 'vitest'
import {
  buildE164Phone,
  formatPhoneDisplay,
  isValidPhoneInput,
  normalizePhoneInput,
  splitE164Phone,
  validatePhoneNumber,
  countryCodeToFlag,
  COUNTRY_CODES,
  DEFAULT_COUNTRY_CODE,
} from './phone'

describe('buildE164Phone', () => {
  it('combines a country code and national number into E.164', () => {
    expect(buildE164Phone('+233', '241234567')).toBe('+233241234567')
  })

  it('strips formatting from the national number', () => {
    expect(buildE164Phone('+233', '024 123 4567')).toBe('+233241234567')
    expect(buildE164Phone('+1', '(202) 555-1234')).toBe('+12025551234')
  })

  it('normalizes a leading "0" national prefix for a valid country', () => {
    expect(buildE164Phone('+233', '0241234567')).toBe('+233241234567')
  })

  it('keeps input that is already a full international number', () => {
    expect(buildE164Phone('+233', '+233 24 123 4567')).toBe('+233241234567')
    expect(buildE164Phone('+1', '+12025551234')).toBe('+12025551234')
  })

  it('accepts the "00" international dialing prefix', () => {
    expect(buildE164Phone('+233', '00233 24 123 4567')).toBe('+233241234567')
    expect(buildE164Phone('+1', '001 (202) 555-1234')).toBe('+12025551234')
    expect(buildE164Phone('+44', '0044 20 7946 0958')).toBe('+442079460958')
  })

  it('accepts numbers from many countries and territories', () => {
    expect(buildE164Phone('+234', '0803 123 4567')).toBe('+2348031234567')
    expect(buildE164Phone('+27', '082 123 4567')).toBe('+27821234567')
    expect(buildE164Phone('+254', '0712 345678')).toBe('+254712345678')
    expect(buildE164Phone('+44', '020 7946 0958')).toBe('+442079460958')
    expect(buildE164Phone('+81', '090-1234-5678')).toBe('+819012345678')
  })

  it('accepts a country code without the "+" prefix', () => {
    expect(buildE164Phone('233', '241234567')).toBe('+233241234567')
  })

  it('returns null for an empty national number', () => {
    expect(buildE164Phone('+233', '')).toBeNull()
    expect(buildE164Phone('+233', '   ')).toBeNull()
  })

  it('returns null for a number that is too short to be valid', () => {
    expect(buildE164Phone('+1', '555')).toBeNull()
  })

  it('returns null for an invalid international number', () => {
    expect(buildE164Phone('+1', '15551234')).toBeNull()
    expect(buildE164Phone('+1', '5551234')).toBeNull()
  })

  it('returns null for digits without any country code', () => {
    expect(buildE164Phone('', '241234567')).toBeNull()
  })

  it('returns null for a country code with no number', () => {
    expect(buildE164Phone('+233', '0')).toBeNull()
  })
})

describe('isValidPhoneInput', () => {
  it('accepts valid country + national number pairs', () => {
    expect(isValidPhoneInput('+233', '024 123 4567')).toBe(true)
    expect(isValidPhoneInput('+1', '202 555 1234')).toBe(true)
    expect(isValidPhoneInput('+44', '20 7946 0958')).toBe(true)
    expect(isValidPhoneInput('+254', '700123456')).toBe(true)
  })

  it('rejects numbers that do not form a valid phone number', () => {
    expect(isValidPhoneInput('+1', '123')).toBe(false)
    expect(isValidPhoneInput('', '241234567')).toBe(false)
    expect(isValidPhoneInput('+233', 'abc')).toBe(false)
  })
})

describe('normalizePhoneInput', () => {
  it('normalizes national and international formats to E.164', () => {
    expect(normalizePhoneInput('+233', '024 123 4567')).toBe('+233241234567')
    expect(normalizePhoneInput('+233', '+44 20 7946 0958')).toBe('+442079460958')
    expect(normalizePhoneInput('+233', '001 202 555 1234')).toBe('+12025551234')
  })

  it('returns null for invalid or blank input', () => {
    expect(normalizePhoneInput('+233', '')).toBeNull()
    expect(normalizePhoneInput('+233', 'not-a-number')).toBeNull()
  })
})

describe('validatePhoneNumber', () => {
  it('returns the E.164 number for a valid value', () => {
    expect(validatePhoneNumber('+233', '024 123 4567')).toEqual({
      valid: true,
      e164: '+233241234567',
      message: null,
    })
    expect(validatePhoneNumber('+1', '+44 20 7946 0958')).toEqual({
      valid: true,
      e164: '+442079460958',
      message: null,
    })
  })

  it('returns an error for blank or invalid values', () => {
    expect(validatePhoneNumber('+233', '')).toMatchObject({ valid: false, e164: null })
    expect(validatePhoneNumber('+233', '123')).toMatchObject({ valid: false, e164: null })
    const result = validatePhoneNumber('+233', '123')
    expect(result.message).toMatch(/valid phone number/i)
  })
})

describe('formatPhoneDisplay / splitE164Phone', () => {
  it('formats stored E.164 values for display', () => {
    expect(formatPhoneDisplay('+233241234567')).toBe('+233 24 123 4567')
    expect(formatPhoneDisplay('not a number')).toBe('not a number')
  })

  it('splits stored E.164 values into country code and national number', () => {
    expect(splitE164Phone('+233241234567')).toEqual({
      countryCode: '+233',
      nationalNumber: '241234567',
    })
    expect(splitE164Phone('+12025551234')).toEqual({
      countryCode: '+1',
      nationalNumber: '2025551234',
    })
    expect(splitE164Phone('')).toBeNull()
  })
})

describe('country flags', () => {
  it('converts ISO alpha-2 codes into flag emojis', () => {
    expect(countryCodeToFlag('GH')).toBe('🇬🇭')
    expect(countryCodeToFlag('gb')).toBe('🇬🇧')
    expect(countryCodeToFlag('US')).toBe('🇺🇸')
    expect(countryCodeToFlag('')).toBe('🌐')
    expect(countryCodeToFlag('GHANA')).toBe('🌐')
  })

  it('attaches a country code and matching flag to every country option', () => {
    for (const option of COUNTRY_CODES) {
      expect(option.country).toMatch(/^[A-Z]{2}$/)
      expect(option.flag).toBe(countryCodeToFlag(option.country))
    }
  })

  it('keeps the primary country flag for shared calling codes', () => {
    expect(COUNTRY_CODES.find((option) => option.value === '+233')).toMatchObject({
      country: 'GH',
      flag: '🇬🇭',
    })
    expect(COUNTRY_CODES.find((option) => option.value === '+44')).toMatchObject({
      country: 'GB',
      flag: '🇬🇧',
    })
    expect(COUNTRY_CODES.find((option) => option.value === '+1')).toMatchObject({
      country: 'US',
      flag: '🇺🇸',
    })
  })
})

describe('COUNTRY_CODES', () => {
  it('is a comprehensive list derived from libphonenumber-js', () => {
    expect(COUNTRY_CODES.length).toBeGreaterThanOrEqual(100)
  })

  it('covers the key travel markets', () => {
    const values = new Set(COUNTRY_CODES.map((c) => c.value))
    expect(values.has('+233')).toBe(true)
    expect(values.has('+1')).toBe(true)
    expect(values.has('+44')).toBe(true)
    expect(values.has('+234')).toBe(true)
    expect(values.has('+27')).toBe(true)
  })

  it('labels each option with a country name and calling code', () => {
    expect(COUNTRY_CODES.find((c) => c.value === '+233')?.label).toBe('Ghana (+233)')
    expect(COUNTRY_CODES.find((c) => c.value === '+44')?.label).toBe('United Kingdom (+44)')
    for (const opt of COUNTRY_CODES) {
      expect(opt.label).toMatch(/\([+]\d+\)$/)
      expect(opt.value).toMatch(/^[+]\d+$/)
    }
  })

  it('pins Ghana first as the default country', () => {
    expect(COUNTRY_CODES[0].value).toBe(DEFAULT_COUNTRY_CODE)
    expect(DEFAULT_COUNTRY_CODE).toBe('+233')
  })

  it('does not duplicate a calling code across entries', () => {
    const values = COUNTRY_CODES.map((c) => c.value)
    expect(new Set(values).size).toBe(values.length)
  })
})
