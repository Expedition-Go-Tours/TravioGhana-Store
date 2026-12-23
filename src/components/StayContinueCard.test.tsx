import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import StayContinueCard from './StayContinueCard'
import { STAYS } from '../data/stays'

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))
vi.mock('./FormattedPrice', () => ({
  default: ({ usdPrice }: { usdPrice: number }) => <span data-testid="stay-price">{usdPrice}</span>,
}))
vi.mock('./shared/OptimizedImage', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}))

const stay = STAYS[0]

function renderCard() {
  const router = createMemoryRouter(
    [
      { path: '/stays', element: <StayContinueCard stay={stay} /> },
      { path: '/stays/:slug', element: <div>STAY_DETAIL</div> },
    ],
    { initialEntries: ['/stays'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

function renderCardWithContainer(cardStay = stay) {
  const router = createMemoryRouter(
    [
      { path: '/stays', element: <StayContinueCard stay={cardStay} /> },
      { path: '/stays/:slug', element: <div>STAY_DETAIL</div> },
    ],
    { initialEntries: ['/stays'] },
  )
  return {
    router,
    ...render(<RouterProvider router={router} />),
  }
}

describe('StayContinueCard', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('navigates in the same tab when clicked', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const router = renderCard()

    fireEvent.click(screen.getByRole('link', { name: `View ${stay.name}` }))

    expect(router.state.location.pathname).toBe(`/stays/${stay.slug}`)
    expect(open).not.toHaveBeenCalled()
  })

  it('keeps modifier-click opening a new tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const router = renderCard()

    fireEvent.click(screen.getByRole('link', { name: `View ${stay.name}` }), { ctrlKey: true })

    expect(open).toHaveBeenCalledWith(`/stays/${stay.slug}`, '_blank', 'noopener')
    expect(router.state.location.pathname).toBe('/stays')
  })

  it('keeps the title as a crawlable same-tab link', () => {
    renderCard()

    const titleLink = screen.getByRole('link', { name: stay.name })
    expect(titleLink).toHaveAttribute('href', `/stays/${stay.slug}`)
    expect(titleLink).not.toHaveAttribute('target', '_blank')
    expect(titleLink).not.toHaveAttribute('rel', 'noopener')
  })

  it('uses property-specific icons instead of generic checks for its facts', () => {
    const custom = {
      ...stay,
      features: ['Outdoor pool', 'Spa', 'Custom feature without a mapping'],
    }
    const { container } = renderCardWithContainer(custom)

    const facts = container.querySelectorAll('.cp-card-facts li')
    expect(facts).toHaveLength(3)
    expect(facts[0].querySelector('svg')).toHaveClass('lucide-waves-ladder')
    expect(facts[1].querySelector('svg')).toHaveClass('lucide-flower-2')
    expect(facts[2].querySelector('svg')).toHaveClass('lucide-sparkles')
    expect(container.querySelector('.cp-card-facts .lucide-check')).toBeNull()
    expect(screen.getByText('Outdoor pool')).toBeInTheDocument()
  })

  it('toggles saved state without opening a new tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderCard()

    fireEvent.click(screen.getByRole('button', { name: `Save ${stay.name}` }))

    expect(open).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: `Remove ${stay.name} from saved stays` })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
