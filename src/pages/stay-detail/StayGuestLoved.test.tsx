import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import StayGuestLoved from './StayGuestLoved'
import type { BookingReviewQuote } from '../../lib/bookingReviews'
import type { StayCategoryScore } from '../../lib/stayDetail'

const quote: BookingReviewQuote = {
  id: 'review-1',
  title: 'Exceptional',
  quote: 'The staff were wonderful and the pool was beautiful.',
  score: 10,
  date: '2026-11-02T10:00:00Z',
  author: 'Ama',
  country: 'Ghana',
  travellerType: 'Couple',
  stayDate: '2026-10-28',
}

const categories: StayCategoryScore[] = [
  { label: 'Staff', score: 4.9, percent: 98 },
  { label: 'Location', score: 5, percent: 100 },
  { label: 'Cleanliness', score: 4.9, percent: 98 },
  { label: 'Facilities', score: 4.9, percent: 98 },
]

const baseProps = {
  reviews: [],
  categories: [],
  fallbackCategories: categories,
  isLoading: false,
  sourceUrl: 'https://www.booking.com/hotel/gh/kempinski-gold-coast-city.html',
  hasRatings: true,
}

describe('StayGuestLoved', () => {
  it('renders live Booking.com review quotes', () => {
    render(<StayGuestLoved {...baseProps} reviews={[quote]} />)

    expect(
      screen.getByRole('heading', { name: 'See what guests loved the most:' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Recent 9+ reviews from Booking.com guests.')).toBeInTheDocument()
    expect(screen.getByText('Exceptional')).toBeInTheDocument()
    expect(screen.getByText(quote.quote)).toBeInTheDocument()
    expect(screen.getByText('Ama')).toBeInTheDocument()
    expect(screen.getByText('10.0/10')).toBeInTheDocument()
    expect(screen.getByText('Couple')).toBeInTheDocument()
    expect(screen.getByText('Booking.com')).toBeInTheDocument()
  })

  it('falls back to the highest guest categories when review text is unavailable', () => {
    render(<StayGuestLoved {...baseProps} />)

    expect(screen.getByText('Location')).toBeInTheDocument()
    expect(screen.getByText('Staff')).toBeInTheDocument()
    expect(screen.getByText('Cleanliness')).toBeInTheDocument()
    expect(screen.queryByText('Facilities')).not.toBeInTheDocument()
    expect(
      screen.getByText('The categories guests rated highest in the Booking.com guest score.'),
    ).toBeInTheDocument()
  })

  it('shows a loading state instead of stale content', () => {
    render(<StayGuestLoved {...baseProps} isLoading />)

    expect(screen.getByText('Loading recent Booking.com guest reviews…')).toBeInTheDocument()
    expect(screen.queryByText('Location')).not.toBeInTheDocument()
  })

  it('renders nothing without a Booking.com property link', () => {
    const { container } = render(<StayGuestLoved {...baseProps} sourceUrl={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when there are no reviews or ratings', () => {
    const { container } = render(
      <StayGuestLoved {...baseProps} fallbackCategories={[]} hasRatings={false} />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
