import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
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

function renderCardRoute() {
  const router = createMemoryRouter(
    [
      { path: '/stays', element: <StayCard stay={stay} /> },
      { path: '/stays/:slug', element: <div>STAY_DETAIL</div> },
    ],
    { initialEntries: ['/stays'] },
  )
  render(<RouterProvider router={router} />)
  return router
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
    expect(screen.getByText('/ night')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'View stay' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: stay.name })).toHaveAttribute(
      'href',
      `/stays/${stay.slug}`,
    )
  })

  it('opens the property detail when the card is clicked', async () => {
    const router = renderCardRoute()

    fireEvent.click(screen.getByRole('link', { name: `View ${stay.name}` }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/stays/${stay.slug}`)
    })
    expect(screen.getByText('STAY_DETAIL')).toBeInTheDocument()
  })

  it('toggles the local saved state without navigating', () => {
    const router = renderCardRoute()
    const heart = screen.getByRole('button', { name: `Save ${stay.name}` })
    expect(heart).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(heart)

    expect(screen.getByRole('button', { name: `Remove ${stay.name} from saved stays` })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(router.state.location.pathname).toBe('/stays')
  })
})
