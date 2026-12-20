import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import StripeCardBrands from './StripeCardBrands'

afterEach(() => {
  cleanup()
})

describe('StripeCardBrands', () => {
  it('renders four compact decorative card-network marks inline with fixed 12px height', () => {
    const { container } = render(
      <StripeCardBrands className="dc-payment-card-brands" logoClassName="brand-mark" />,
    )

    const strip = container.querySelector('.dc-payment-card-brands')
    expect(strip).not.toBeNull()
    expect(strip).toHaveAttribute('aria-hidden', 'true')
    expect(strip?.querySelectorAll('img')).toHaveLength(0)

    const marks = Array.from(strip?.querySelectorAll('svg') ?? [])
    expect(marks).toHaveLength(4)
    for (const mark of marks) {
      expect(mark).toHaveClass('brand-mark')
      expect(mark).toHaveAttribute('height', '12')
      expect(mark).toHaveAttribute('aria-hidden', 'true')
      expect(Number(mark.getAttribute('width'))).toBeGreaterThan(0)
    }
  })
})
