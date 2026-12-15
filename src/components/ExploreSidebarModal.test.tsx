import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import ExploreSidebarModal, { type ExploreSidebarItem } from './ExploreSidebarModal'

const lenis = vi.hoisted(() => ({
  stop: vi.fn(),
  start: vi.fn(),
}))

vi.mock('../lib/LenisProvider', () => ({
  getLenis: () => lenis,
}))

const cuisineItems: ExploreSidebarItem[] = [
  { key: 'seafood', label: 'Seafood', meta: '5 restaurants', image: null, href: '/restaurants?cuisine=seafood' },
  { key: 'ghanaian', label: 'Ghanaian', meta: '13 restaurants', image: null, href: '/restaurants?cuisine=ghanaian' },
  { key: 'italian', label: 'Italian', meta: '8 restaurants', image: null, href: '/restaurants?cuisine=italian' },
]

const regionItems: ExploreSidebarItem[] = [
  {
    key: 'Greater Accra',
    label: 'Greater Accra',
    meta: 'Accra · 22 restaurants',
    image: null,
    href: '/restaurants?region=Greater%20Accra',
  },
  {
    key: 'Ashanti',
    label: 'Ashanti',
    meta: 'Kumasi · 9 restaurants',
    image: null,
    href: '/restaurants?region=Ashanti',
  },
]

const placeRegionItems: ExploreSidebarItem[] = [
  {
    key: 'Central',
    label: 'Central',
    meta: '4 places',
    detail: 'Cape Coast Castle · Kakum National Park',
    image: null,
    href: '/places?region=Central',
  },
  {
    key: 'Ashanti',
    label: 'Ashanti',
    meta: '12 places',
    detail: 'Manhyia Palace · Kumasi Fort',
    image: null,
    href: '/places?region=Ashanti',
  },
]

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

function renderModal({
  isOpen = true,
  onClose = () => {},
  variant = 'cuisine',
  items = cuisineItems,
}: {
  isOpen?: boolean
  onClose?: () => void
  variant?: 'cuisine' | 'region' | 'places'
  items?: ExploreSidebarItem[]
} = {}) {
  const copy = variant === 'cuisine'
    ? {
        title: 'Explore by Cuisine',
        subtitle: 'Browse every cuisine.',
        searchPlaceholder: 'Search cuisines...',
        allLabel: 'All cuisines',
        resultSingular: 'cuisine',
        resultPlural: 'cuisines',
        emptyText: 'No cuisines match your search.',
      }
    : variant === 'region'
      ? {
          title: 'Explore Restaurants by Region',
          subtitle: 'Browse every region.',
          searchPlaceholder: 'Search regions or cities...',
          allLabel: 'All regions',
          resultSingular: 'region',
          resultPlural: 'regions',
          emptyText: 'No regions match your search.',
        }
      : {
          title: 'Explore Ghana by Region',
          subtitle: 'Browse every region and discover places.',
          searchPlaceholder: 'Search regions or places...',
          allLabel: 'All regions',
          resultSingular: 'region',
          resultPlural: 'regions',
          emptyText: 'No regions match your search.',
        }

  const tree = (open: boolean) => (
    <MemoryRouter initialEntries={['/restaurants']}>
      <LocationProbe />
      <Routes>
        <Route path="*" element={null} />
      </Routes>
      <ExploreSidebarModal
        isOpen={open}
        onClose={onClose}
        title={copy.title}
        subtitle={copy.subtitle}
        searchPlaceholder={copy.searchPlaceholder}
        allLabel={copy.allLabel}
        resultSingular={copy.resultSingular}
        resultPlural={copy.resultPlural}
        emptyText={copy.emptyText}
        items={items}
      />
    </MemoryRouter>
  )
  const view = render(tree(isOpen))
  return {
    ...view,
    rerenderOpen: (open: boolean) => view.rerender(tree(open)),
  }
}

