import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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
  return render(
    <MemoryRouter>
      <StayContinueCard stay={stay} />
    </MemoryRouter>,
  )
}

describe('StayContinueCard', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('opens the property detail in a new tab when clicked', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderCard()

    fireEvent.click(screen.getByRole('link', { name: `View ${stay.name}` }))

    expect(open).toHaveBeenCalledWith(`/stays/${stay.slug}`, '_blank', 'noopener')
  })

  it('keeps the title as a crawlable new-tab link', () => {
    renderCard()

    const titleLink = screen.getByRole('link', { name: stay.name })
    expect(titleLink).toHaveAttribute('href', `/stays/${stay.slug}`)
    expect(titleLink).toHaveAttribute('target', '_blank')
    expect(titleLink).toHaveAttribute('rel', 'noopener')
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
