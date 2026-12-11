import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import VerticalSwitch from './VerticalSwitch'

function renderSwitch(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <VerticalSwitch />
    </MemoryRouter>,
  )
}

describe('VerticalSwitch', () => {
  afterEach(() => {
    document.querySelectorAll('nav.navbar').forEach((navbar) => navbar.remove())
    document.body.classList.remove('vertical-switching')
  })

  it('links to every vertical and marks Tours active on the homepage', () => {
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

  it('marks Hotels & Stays active on the stays route and nested detail pages', () => {
    renderSwitch('/stays')
    expect(screen.getByRole('link', { name: 'Hotels & Stays' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Restaurants' })).not.toHaveAttribute('aria-current')
  })

  it('keeps Hotels & Stays active on a stay detail URL', () => {
    renderSwitch('/stays/kempinski-hotel-gold-coast-city')
    expect(screen.getByRole('link', { name: 'Hotels & Stays' })).toHaveAttribute('aria-current', 'page')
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
