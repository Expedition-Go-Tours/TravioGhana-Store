import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import OptimizedImage from './OptimizedImage'

const CLOUDINARY = 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'

describe('OptimizedImage', () => {
  it('builds a custom responsive width ladder while preserving the aspect ratio', () => {
    render(
      <OptimizedImage
        src={CLOUDINARY}
        alt="Sample"
        width={320}
        height={430}
        widths={[640, 320, 480, 320]}
        sizes="(max-width: 760px) 90vw, 300px"
      />,
    )
    const img = screen.getByAltText('Sample') as HTMLImageElement
    expect(img.getAttribute('srcset')).toContain('w_320,h_430')
    expect(img.getAttribute('srcset')).toContain('w_480,h_645')
    expect(img.getAttribute('srcset')).toContain('w_640,h_860')
    expect(img.getAttribute('srcset')).not.toContain('w_960')
    expect(img.getAttribute('sizes')).toBe('(max-width: 760px) 90vw, 300px')
    expect(img.getAttribute('loading')).toBe('lazy')
    expect(img.getAttribute('decoding')).toBe('async')
  })

  it('marks a priority image eager/high and keeps the default two-width ladder otherwise', () => {
    render(
      <OptimizedImage
        src={CLOUDINARY}
        alt="Hero"
        width={200}
        priority
      />,
    )
    const img = screen.getByAltText('Hero')
    expect(img.getAttribute('loading')).toBe('eager')
    expect(img.getAttribute('fetchpriority')).toBe('high')
    expect(img.getAttribute('srcset')).toContain('w_200')
    expect(img.getAttribute('srcset')).toContain('w_400')
  })
})
