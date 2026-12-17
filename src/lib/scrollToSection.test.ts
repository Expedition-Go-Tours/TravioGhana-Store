import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { scrollToSection } from './scrollToSection'
import { getLenis } from './LenisProvider'

vi.mock('./LenisProvider', () => ({
  getLenis: vi.fn(),
}))

const mockGetLenis = vi.mocked(getLenis)
type LenisDouble = { scrollTo: ReturnType<typeof vi.fn>; resize: ReturnType<typeof vi.fn> }

function mountSection(id: string) {
  const el = document.createElement('section')
  el.id = id
  el.getBoundingClientRect = () => ({ top: 500, bottom: 900, left: 0, right: 0, width: 1200, height: 400, x: 0, y: 500, toJSON: () => ({}) })
  document.body.appendChild(el)
  return el
}

describe('scrollToSection', () => {
  beforeEach(() => {
    document.documentElement.style.setProperty('--navbar-height', '72px')
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    window.history.replaceState(null, '', '/december-deals')
  })

  afterEach(() => {
    document.body.innerHTML = ''
    document.documentElement.style.removeProperty('--navbar-height')
    vi.restoreAllMocks()
    mockGetLenis.mockReset()
  })

  it('drives Lenis to the section with the navbar offset and updates the hash', () => {
    const el = mountSection('combo-builder')
    const lenis: LenisDouble = { scrollTo: vi.fn(), resize: vi.fn() }
    mockGetLenis.mockReturnValue(lenis as never)

    expect(scrollToSection('combo-builder')).toBe(true)
    expect(lenis.resize).toHaveBeenCalledTimes(1)
    expect(lenis.scrollTo).toHaveBeenCalledWith(el, {
      offset: -(72 + 16),
      duration: 1.05,
      force: true,
    })
    expect(window.location.hash).toBe('#combo-builder')
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('cancels out the CSS scroll-margin-top that Lenis also subtracts', () => {
    const el = mountSection('combo-builder')
    el.style.scrollMarginTop = '88px'
    const lenis: LenisDouble = { scrollTo: vi.fn(), resize: vi.fn() }
    mockGetLenis.mockReturnValue(lenis as never)

    scrollToSection('combo-builder')
    // Lenis target = nodeTop - 88 (scroll margin) + 0 = nodeTop - 88: lands at
    // navbar + 16px, not 176px.
    expect(lenis.scrollTo).toHaveBeenCalledWith(el, {
      offset: 0,
      duration: 1.05,
      force: true,
    })
  })

  it('accepts a leading # and an explicit offset', () => {
    const el = mountSection('hero-products')
    const lenis: LenisDouble = { scrollTo: vi.fn(), resize: vi.fn() }
    mockGetLenis.mockReturnValue(lenis as never)

    scrollToSection('#hero-products', { offset: 100, duration: 0.8, updateHash: false })
    expect(lenis.scrollTo).toHaveBeenCalledWith(el, {
      offset: -100,
      duration: 0.8,
      force: true,
    })
    expect(window.location.hash).toBe('')
  })

  it('uses an immediate Lenis jump when reduced motion is requested', () => {
    mountSection('combo-builder')
    const lenis: LenisDouble = { scrollTo: vi.fn(), resize: vi.fn() }
    mockGetLenis.mockReturnValue(lenis as never)
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: true })),
    })

    scrollToSection('combo-builder')
    expect(lenis.scrollTo).toHaveBeenCalledWith(expect.any(HTMLElement), {
      offset: -88,
      immediate: true,
      force: true,
    })
  })

  it('falls back to a native smooth scroll when Lenis is not mounted', () => {
    mountSection('combo-builder')
    mockGetLenis.mockReturnValue(null)
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: false })),
    })

    scrollToSection('combo-builder')
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 412, behavior: 'smooth' })
  })

  it('jumps immediately for deep-link arrivals even with motion enabled', () => {
    const el = mountSection('combo-builder')
    const lenis: LenisDouble = { scrollTo: vi.fn(), resize: vi.fn() }
    mockGetLenis.mockReturnValue(lenis as never)
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: false })),
    })

    scrollToSection('combo-builder', { immediate: true, updateHash: false })

    expect(lenis.scrollTo).toHaveBeenCalledWith(el, {
      offset: -(72 + 16),
      immediate: true,
      force: true,
    })
    expect(window.location.hash).toBe('')
  })

  it('uses instant native scrolling for immediate jumps when Lenis is absent', () => {
    mountSection('combo-builder')
    mockGetLenis.mockReturnValue(null)
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: false })),
    })

    scrollToSection('combo-builder', { immediate: true, updateHash: false })

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 412, behavior: 'instant' })
  })

  it('returns false when the section does not exist', () => {
    expect(scrollToSection('missing-section')).toBe(false)
  })
})
