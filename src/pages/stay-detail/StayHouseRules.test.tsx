import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import StayHouseRules from './StayHouseRules'
import type { StayHouseRule } from '../../lib/stayDetail'

const rules: StayHouseRule[] = [
  {
    id: 'check-in',
    label: 'Check-in',
    value: 'From 14:00',
    note: 'Let the property know your arrival time in advance.',
    icon: 'clock',
  },
]

function renderRules() {
  return render(
    <StayHouseRules rules={rules} stayName="Kempinski Hotel Gold Coast City" />,
  )
}

describe('StayHouseRules', () => {
  it('animates the fine print open and closed from a button', async () => {
    const { container } = renderRules()
    const toggle = screen.getByRole('button', { name: /The fine print/i })

    expect(container.querySelector('details')).toBeNull()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', 'stay-fine-print-body')
    expect(screen.queryByRole('region', { name: /The fine print/i })).not.toBeInTheDocument()

    fireEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const region = screen.getByRole('region', { name: /The fine print/i })
    expect(region).toHaveAttribute('id', 'stay-fine-print-body')
    expect(screen.getByText(/This page combines curated Travio Ghana content/)).toBeInTheDocument()
    expect(screen.getByText(/Photos, descriptions, facilities and review cards/)).toBeInTheDocument()
    expect(screen.getByText(/Live rate and availability data are provided/)).toBeInTheDocument()

    fireEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /The fine print/i })).not.toBeInTheDocument(),
    )
  })

  it('keeps the live Travio fine print copy when requested', () => {
    render(
      <StayHouseRules
        rules={rules}
        stayName="A live Travio property"
        liveApiStay
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /The fine print/i }))

    expect(screen.getByText(/This page uses Travio Ghana property content/)).toBeInTheDocument()
    expect(screen.queryByText(/Live rate and availability data are provided/)).not.toBeInTheDocument()
  })
})
