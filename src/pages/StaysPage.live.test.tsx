import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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
vi.mock('../hooks/useStays', () => ({
  useStays: () => [
    {
      id: 'live-test-property',
      slug: 'live-test-property',
      name: 'Live Test Property',
      city: 'Accra',
      area: 'Ridge',
      region: 'Greater Accra',
      type: 'Hotel',
      categories: ['hotels'],
      features: ['Free Wi-Fi'],
      priceGhs: 1200,
      priceUsd: 77,
      rating: 4.8,
      reviewCount: 12,
      description: 'A live property returned by the Stays API.',
      photos: [],
      source: 'live-api',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-07T10:00:00.000Z',
    },
  ],
}))

function renderPage(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <StaysPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StaysPage live catalogue', () => {
  it('shows a live API property in the New Listings rail', () => {
    renderPage('/stays')

    const newListings = screen.getByRole('heading', { name: 'New Listings' })
    const section = newListings.closest('section')
    expect(section).not.toBeNull()
    expect(within(section as HTMLElement).getByText('Live Test Property')).toBeInTheDocument()
  })
})
