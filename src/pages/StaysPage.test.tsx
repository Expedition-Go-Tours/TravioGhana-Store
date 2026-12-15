import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import VerticalShell from '../components/VerticalShell'
import StaysPage from './StaysPage'

vi.mock('../components/SEO', () => ({ default: () => null }))
vi.mock('../components/Footer', () => ({ default: () => <footer>FOOTER</footer> }))
vi.mock('../components/StayCard', () => ({
  default: ({ stay }: { stay: { name: string; priceGhs: number } }) => (
    <article data-testid="stay-card">
      {stay.name}
      <span>{stay.priceGhs}</span>
    </article>
  ),
}))

function renderPage(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<VerticalShell />}>
            <Route path="/stays" element={<StaysPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StaysPage', () => {
  it('renders the landing page rails and category links', () => {
    renderPage('/stays')

    expect(screen.getByRole('heading', { name: 'Find Your Perfect Stay in Ghana' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What are you looking for?' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Recommended For You' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Likely To Sell Out' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What Travellers are Saying' })).toBeInTheDocument()
    const hotelsCategory = screen
      .getAllByRole('link', { name: /Hotels/ })
      .find((link) => link.getAttribute('href') === '/stays?category=hotels')
    expect(hotelsCategory).toBeInTheDocument()
    expect(screen.getAllByTestId('stay-card').length).toBeGreaterThan(5)
    expect(screen.getByText('FOOTER')).toBeInTheDocument()
  })

  it('shows the filtered results view for a place URL', () => {
    renderPage('/stays?place=Accra&category=hotels')

    expect(screen.getByRole('heading', { name: 'Stays in Accra' })).toBeInTheDocument()
    expect(screen.getByText(/stays? available/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Likely To Sell Out' })).not.toBeInTheDocument()
    expect(screen.getAllByTestId('stay-card').length).toBeGreaterThan(0)
    expect(screen.getByText(/Prototype inventory:/)).toBeInTheDocument()
  })

  it('shows an empty state when a place has no inventory', () => {
    renderPage('/stays?place=Nowhere')

    expect(screen.getByRole('heading', { name: 'Stays in Nowhere' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'No stays match these filters' })).toBeInTheDocument()
  })

  it('renders the filters and the prototype note on the results view', () => {
    renderPage('/stays?q=beach')

    expect(screen.getByRole('heading', { name: 'Stays matching “beach”' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Beach Resorts' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear all filters' })).toBeInTheDocument()
  })
})
