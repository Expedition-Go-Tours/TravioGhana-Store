import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter } from 'react-router-dom'
import SEO, { SITE_URL } from '../components/SEO'

function canonicalForUrl(url: string) {
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[url]}>
        <SEO title="Test page" description="Test description." />
      </MemoryRouter>
    </HelmetProvider>,
  )
  const link = document.head.querySelector('link[rel="canonical"]')
  return link?.getAttribute('href') || ''
}

describe('SEO canonical computation', () => {
  it('keeps indexable destination parameters and strips view params', () => {
    expect(canonicalForUrl('/tours?place=Accra&sort=rating')).toBe(`${SITE_URL}/tours?place=Accra`)
  })

  it('keeps places region but strips filters', () => {
    expect(canonicalForUrl('/places?region=Ashanti&view=all')).toBe(
      `${SITE_URL}/places?region=Ashanti`,
    )
  })

  it('keeps restaurants city but strips other filters', () => {
    expect(canonicalForUrl('/restaurants?city=Accra&cuisine=Ghanaian&view=all')).toBe(
      `${SITE_URL}/restaurants?city=Accra`,
    )
  })

  it('collapses non-indexable restaurant parameters to the hub', () => {
    expect(canonicalForUrl('/restaurants?region=Greater%20Accra')).toBe(`${SITE_URL}/restaurants`)
  })
})
