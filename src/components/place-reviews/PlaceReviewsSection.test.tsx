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
  it('shows imported paraphrases separately with source attribution and highlight', () => {
    const highlight = externalReview({
      id: 'h1',
      title: 'An hour with a garden guide',
      externalSource: 'GOOGLE_MAPS',
      isHighlight: true,
    })
    const paraphrased = externalReview()
    mockPage = page({
      externalReviews: [highlight, paraphrased],
      highlight,
      externalSummary: {
        rating: 4.5,
        reviewCount: 2,
        sources: { TRIPADVISOR: 1, GOOGLE_MAPS: 1 },
      },
    })
    renderSection()

    expect(screen.getByRole('heading', { name: 'Paraphrased reviews from Tripadvisor and Google Maps' })).toBeInTheDocument()
    expect(screen.getByText('An hour with a garden guide')).toBeInTheDocument()
    expect(screen.getByText('First time karting in Ghana')).toBeInTheDocument()
    expect(screen.getByText('Highlight')).toBeInTheDocument()
    expect(screen.getByText('Paraphrase')).toBeInTheDocument()
    expect(screen.getByText(/included in the rating shown on this page/)).toBeInTheDocument()
    expect(screen.getByText('No Travio reviews yet')).toBeInTheDocument()
  })

  it('renders no external block when there are no imported reviews', () => {
    mockPage = page()
    renderSection()

    expect(screen.queryByText('From around the web')).toBeNull()
    expect(screen.getByText('No Travio reviews yet')).toBeInTheDocument()
  })
})
