import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8')

describe('homepage hero-tour golden pulse', () => {
  const css = read('src/index.css')
  const app = read('src/App.tsx')
  const tourCard = read('src/components/TourCard.tsx')
  const slider = read('src/components/TopRecommendationsSlider.tsx')

  it('scopes the pulse to the exact homepage route', () => {
    expect(app).toMatch(/if \(cleanPath === '\/'\) classes\.push\('page-home'\)/)
    expect(css).toMatch(/\.page-home \.hero-tour-pulse-card\s*\{/)
  })

  it('animates a breathing gold halo and rotating gold rim', () => {
    expect(css).toMatch(/@property --hero-card-pulse-angle/)
    expect(css).toMatch(/@keyframes hero-tour-card-halo/)
    expect(css).toMatch(/@keyframes hero-tour-card-rim/)
    expect(css).toMatch(/\.page-home \.hero-tour-pulse-card::after\s*\{[^}]*conic-gradient/s)
    expect(css).toMatch(/\.page-home \.hero-tour-pulse-card::after\s*\{[^}]*pointer-events:\s*none/s)
  })

  it('honours reduced-motion preferences', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*\.page-home \.hero-tour-pulse-card\s*\{[^}]*animation:\s*none[\s\S]*\.page-home \.hero-tour-pulse-card::after\s*\{[^}]*animation:\s*none/s,
    )
  })

  it('is applied by both actual homepage tour card implementations', () => {
    expect(tourCard).toContain('hero-tour-pulse-card')
    expect(tourCard).toContain('heroTourPulseDelay')
    expect(slider).toContain('hero-tour-pulse-card')
    expect(slider).toContain('heroTourPulseDelay')
  })
})
