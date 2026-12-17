import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { FALLBACK_DECEMBER_CONFIG, type DecemberDealsConfig } from '../lib/decemberDeals'

const state = vi.hoisted(() => ({ config: null as DecemberDealsConfig | null }))

vi.mock('../hooks/useDecemberDeals', () => ({
  useDecemberDealsConfig: () => ({
    config: state.config,
    isFallback: false,
    isLoading: false,
  }),
}))

import DecemberDealsBanner from './DecemberDealsBanner'

function renderBanner() {
  return render(
    <MemoryRouter>
      <DecemberDealsBanner />
    </MemoryRouter>,
  )
}

function timerValues(): string[] {
  return Array.from(document.querySelectorAll('.ddb-timer-value')).map((el) => el.textContent || '')
}

describe('DecemberDealsBanner countdown + visibility', () => {
  beforeEach(() => {
    state.config = {
      ...FALLBACK_DECEMBER_CONFIG,
      campaign: { ...FALLBACK_DECEMBER_CONFIG.campaign },
    }
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-16T12:00:30.000Z'))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('renders the huge countdown timer and campaign end date from config', () => {
    renderBanner()

    const timer = screen.getByRole('timer')
    expect(timer).toBeInTheDocument()
    // From 16 Dec 12:00:30 UTC to 10 Jan 23:59:59.999 UTC = 25d 11h 59m 29s.
    expect(timerValues()).toEqual(['25', '11', '59', '29'])
    expect(screen.getByText(/Ends 10 January 2027/)).toBeInTheDocument()
    const badge = screen.getByText('Massive December Deals')
    expect(badge.querySelector('svg')).toBeNull()
    expect(screen.getByRole('link', { name: 'See the December deals' })).toHaveAttribute(
      'href',
      '/december-deals',
    )
  })

  it('ticks once per second', () => {
    renderBanner()
    expect(timerValues()[3]).toBe('29')

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(timerValues()[3]).toBe('28')
  })

  it('hides the banner once the countdown reaches zero while mounted', () => {
    vi.setSystemTime(new Date('2027-01-10T23:59:58.000Z'))
    const { container } = renderBanner()
    expect(screen.getByRole('timer')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(container.querySelector('.ddb')).toBeNull()
    expect(screen.queryByRole('timer')).toBeNull()
  })

  it('renders nothing before the campaign starts or after it ends', () => {
    vi.setSystemTime(new Date('2026-11-30T12:00:00.000Z'))
    const { container, unmount } = renderBanner()
    expect(container.querySelector('.ddb')).toBeNull()
    unmount()

    vi.setSystemTime(new Date('2027-01-11T00:00:01.000Z'))
    const second = renderBanner()
    expect(second.container.querySelector('.ddb')).toBeNull()
  })

  it('follows an extended campaign end date from the backend config', () => {
    state.config = {
      ...FALLBACK_DECEMBER_CONFIG,
      campaign: {
        ...FALLBACK_DECEMBER_CONFIG.campaign,
        endDate: '2027-02-01T23:59:59.999Z',
      },
    }
    renderBanner()

    expect(screen.getByText(/Ends 1 February 2027/)).toBeInTheDocument()
    // 16 Dec 12:00:30 UTC → 1 Feb 23:59:59.999 UTC = 47d 11h 59m 29s.
    expect(screen.getByRole('timer', { name: /ends 1 February 2027/i })).toBeInTheDocument()
    expect(timerValues()).toEqual(['47', '11', '59', '29'])
  })
})
