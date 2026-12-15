import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import PlaceRail from './PlaceRail'

function renderRail(children: React.ReactNode = <div>card</div>) {
  return render(
    <MemoryRouter>
      <PlaceRail title="Beaches & Coastal Escapes" viewAllLink="/places?section=beaches">
        {children}
      </PlaceRail>
    </MemoryRouter>,
  )
}

describe('PlaceRail', () => {
  it('renders the heading, the view-all link and the cards', () => {
    renderRail(<article data-testid="card">card</article>)

    expect(screen.getByRole('heading', { name: 'Beaches & Coastal Escapes' })).toBeInTheDocument()
    expect(document.querySelector('.section-view-all')).toHaveAttribute('href', '/places?section=beaches')
    expect(screen.getByTestId('card')).toBeInTheDocument()
    expect(document.querySelector('.place-rail__track')).not.toBeNull()
  })

  it('uses the places heading treatment, not the tour rail one', () => {
    renderRail()

    const heading = screen.getByRole('heading', { name: 'Beaches & Coastal Escapes' })
    expect(heading.closest('.section-heading--places')).not.toBeNull()
  })

  it('disables both arrows when the row fits, so they never look live with nothing to scroll', () => {
    renderRail()

    expect(screen.getByRole('button', { name: 'Scroll left' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Scroll right' })).toBeDisabled()
  })

  it('supports a View All button action instead of a link', () => {
    const onViewAllClick = vi.fn()
    render(
      <MemoryRouter>
        <PlaceRail title="Explore Ghana by Region" onViewAllClick={onViewAllClick}>
          <div>card</div>
        </PlaceRail>
      </MemoryRouter>,
    )

    const button = screen.getByRole('button', { name: 'View All' })
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    fireEvent.click(button)
    expect(onViewAllClick).toHaveBeenCalledTimes(1)
  })

  it('renders no empty heading when the rail has no cards', () => {
    const { container } = renderRail([])

    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('heading', { name: 'Beaches & Coastal Escapes' })).toBeNull()
  })
})