describe('ExploreSidebarModal', () => {
  beforeEach(() => {
    lenis.stop.mockReset()
    lenis.start.mockReset()
    document.documentElement.style.overflow = ''
    document.body.style.overflow = ''
    document.body.style.paddingRight = ''
  })

  it('portals the drawer to body and locks the page while open', () => {
    renderModal()

    const panel = document.querySelector('.explore-sidebar-panel')
    expect(panel).not.toBeNull()
    expect(panel?.parentElement).toBe(document.body)
    expect(document.querySelector('.explore-sidebar-overlay')?.parentElement).toBe(document.body)
    expect(screen.getByRole('dialog', { name: 'Explore by Cuisine' })).toBe(panel)
    expect(document.querySelector('.explore-sidebar-content')?.hasAttribute('data-lenis-prevent')).toBe(true)

    expect(lenis.stop).toHaveBeenCalledTimes(1)
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('restores page scrolling when the drawer closes', async () => {
    const { rerenderOpen } = renderModal({ isOpen: true })
    rerenderOpen(false)

    await waitFor(() => {
      expect(lenis.start).toHaveBeenCalledTimes(1)
      expect(document.documentElement.style.overflow).toBe('')
      expect(document.body.style.overflow).toBe('')
    })
  })

  it('filters cuisines by label and shows an empty state when nothing matches', () => {
    renderModal()

    const dialog = screen.getByRole('dialog', { name: 'Explore by Cuisine' })
    const search = within(dialog).getByRole('textbox', { name: 'Search cuisines...' })

    expect(within(dialog).getByRole('button', { name: /Seafood/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Ghanaian/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Italian/ })).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'ital' } })
    expect(within(dialog).getByRole('button', { name: /Italian/ })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Seafood/ })).not.toBeInTheDocument()
    expect(within(dialog).getByText('1 cuisine')).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'nonexistent' } })
    expect(within(dialog).getByRole('status')).toHaveTextContent('No cuisines match your search.')
  })

  it('filters regions by label or city and shows the city on each tile', () => {
    renderModal({ variant: 'region', items: regionItems })

    const dialog = screen.getByRole('dialog', { name: 'Explore Restaurants by Region' })
    expect(within(dialog).getByText('Accra · 22 restaurants')).toBeInTheDocument()
    expect(within(dialog).getByText('Kumasi · 9 restaurants')).toBeInTheDocument()

    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Search regions or cities...' }), {
      target: { value: 'kumasi' },
    })
    expect(within(dialog).getByRole('button', { name: /Ashanti/ })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Greater Accra/ })).not.toBeInTheDocument()
  })

  it('renders place region detail lines and filters by a top place', () => {
    renderModal({ variant: 'places', items: placeRegionItems })

    const dialog = screen.getByRole('dialog', { name: 'Explore Ghana by Region' })
    expect(within(dialog).getByText('Cape Coast Castle · Kakum National Park')).toBeInTheDocument()
    expect(within(dialog).getByText('Manhyia Palace · Kumasi Fort')).toBeInTheDocument()

    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Search regions or places...' }), {
      target: { value: 'kakum' },
    })
    expect(within(dialog).getByRole('button', { name: /Central/ })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Ashanti/ })).not.toBeInTheDocument()
  })

  it('navigates to the filtered listing and closes when a tile is selected', () => {
    const onClose = vi.fn()
    renderModal({ onClose })

    const dialog = screen.getByRole('dialog', { name: 'Explore by Cuisine' })
    fireEvent.click(within(dialog).getByRole('button', { name: /Seafood/ }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('location')).toHaveTextContent('/restaurants?cuisine=seafood')
  })

  it('closes from the close button, Escape and the backdrop', () => {
    const onClose = vi.fn()
    renderModal({ onClose })

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(document.querySelector('.explore-sidebar-overlay')!)

    expect(onClose).toHaveBeenCalledTimes(3)
  })
})
