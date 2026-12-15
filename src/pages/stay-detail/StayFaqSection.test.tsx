import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import StayFaqSection from './StayFaqSection'
import type { StayFaq } from '../../lib/stayDetail'

const faqs: StayFaq[] = [
  {
    question: 'What time is check-in and check-out?',
    answer: 'Check-in is from 14:00 and check-out is until 12:00.',
  },
  {
    question: 'Is parking available?',
    answer: 'Parking is listed among the property facilities.',
  },
]

function renderFaqs() {
  return render(
    <MemoryRouter>
      <StayFaqSection faqs={faqs} />
    </MemoryRouter>,
  )
}

describe('StayFaqSection', () => {
  it('expands one answer at a time and collapses it on a second click', async () => {
    renderFaqs()

    const checkIn = screen.getByRole('button', { name: faqs[0].question })
    const parking = screen.getByRole('button', { name: faqs[1].question })

    expect(checkIn).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText(faqs[0].answer)).not.toBeInTheDocument()

    fireEvent.click(checkIn)
    expect(checkIn).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(faqs[0].answer)).toBeInTheDocument()

    fireEvent.click(parking)
    expect(parking).toHaveAttribute('aria-expanded', 'true')
    expect(checkIn).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(screen.queryByText(faqs[0].answer)).not.toBeInTheDocument())
    expect(screen.getByText(faqs[1].answer)).toBeInTheDocument()

    fireEvent.click(parking)
    expect(parking).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(screen.queryByText(faqs[1].answer)).not.toBeInTheDocument())
  })

  it('keeps the ask-a-question card', () => {
    renderFaqs()

    expect(screen.getByRole('heading', { name: 'Travellers are asking' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Still looking?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ask a question' })).toHaveAttribute(
      'href',
      '/contact-us',
    )
  })
})
