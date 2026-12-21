import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import TourDetailSkeleton from './TourDetailSkeleton'

afterEach(cleanup)

describe('TourDetailSkeleton', () => {
  it('mirrors the mobile gallery shelf and desktop mosaic', () => {
    const { container } = render(<TourDetailSkeleton />)

    expect(container.querySelector('.tds')?.getAttribute('aria-busy')).toBe('true')
    const mobile = container.querySelector('.tds-gallery-mobile')
    expect(mobile).toBeTruthy()
    expect(mobile?.querySelector('.tds-gallery-primary')).toBeTruthy()
    expect(mobile?.querySelectorAll('.tds-gallery-half')).toHaveLength(2)
    expect(mobile?.querySelector('.tds-gallery-next')).toBeTruthy()
    expect(container.querySelector('.tds-mosaic')).toBeTruthy()
  })
})
