import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8')

describe('hero-tour golden pulse across the storefront', () => {
  const css = read('src/index.css')

  it('applies the pulse globally rather than only on the homepage route', () => {
    expect(css).not.toMatch(/\.page-home \.hero-tour-pulse-card/)
    expect(css).toMatch(/\.hero-tour-pulse-card\s*\{/)
    expect(css).toMatch(/\.hero-tour-pulse-card::after\s*\{/)
  })

  it('animates a breathing gold halo and rotating gold rim', () => {
    expect(css).toMatch(/@property --hero-card-pulse-angle/)
    expect(css).toMatch(/@keyframes hero-tour-card-halo/)
    expect(css).toMatch(/@keyframes hero-tour-card-rim/)
    expect(css).toMatch(/\.hero-tour-pulse-card::after\s*\{[^}]*conic-gradient/s)
    expect(css).toMatch(/\.hero-tour-pulse-card::after\s*\{[^}]*pointer-events:\s*none/s)
  })

  it('honours reduced-motion preferences globally', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*\.hero-tour-pulse-card\s*\{[^}]*animation:\s*none[\s\S]*\.hero-tour-pulse-card::after\s*\{[^}]*animation:\s*none/s,
    )
  })

  it('is applied by every tour card implementation', () => {
    const cardFiles = [
      'src/components/TourCard.tsx',
      'src/components/TopRecommendationsSlider.tsx',
      'src/components/TopRecommendationsGrid.tsx',
      'src/components/ContinuePlanningCard.tsx',
      'src/pages/tour-detail/SimilarTourCard.tsx',
      'src/pages/december-deals/DecemberHeroCard.tsx',
    ]
    for (const file of cardFiles) {
      const source = read(file)
      expect(source, file).toContain('hero-tour-pulse-card')
      expect(source, file).toContain('heroTourPulseDelay')
    }
  })

  it('gives clipped card rails vertical room for the golden halo', () => {
    const railFiles: [string, RegExp][] = [
      ['src/pages/tour-detail/RelatedTours.css', /\.related-tours-container\s*\{[^}]*padding:\s*12px 0 16px/s],
      ['src/pages/tour-detail/SupplierSection.css', /\.supplier-tours-scroll\s*\{[^}]*padding:\s*12px 0 16px/s],
      ['src/pages/SupplierPage.css', /\.supplier-rail\s*\{[^}]*padding-top:\s*12px[^}]*padding-bottom:\s*16px/s],
      ['src/components/TopRecommendationsSlider.css', /\.top-recs-rail\s*\{[^}]*padding:\s*12px 0 16px/s],
      ['src/components/TopRecommendationsGrid.css', /\.top-recs-grid\s*\{[^}]*padding:\s*12px 0 16px/s],
      ['src/components/ContinuePlanningSection.css', /\.continue-planning-carousel\s*\{[^}]*padding:\s*12px 0 16px/s],
      ['src/components/booking/TourCarouselSection.css', /\.carousel-track\s*\{[^}]*padding:\s*12px 0 16px/s],
    ]
    for (const [file, pattern] of railFiles) {
      expect(read(file), file).toMatch(pattern)
    }
  })
})
