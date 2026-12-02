import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import StayCard from './StayCard'
import { STAYS } from '../data/stays'

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))
vi.mock('./FormattedPrice', () => ({
  default: ({ usdPrice }: { usdPrice: number }) => <span data-testid="stay-price">{usdPrice}</span>,
}))

const stay = STAYS[0]

function renderCard(badge?: 'urgent' | 'offer' | 'new') {
  return render(
    <MemoryRouter>
      <StayCard stay={stay} badge={badge} />
    </MemoryRouter>,
  )
}

describe('StayCard', () => {
  it('renders the stay, location, highlights, rating and per-night price', () => {
    renderCard('urgent')

    expect(screen.getByRole('link', { name: `View ${stay.name}` })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: stay.name })).toBeInTheDocument()
    expect(screen.getByText(`${stay.area}, ${stay.city}, Ghana`)).toBeInTheDocument()
    expect(screen.getByText('Likely To Sell Out')).toBeInTheDocument()
    expect(screen.getByText(stay.type)).toBeInTheDocument()
    expect(screen.getByText(stay.features[0])).toBeInTheDocument()
    expect(screen.getByTestId('stay-price')).toHaveTextContent(String(Math.round(stay.priceGhs / 15.5)))
    expect(screen.getByText('estimated per night')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: stay.name })).toHaveAttribute(
      'href',
      `/stays/${stay.slug}`,
    )
  })

  it('toggles the local saved state from the heart', () => {
    renderCard()
    const heart = screen.getByRole('button', { name: `Save ${stay.name}` })
    expect(heart).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(heart)

    expect(screen.getByRole('button', { name: `Remove ${stay.name} from saved stays` })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
