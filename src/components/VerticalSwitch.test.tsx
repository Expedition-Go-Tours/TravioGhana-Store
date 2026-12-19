import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import VerticalSwitch from './VerticalSwitch'

function renderSwitch(path: string, mode: 'home' | 'browse' = 'home') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <VerticalSwitch mode={mode} />
    </MemoryRouter>,
  )
}

describe('VerticalSwitch', () => {
  afterEach(() => {
    document.querySelectorAll('nav.navbar').forEach((navbar) => navbar.remove())
    document.body.classList.remove('vertical-switching')
  })

  it('links to the four storefront verticals and marks Tours active on the homepage', () => {
    renderSwitch('/')
    const tours = screen.getByRole('link', { name: 'Tours & Activities' })
    const places = screen.getByRole('link', { name: 'Places' })
    const restaurants = screen.getByRole('link', { name: 'Restaurants' })
    const stays = screen.getByRole('link', { name: 'Hotels & Stays' })

    expect(tours).toHaveAttribute('href', '/')
    expect(tours).toHaveAttribute('aria-current', 'page')
    expect(places).toHaveAttribute('href', '/places')
    expect(places).not.toHaveAttribute('aria-current')
    expect(restaurants).toHaveAttribute('href', '/restaurants')
    expect(restaurants).not.toHaveAttribute('aria-current')
    expect(stays).toHaveAttribute('href', '/stays')
    expect(stays).not.toHaveAttribute('aria-current')
  })

  it('marks Places active on its index route', () => {
    renderSwitch('/places')
    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).not.toHaveAttribute('aria-current')
  })

  it('keeps Places active on a place detail route', () => {
    renderSwitch('/places/kakum-national-park')
    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('aria-current', 'page')
  })

  it('marks Restaurants active on its route', () => {
    renderSwitch('/restaurants')
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).not.toHaveAttribute('aria-current')
  })

  it('keeps Restaurants active on a nested URL', () => {
    renderSwitch('/restaurants/accra')
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('aria-current', 'page')
  })

  it('marks Stays active on the Stays homepage', () => {
    renderSwitch('/stays')
    expect(screen.getByRole('link', { name: 'Hotels & Stays' })).toHaveAttribute('aria-current', 'page')
    for (const name of ['Tours & Activities', 'Places', 'Restaurants']) {
      expect(screen.getByRole('link', { name })).not.toHaveAttribute('aria-current')
    }
  })

  it('keeps Stays active on a stay detail URL', () => {
    renderSwitch('/stays/kempinski-hotel-gold-coast-city')
    expect(screen.getByRole('link', { name: 'Hotels & Stays' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tours & Activities' })).toHaveAttribute('href', '/')
  })

  it('links to each vertical filter page in browse mode', () => {
    renderSwitch('/restaurants?view=all', 'browse')

    const tours = screen.getByRole('link', { name: 'Tours & Activities' })
    const places = screen.getByRole('link', { name: 'Places' })
    const restaurants = screen.getByRole('link', { name: 'Restaurants' })
    const stays = screen.getByRole('link', { name: 'Hotels & Stays' })

    expect(tours).toHaveAttribute('href', '/tours')
    expect(places).toHaveAttribute('href', '/places?view=all')
    expect(restaurants).toHaveAttribute('href', '/restaurants?view=all')
    expect(stays).toHaveAttribute('href', '/stays?sort=recommended')
    expect(restaurants).toHaveAttribute('aria-current', 'page')
  })

  it('does not wipe filters when the active browse tab is clicked', async () => {
    const router = createMemoryRouter(
      [{ path: '/restaurants', element: <VerticalSwitch mode="browse" /> }],
      { initialEntries: ['/restaurants?city=Accra'] },
    )
    render(<RouterProvider router={router} />)

    fireEvent.click(screen.getByRole('link', { name: 'Restaurants' }))
    await Promise.resolve()

    expect(router.state.location.search).toBe('?city=Accra')
  })

  it('does not apply hero navbar chrome on a browse switch', async () => {
    const navbar = document.createElement('nav')
    navbar.className = 'navbar navbar--over-hero'
    document.body.appendChild(navbar)

    renderSwitch('/restaurants?view=all', 'browse')
    fireEvent.click(screen.getByRole('link', { name: 'Places' }))

    expect(navbar.classList.contains('navbar--over-hero')).toBe(false)
    // Browse/view-all tabs keep the header stable and reveal results content.
    expect(document.body.classList.contains('vertical-switch-enter')).toBe(false)
    expect(document.body.classList.contains('vertical-switch-browse-enter')).toBe(true)

    await waitFor(() => expect(document.body.classList.contains('vertical-switching')).toBe(false))
  })

  it('navigates from the Tours home to the Stays home', async () => {
    const router = createMemoryRouter(
      [
        { path: '/', element: <VerticalSwitch /> },
        { path: '/stays', element: <div>Stays home</div> },
      ],
      { initialEntries: ['/'] },
    )
    render(<RouterProvider router={router} />)

    fireEvent.click(screen.getByRole('link', { name: 'Hotels & Stays' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/stays'))
  })

  it('replaces the history entry so tabs do not stack and Back stays useful', async () => {
    const router = createMemoryRouter(
      [
        { path: '/', element: <VerticalSwitch /> },
        { path: '/restaurants', element: <div>Restaurants home</div> },
      ],
      { initialEntries: ['/'] },
    )
    render(<RouterProvider router={router} />)

    fireEvent.click(screen.getByRole('link', { name: 'Restaurants' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/restaurants'))
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('lands the navbar in its over-hero state without a transition on click', async () => {
    const navbar = document.createElement('nav')
    navbar.className = 'navbar scrolled navbar--elevated'
    document.body.appendChild(navbar)

    renderSwitch('/restaurants?q=Accra')
    fireEvent.click(screen.getByRole('link', { name: 'Restaurants' }))

    expect(navbar.classList.contains('navbar--over-hero')).toBe(true)
    expect(navbar.classList.contains('scrolled')).toBe(false)
    expect(navbar.classList.contains('navbar--elevated')).toBe(false)
    expect(document.body.classList.contains('vertical-switching')).toBe(true)

    await waitFor(() => expect(document.body.classList.contains('vertical-switching')).toBe(false))
  })
})
