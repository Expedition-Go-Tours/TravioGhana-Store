import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import TourItineraryPreview from './TourItineraryPreview'
import type { ItineraryDay } from '../../lib/tourTypes'

vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children?: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: string | { defaultValue?: string }) =>
      typeof options === 'string' ? options : (options?.defaultValue ?? key),
  }),
}))

const itinerary: ItineraryDay[] = [
  {
    day: 1,
    title: 'Cape Coast Castle',
    locationCity: 'Cape Coast',
    locationCountry: 'Ghana',
    description: 'A guided walk through the castle.',
    duration: 2,
    durationUnit: 'hour',
    admissionIncluded: 'yes',
  },
]

describe('TourItineraryPreview download', () => {
  it('offers a download button when the tour has an itinerary', () => {
    const onDownload = vi.fn()
    render(<TourItineraryPreview itinerary={itinerary} onDownload={onDownload} />)

    fireEvent.click(screen.getByRole('button', { name: /download itinerary/i }))

    expect(onDownload).toHaveBeenCalledTimes(1)
  })

  it('shows the preparing state and disables the button while generating', () => {
    render(
      <TourItineraryPreview
        itinerary={itinerary}
        onDownload={vi.fn()}
        downloading
      />,
    )

    const button = screen.getByRole('button', { name: /preparing pdf/i })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('does not offer a download when there is no itinerary', () => {
    render(<TourItineraryPreview itinerary={[]} onDownload={vi.fn()} />)

    expect(screen.getByText('tourDetail.noItinerary')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /download itinerary/i })).not.toBeInTheDocument()
  })
})
