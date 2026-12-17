import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8')

/**
 * Pickup option radios live in flex rows. If the radio is allowed to shrink,
 * its width collapses while its height stays fixed and the circle turns into
 * an oval. Pin both the shared rule and the combo pickup options so that
 * regression cannot silently return.
 */
describe('pickup radio buttons stay circular', () => {
  const css = read('src/index.css')
  const rule = css.match(/input\[type="radio"\]\.pickup-radio\s*\{([^}]*)\}/)?.[1] ?? ''

  it('locks the shared radio to a non-shrinking square', () => {
    expect(rule).toMatch(/flex:\s*0 0 1rem/)
    expect(rule).toMatch(/min-width:\s*1rem/)
    expect(rule).toMatch(/min-height:\s*1rem/)
    expect(rule).toMatch(/aspect-ratio:\s*1\s*\/\s*1/)
    expect(rule).toMatch(/border-radius:\s*50%/)
  })

  it('passes shrink-0 to both combo pickup option radios', () => {
    const source = read('src/pages/december-deals/ComboCheckoutPage.tsx')
    const radios = source.match(/<input[\s\S]*?type="radio"[\s\S]*?\/>/g) ?? []
    const pickupRadios = radios.filter((tag) => tag.includes('name="dc-pickup-choice"'))

    expect(pickupRadios).toHaveLength(2)
    for (const tag of pickupRadios) {
      expect(tag).toMatch(/className="pickup-radio shrink-0"/)
    }
  })
})
