import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import PlaceReviewsSection from './PlaceReviewsSection'
import type { PlaceReview, PlaceReviewsPage } from '../../hooks/usePlaceReviews'

vi.mock('../../hooks/useAuthUser', () => ({ useAuthUser: () => null }))
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ promptSignIn: () => {} }),
}))

let mockPage: PlaceReviewsPage

vi.mock('../../hooks/usePlaceReviews', () => ({
  usePlaceReviews: () => ({
    data: { pages: [mockPage] },
    isPending: false,
    isError: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    refetch: () => {},
  }),
  useReportPlaceReview: () => ({ mutate: () => {}, isPending: false, isError: false }),
  COMPANION_LABELS: { SOLO: 'Solo', COUPLES: 'Couples', FAMILY: 'Family', FRIENDS: 'Friends', BUSINESS: 'Business' },
  PLACE_REVIEW_REPORT_REASONS: ['Not a first-hand visit'],
}))

function renderSection() {
  return render(
    <MemoryRouter>
      <PlaceReviewsSection slug="a1-raceway" />
    </MemoryRouter>,
  )
}

function externalReview(over: Partial<PlaceReview> = {}): PlaceReview {
  return {
    id: 'e1',
    rating: 4,
    sceneryRating: null,
    historyRating: null,
    valueRating: null,
    title: 'First time karting in Ghana',
    body: 'A paraphrased summary of a published review.',
    photos: [],
    companions: ['FRIENDS'],
    visitedAt: '2017-09-01T00:00:00.000Z',
    source: 'IMPORTED',
    verified: false,
    externalSource: 'TRIPADVISOR',
    externalPublishedOn: '2017-09-23T00:00:00.000Z',
    isHighlight: false,
    helpfulCount: 0,
    author: { name: 'Tripadvisor reviewer', photoURL: null },
    createdAt: '2017-09-23T00:00:00.000Z',
    ...over,
  }
}

function page(over: Partial<PlaceReviewsPage> = {}): PlaceReviewsPage {
  return {
    attractionId: 'a1',
    reviews: [],
    externalReviews: [],
    highlight: null,
    summary: { rating: null, reviewCount: 0, distribution: null },
    externalSummary: { rating: null, reviewCount: 0, sources: { TRIPADVISOR: 0, GOOGLE_MAPS: 0 } },
    distribution: null,
    pagination: { limit: 10, hasMore: false, nextCursor: null },
    ...over,
  }
}

describe('PlaceReviewsSection', () => {
  it('shows every review source together in one rail with initials and source tags', () => {
    const highlight = externalReview({
      id: 'h1',
      body: 'Garden guide body text.',
      externalSource: 'GOOGLE_MAPS',
      isHighlight: true,
    })
    const paraphrased = externalReview({ body: 'Karting paraphrase body.' })
    const travio = externalReview({
      id: 't1',
      body: 'Travio review body.',
      source: 'TRAVIO_VERIFIED',
      verified: true,
      externalSource: null,
      rating: 5,
      author: { name: 'Ama Mensah', photoURL: null },
    })
    const sample = externalReview({
      id: 's1',
      title: 'Sample title',
      body: 'Fictional sample text.',
      isSample: true,
      externalSource: null,
      author: { name: 'Grace Appiah', photoURL: null },
    })
    mockPage = page({
      reviews: [travio],
      externalReviews: [highlight, paraphrased],
      sampleReviews: [sample],
      highlight,
      summary: { rating: 4.5, reviewCount: 4, distribution: null },
      externalSummary: { rating: 4.5, reviewCount: 2, sources: { TRIPADVISOR: 1, GOOGLE_MAPS: 1 } },
    })
    renderSection()

    // One merged rail — no per-source partition blocks.
    expect(screen.queryByText('From around the web')).toBeNull()
    expect(
      screen.queryByRole('heading', { name: 'Paraphrased reviews from Tripadvisor and Google Maps' }),
    ).toBeNull()
    // All sources appear together in the rail (the tour card design shows
    // name, meta and body only — review titles no longer render).
    expect(screen.getAllByText('Garden guide body text.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Karting paraphrase body.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Travio review body.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Fictional sample text.').length).toBeGreaterThan(0)
    // Fictional sample is tagged "from TravioGhana", not "Sample".
    expect(screen.getAllByText(/from TravioGhana/).length).toBeGreaterThan(0)
    // Reviewer initial avatar.
    expect(screen.getAllByText('AM').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /Write a review/ })).toBeInTheDocument()
    // The place rail is a pure infinite swipe — no "See all reviews" button.
    expect(screen.queryByText(/See all reviews/)).toBeNull()
  })

  it('shows the empty state when there are no reviews', () => {
    mockPage = page()
    renderSection()

    expect(screen.getByText('No Travio reviews yet')).toBeInTheDocument()
  })

  it('seeds a rating for a review that has none', () => {
    mockPage = page({
      externalReviews: [externalReview({ id: 'u1', rating: null as unknown as number })],
    })
    renderSection()

    expect(document.querySelector('.traveller-card .star-rating')).not.toBeNull()
  })
})
