import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8')

describe('combo checkout topbar', () => {
  const tsx = read('src/pages/december-deals/ComboCheckoutPage.tsx')
  const css = read('src/pages/december-deals/ComboCheckoutPage.css')

  it('aligns both checkout and payment topbars inside the shared content column', () => {
    expect(tsx.match(/className="dc-topbar-inner"/g)).toHaveLength(2)
    expect(css).toMatch(/--dc-shell-max:\s*1180px/)
    expect(css).toMatch(/\.dc-payment-page\s*\{[^}]*--dc-shell-max:\s*1040px/s)
    expect(css).toMatch(
      /\.dc-topbar-inner\s*\{[^}]*width:\s*min\(var\(--dc-shell-max\),\s*calc\(100% - 48px\)\)/s,
    )
    expect(css).toMatch(
      /\.dc-topbar-inner\s*\{[^}]*margin:\s*0 auto;/s,
    )
  })

  it('uses a simple visible Back label on both topbars', () => {
    expect(tsx.match(/<span>Back<\/span>/g)).toHaveLength(2)
    expect(tsx).toContain('aria-label="Back to December Deals"')
    expect(tsx).toContain('aria-label="Cancel payment and go back to December Deals"')
    expect(tsx).not.toContain('Cancel and go back')
    expect(tsx).not.toMatch(/>\s*December Deals\s*<\/Link>/)
  })

  it('keeps the mobile topbar aligned with the mobile shell', () => {
    expect(css).toMatch(
      /@media \(max-width: 640px\)[\s\S]*\.dc-topbar-inner\s*\{[^}]*width:\s*calc\(100% - 28px\)/s,
    )
  })
})
