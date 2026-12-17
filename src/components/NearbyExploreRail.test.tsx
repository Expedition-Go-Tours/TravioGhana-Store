import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import NearbyExploreRail from './NearbyExploreRail'

function renderRail(props: Partial<Parameters<typeof NearbyExploreRail>[0]> = {}) {
  return render(
    <MemoryRouter>
      <NearbyExploreRail
        title="Restaurants near Cape Coast Castle"
        empty={false}
        {...props}
      >
        <div>card one</div>
      </NearbyExploreRail>
    </MemoryRouter>,
  )
}

describe('NearbyExploreRail', () => {
  it('renders the keyword heading, the cards and the see-all link', () => {
    renderRail({
      seeAll: { label: 'See all restaurants in Cape Coast', to: '/restaurants?city=Cape%20Coast' },
    })

    expect(
      screen.getByRole('heading', { name: 'Restaurants near Cape Coast Castle' }),
    ).toBeInTheDocument()
    expect(screen.getByText('card one')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'See all restaurants in Cape Coast' }),
    ).toHaveAttribute('href', '/restaurants?city=Cape%20Coast')
  })

  it('renders nothing when the query is empty', () => {
    const { container } = renderRail({ empty: true })
    expect(container.querySelector('.nearby-rail')).toBeNull()
  })

  it('shows the skeleton row while loading, even with nothing to show yet', () => {
    const { container } = renderRail({ empty: true, loading: true })
    expect(container.querySelector('.nearby-rail')).not.toBeNull()
    expect(container.querySelectorAll('.nearby-rail__skeleton')).toHaveLength(4)
  })

  it('omits the see-all link when there is no hub to point at', () => {
    renderRail()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('uses the shared tour rail for tour-card modules', () => {
    const { container } = renderRail({ variant: 'tours', loading: false })
    const section = container.querySelector('.nearby-rail')
    expect(section?.querySelector('.tour-rail')).not.toBeNull()
    expect(section?.querySelector('.nearby-rail__row')).toBeNull()
  })
})
