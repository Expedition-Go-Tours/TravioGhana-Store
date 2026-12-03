import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { STAYS } from '../data/stays'
import StayContinuePlanningSection from './StayContinuePlanningSection'

const state = vi.hoisted(() => ({
  stays: [] as Array<{ id: string; name: string }>,
  mobile: false,
}))

vi.mock('../hooks/useViewedStays', () => ({
  useViewedStays: () => ({
    stays: state.stays,
    viewedIds: state.stays.map((stay) => stay.id),
    clear: () => {},
  }),
}))

vi.mock('../hooks/useMediaQuery', () => ({
  default: () => state.mobile,
}))

vi.mock('./StayCard', () => ({
  default: ({ stay }: { stay: { name: string } }) => (
    <article data-testid="mobile-stay-card">{stay.name}</article>
  ),
}))

vi.mock('./StayContinueCard', () => ({
  default: ({ stay }: { stay: { name: string } }) => (
    <article data-testid="desktop-stay-card">{stay.name}</article>
  ),
}))

function renderSection() {
  return render(
    <MemoryRouter>
      <StayContinuePlanningSection />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  state.stays = []
  state.mobile = false
})

describe('StayContinuePlanningSection', () => {
  it('renders nothing until a stay has been viewed', () => {
    const { container } = renderSection()
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the viewed stays under the "Continue where you left off" heading', () => {
    state.stays = [STAYS[0], STAYS[1]]

    renderSection()

    expect(screen.getByRole('heading', { name: 'Continue where you left off' })).toBeInTheDocument()
    expect(screen.getAllByTestId('desktop-stay-card')).toHaveLength(2)
  })

  it('uses the vertical stay card on mobile', () => {
    state.stays = [STAYS[0]]
    state.mobile = true

    renderSection()

    expect(screen.getByTestId('mobile-stay-card')).toBeInTheDocument()
    expect(screen.queryByTestId('desktop-stay-card')).not.toBeInTheDocument()
  })

  it('uses the horizontal stay card on tablet and desktop', () => {
    state.stays = [STAYS[0]]
    state.mobile = false

    renderSection()

    expect(screen.getByTestId('desktop-stay-card')).toBeInTheDocument()
    expect(screen.queryByTestId('mobile-stay-card')).not.toBeInTheDocument()
  })
})
