import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import StayGuestLoved from './StayGuestLoved'
import type { GoogleReviewQuote } from '../../lib/googleReviews'
import type { StayCategoryScore } from '../../lib/stayDetail'

const quote: GoogleReviewQuote = {
  id: 'google-review-0',
  quote: 'The staff were wonderful and the pool was beautiful.',
  score: 5,
  date: 'a week ago',
  author: 'Ama',
}

const categories: StayCategoryScore[] = [
  { label: 'Staff', score: 4.9, percent: 98 },
  { label: 'Location', score: 5, percent: 100 },
  { label: 'Cleanliness', score: 4.9, percent: 98 },
  { label: 'Facilities', score: 4.9, percent: 98 },
]

const baseProps = {
  reviews: [],
  fallbackCategories: categories,
  isLoading: false,
  reviewsUrl: 'https://www.google.com/maps/search/?api=1&query=Kempinski%20Hotel%20Accra',
  hasRatings: true,
}

describe('StayGuestLoved', () => {
  it('renders live Google review quotes', () => {
    render(<StayGuestLoved {...baseProps} reviews={[quote]} />)

    expect(
      screen.getByRole('heading', { name: 'See what guests loved the most:' }),
    ).toBeInTheDocument()
    expect(screen.getByText('5-star Google reviews.')).toBeInTheDocument()
    expect(screen.getByText(quote.quote)).toBeInTheDocument()
    expect(screen.getByText('Ama')).toBeInTheDocument()
    expect(screen.getByText('5.0/5')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Google reviews/i })).toHaveAttribute(
      'href',
      baseProps.reviewsUrl,
    )
  })

  it('falls back to the highest guest categories when Google reviews are unavailable', () => {
    render(<StayGuestLoved {...baseProps} />)

    expect(screen.getByText('Location')).toBeInTheDocument()
    expect(screen.getByText('Staff')).toBeInTheDocument()
    expect(screen.getByText('Cleanliness')).toBeInTheDocument()
    expect(screen.queryByText('Facilities')).not.toBeInTheDocument()
    expect(
      screen.getByText('The categories guests rated highest in the guest score.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Guest score')).toBeInTheDocument()
  })

  it('shows a loading state instead of stale content', () => {
    render(<StayGuestLoved {...baseProps} isLoading />)

    expect(screen.getByText('Loading recent Google reviews…')).toBeInTheDocument()
    expect(screen.queryByText('Location')).not.toBeInTheDocument()
  })

  it('renders nothing without a Google reviews link', () => {
    const { container } = render(<StayGuestLoved {...baseProps} reviewsUrl={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when there are no reviews or ratings', () => {
    const { container } = render(
      <StayGuestLoved {...baseProps} fallbackCategories={[]} hasRatings={false} />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
