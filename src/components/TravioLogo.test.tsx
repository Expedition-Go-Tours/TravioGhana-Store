import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import TravioLogo from './TravioLogo'

describe('TravioLogo seasonal Santa hat', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('puts a Santa hat on the logo during the Christmas / December Deals window', () => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-16T12:00:00.000Z').getTime())
    const { container } = render(<TravioLogo className="nav-logo-img" />)

    expect(screen.getByAltText('Travio Ghana')).toBeInTheDocument()
    const hat = container.querySelector('.travio-logo-hat')
    expect(hat).not.toBeNull()
    expect(hat?.getAttribute('aria-hidden')).toBe('true')
  })

  it('still shows the hat at the end of 10 January 2027 UTC', () => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2027-01-10T23:59:00.000Z').getTime())
    const { container } = render(<TravioLogo />)
    expect(container.querySelector('.travio-logo-hat')).not.toBeNull()
  })

  it('removes the hat after 10 January 2027 (unless the date is extended)', () => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2027-01-11T00:00:01.000Z').getTime())
    const { container } = render(<TravioLogo />)
    expect(container.querySelector('.travio-logo-hat')).toBeNull()
    expect(screen.getByAltText('Travio Ghana')).toBeInTheDocument()
  })

  it('does not show the hat before December starts', () => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-11-30T23:59:59.000Z').getTime())
    const { container } = render(<TravioLogo />)
    expect(container.querySelector('.travio-logo-hat')).toBeNull()
  })
})
