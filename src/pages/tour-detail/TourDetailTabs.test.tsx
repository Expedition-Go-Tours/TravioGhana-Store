import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import TourDetailTabs from './TourDetailTabs'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: string) => fallback ?? _key,
  }),
}))

const tabs = [
  { key: 'overview', label: 'Overview' },
  { key: 'key-info', label: 'Key Info' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'supplier', label: 'Supplier' },
]

describe('TourDetailTabs', () => {
  it('keeps the back button slot mounted when hidden so the bar cannot reflow', () => {
    const onBack = vi.fn()
    const { rerender } = render(
      <TourDetailTabs
        tabs={tabs}
        activeTab="overview"
        onTabChange={() => {}}
        onBack={onBack}
        showBack={false}
      />,
    )

    const hiddenBack = document.querySelector('.tour-detail-tabs-back') as HTMLButtonElement
    expect(document.querySelectorAll('.tour-detail-tabs button')).toHaveLength(5)
    expect(hiddenBack).toHaveClass('tour-detail-tabs-back--hidden')
    expect(hiddenBack).toHaveAttribute('aria-hidden', 'true')
    expect(hiddenBack).toHaveAttribute('tabindex', '-1')

    rerender(
      <TourDetailTabs
        tabs={tabs}
        activeTab="overview"
        onTabChange={() => {}}
        onBack={onBack}
        showBack
      />,
    )

    const visibleBack = document.querySelector('.tour-detail-tabs-back') as HTMLButtonElement
    expect(visibleBack).toBe(hiddenBack)
    expect(document.querySelectorAll('.tour-detail-tabs button')).toHaveLength(5)
    expect(visibleBack).not.toHaveClass('tour-detail-tabs-back--hidden')
    expect(visibleBack).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('button', { name: 'Go back' })).toBe(visibleBack)
  })
})
