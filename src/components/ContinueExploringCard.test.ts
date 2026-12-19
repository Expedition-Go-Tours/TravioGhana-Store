import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(resolve(__dirname, 'ContinueExploringCard.css'), 'utf8')

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
}

describe('Continue Exploring card dimensions', () => {
  it('pins the shared card height on desktop and mobile', () => {
    expect(ruleBody('.cp-card.xp-card')).toMatch(/(?:^|[;\s])height:\s*154px/)
    const mobile = css.slice(css.indexOf('@media (max-width: 768px)'))
    expect(mobile).toMatch(/\.cp-card\.xp-card\s*\{[^}]*height:\s*134px/s)
  })

  it('keeps support badges on one row so wrapped content cannot grow the card', () => {
    const badges = ruleBody('.xp-card__badges')
    expect(badges).toMatch(/flex-wrap:\s*nowrap/)
    expect(badges).toMatch(/overflow:\s*hidden/)
  })

  it('lets the content column clip instead of pushing the footer outside', () => {
    const content = ruleBody('.xp-card__content')
    expect(content).toMatch(/min-height:\s*0/)
    expect(content).toMatch(/overflow:\s*hidden/)
  })
})
