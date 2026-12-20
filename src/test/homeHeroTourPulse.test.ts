import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8')

describe('December hero-tour golden pulse scope', () => {
  const css = read('src/index.css')

  it('keeps the pulse CSS available for December Deals hero cards', () => {
    expect(css).toMatch(/\.hero-tour-pulse-card\s*\{/)
    expect(css).toMatch(/\.hero-tour-pulse-card::after\s*\{/)
    expect(css).toMatch(/@keyframes hero-tour-card-halo/)
    expect(css).toMatch(/@keyframes hero-tour-card-rim/)
  })

  it('animates a breathing gold halo and rotating gold rim', () => {
    expect(css).toMatch(/@property --hero-card-pulse-angle/)
    expect(css).toMatch(/\.hero-tour-pulse-card::after\s*\{[^}]*conic-gradient/s)
    expect(css).toMatch(/\.hero-tour-pulse-card::after\s*\{[^}]*pointer-events:\s*none/s)
  })

  it('honours reduced-motion preferences for the pulse', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*\.hero-tour-pulse-card\s*\{[^}]*animation:\s*none[\s\S]*\.hero-tour-pulse-card::after\s*\{[^}]*animation:\s*none/s,
    )
  })

  it('is applied only by the December Deals hero card', () => {
    const decemberHero = read('src/pages/december-deals/DecemberHeroCard.tsx')
    expect(decemberHero).toContain('hero-tour-pulse-card')
    expect(decemberHero).toContain('heroTourPulseDelay')

    const nonDealsCardFiles = [
      'src/components/TourCard.tsx',
      'src/components/TopRecommendationsSlider.tsx',
      'src/components/TopRecommendationsGrid.tsx',
      'src/components/ContinuePlanningCard.tsx',
      'src/pages/tour-detail/SimilarTourCard.tsx',
    ]
    for (const file of nonDealsCardFiles) {
      const source = read(file)
      expect(source, file).not.toContain('hero-tour-pulse-card')
      expect(source, file).not.toContain('heroTourPulseDelay')
    }
  })

  it('restores normal rail spacing now that the halo is December-Deals-only', () => {
    expect(read('src/pages/tour-detail/RelatedTours.css')).toMatch(
      /\.related-tours-container\s*\{[^}]*padding-bottom:\s*8px/s,
    )
    expect(read('src/pages/tour-detail/SupplierSection.css')).toMatch(
      /\.supplier-tours-scroll\s*\{[^}]*padding-bottom:\s*8px/s,
    )
    expect(read('src/pages/SupplierPage.css')).not.toContain('hero-tour golden halo')
    expect(read('src/components/TopRecommendationsSlider.css')).toMatch(
      /\.top-recs-rail\s*\{[^}]*padding:\s*4px 0 8px/s,
    )
    expect(read('src/components/TopRecommendationsGrid.css')).toMatch(
      /\.top-recs-grid\s*\{[^}]*padding:\s*4px 0 8px/s,
    )
    expect(read('src/components/ContinuePlanningSection.css')).toMatch(
      /\.continue-planning-carousel\s*\{[^}]*padding:\s*4px 0 12px/s,
    )
    expect(read('src/components/booking/TourCarouselSection.css')).toMatch(
      /\.carousel-track\s*\{[^}]*padding:\s*4px 0 10px/s,
    )
  })
})
