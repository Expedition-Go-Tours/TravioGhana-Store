import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import StayCard from './StayCard'
import { STAYS } from '../data/stays'
import { readGated } from '../lib/consentGatedStorage'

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
  afterEach(() => {
    vi.restoreAllMocks()
  })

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
    const titleLink = screen.getByRole('link', { name: stay.name })
    expect(titleLink).toHaveAttribute('href', `/stays/${stay.slug}`)
    expect(titleLink).not.toHaveAttribute('target', '_blank')
    expect(titleLink).not.toHaveAttribute('rel', 'noopener')
  })

  it('shows a feature-specific icon in every highlight pill', () => {
    const custom = {
      ...stay,
      features: ['Outdoor pool', 'Spa', 'Custom feature without a mapping'],
    }
    const { container } = render(
      <MemoryRouter>
        <StayCard stay={custom} />
      </MemoryRouter>,
    )

    const pills = container.querySelectorAll('.stay-card__feature')
    expect(pills).toHaveLength(3)
    expect(pills[0].querySelector('svg')).toHaveClass('lucide-waves-ladder')
    expect(pills[1].querySelector('svg')).toHaveClass('lucide-flower-2')
    expect(pills[2].querySelector('svg')).toHaveClass('lucide-sparkles')
    expect(container.querySelector('.stay-card__feature .lucide-check')).toBeNull()
  })

  it('shows a Booking.com source link without opening the Travio detail page', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const router = renderCardRoute()
    const bookingLink = screen.getByRole('link', {
      name: `View ${stay.name} on Booking.com`,
    })

    expect(bookingLink).toHaveAttribute('target', '_blank')
    expect(bookingLink.getAttribute('href')).toMatch(/^https:\/\/www\.booking\.com\//)

    fireEvent.click(bookingLink)
    expect(open).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/stays')
  })

  it('does not show a Booking.com link for live Travio inventory', () => {
    const live = { ...stay, source: 'live-api' as const }

    render(
      <MemoryRouter>
        <StayCard stay={live} />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('link', { name: `View ${stay.name} on Booking.com` })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: `View ${stay.name}` })).toBeInTheDocument()
  })

  it('uses the Booking.com thumbnail for replaced cards', () => {
    const replaced = STAYS.find((entry) => entry.id === 'accra-luxury-apartments-gallery')
    expect(replaced?.coverPhoto).toBeTruthy()
    const { container } = render(
      <MemoryRouter>
        <StayCard stay={replaced!} />
      </MemoryRouter>,
    )
    const image = container.querySelector('.tour-card-slide-active img')
    expect(image?.getAttribute('src')).toContain('bstatic.com')
  })

  it('shows photo arrows and dots when a stay has multiple photos', () => {
    const { container } = renderCard()

    expect(screen.getByRole('button', { name: 'Previous photo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next photo' })).toBeInTheDocument()
    expect(container.querySelectorAll('.tour-card-dot').length).toBeGreaterThan(0)
    expect(container.querySelector('.tour-card-slide-active img')).not.toBeNull()
  })

  it('advances the carousel without opening the property', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const { container } = renderCard()
    const slides = container.querySelector('.tour-card-slides') as HTMLElement

    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }))

    expect(slides.style.transform).toBe('translateX(-100%)')
    expect(screen.getByRole('button', { name: 'Go to photo 2' })).toHaveClass(
      'tour-card-dot-active',
    )
    expect(open).not.toHaveBeenCalled()
  })

  it('renders a plain image without carousel controls for a single-photo stay', () => {
    const single = {
      ...stay,
      photos: [],
      coverPhoto: 'https://example.com/single-photo.jpg',
    }

    render(
      <MemoryRouter>
        <StayCard stay={single} />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('button', { name: 'Previous photo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next photo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Go to photo/ })).not.toBeInTheDocument()
  })

  it('navigates in the same tab when the card is clicked', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const router = renderCardRoute()

    fireEvent.click(screen.getByRole('link', { name: `View ${stay.name}` }))

    expect(router.state.location.pathname).toBe(`/stays/${stay.slug}`)
    expect(open).not.toHaveBeenCalled()
  })

  it('keeps modifier-click opening a new tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const router = renderCardRoute()

    fireEvent.click(screen.getByRole('link', { name: `View ${stay.name}` }), { ctrlKey: true })

    expect(open).toHaveBeenCalledWith(`/stays/${stay.slug}`, '_blank', 'noopener')
    expect(router.state.location.pathname).toBe('/stays')
  })

  it('toggles the local saved state without opening a new tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const router = renderCardRoute()
    const heart = screen.getByRole('button', { name: `Save ${stay.name}` })
    expect(heart).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(heart)

    expect(screen.getByRole('button', { name: `Remove ${stay.name} from saved stays` })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(router.state.location.pathname).toBe('/stays')
    expect(open).not.toHaveBeenCalled()
  })

  it('stores a full snapshot when saving a live stay so the wishlist can render it', () => {
    const live = {
      ...stay,
      id: 'live-wishlist-card-test',
      slug: 'live-wishlist-card-test',
      name: 'Live Wishlist Lodge',
      source: 'live-api' as const,
    }
    render(
      <MemoryRouter>
        <StayCard stay={live} />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: `Save ${live.name}` }))

    const raw = readGated('expedition_go_saved_stays')
    const rows = raw ? JSON.parse(raw) as Array<{ id: string; stay?: { name?: string; source?: string } }> : []
    const saved = rows.find((entry) => entry.id === live.id)
    expect(saved?.stay?.name).toBe('Live Wishlist Lodge')
    expect(saved?.stay?.source).toBe('live-api')

    fireEvent.click(screen.getByRole('button', { name: `Remove ${live.name} from saved stays` }))
  })
})
