import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import middleware, {
  isEntityRoute,
  prerenderCacheControl,
  prerenderPublicHost,
  resetEntityStatusCacheForTests,
} from '../../middleware'

afterEach(() => {
  vi.unstubAllGlobals()
  resetEntityStatusCacheForTests()
})

/** Stubs global fetch and returns the mock so tests can inspect its calls. */
function stubFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const mock = vi.fn(async (url: string, init?: RequestInit) => handler(url, init))
  vi.stubGlobal('fetch', mock)
  return mock
}

const ROOT = resolve(__dirname, '..', '..')
const origin = 'https://www.travioghana.com'

describe('public URL normalization', () => {
  for (const agent of ['Googlebot', 'Google-InspectionTool', 'Mozilla/5.0']) {
    for (const method of ['GET', 'HEAD']) {
      it(`preserves public links for ${agent} ${method}`, async () => {
        for (const path of [
          '/about-us/', '/tours/?place=Cape%20Coast&utm_source=old-link',
          '/tour/tour-id/tour-slug/',
          '/tour/old-slug/', '/privacy-policy//',
        ]) {
          const request = new Request(`${origin}${path}`, {
            method, headers: { 'user-agent': agent },
          })
          const result = await middleware(request)
          const target = new URL(request.url)
          target.pathname = target.pathname.replace(/\/+$/, '')
          expect(result?.status).toBe(308)
          expect(result?.headers.get('Location')).toBe(target.toString())
        }
      })
    }
  }

  it('keeps canonical public paths on their existing crawler handlers', async () => {
    const response = async (path: string) => middleware(new Request(`${origin}${path}`, {
      headers: { 'user-agent': 'Google-InspectionTool' },
    }))
    expect((await response('/about-us'))?.headers.get('x-middleware-rewrite'))
      .toBe('/__seo/about-us/index.html')
    expect((await response('/'))?.headers.get('x-middleware-rewrite')).toBe('/__seo/index.html')

    // Live routes proxy the backend prerender directly so the crawler gets the
    // real status + CDN cache headers (instead of a blind rewrite).
    const upstream = stubFetch(() => new Response('<html>tours in Accra</html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    }))
    const proxied = await response('/tours?place=Accra')
    expect(proxied?.status).toBe(200)
    expect(await proxied?.text()).toBe('<html>tours in Accra</html>')
    expect(proxied?.headers.get('Cache-Control')).toContain('s-maxage=3600')
    const target = new URL(String(upstream.mock.calls[0][0]))
    expect(target.origin).toBe('https://apiv1.travioafrica.com')
    expect(target.searchParams.get('url')).toBe('/tours?place=Accra')
    expect(target.searchParams.get('host')).toBe('www.travioghana.com')
  })

  it('does not redirect private routes, assets, unknown pages or POST requests', async () => {
    for (const path of ['/dashboard/', '/booking/', '/api/', '/unknown/', '/assets/icon.svg']) {
      expect((await middleware(new Request(`${origin}${path}`)))?.status).not.toBe(308)
    }
    expect(await middleware(new Request(`${origin}/about-us/`, { method: 'POST' }))).toBeUndefined()
  })

  it('redirects the retired /stories/* URLs to the guides that replaced them', async () => {
    const response = async (path: string) => middleware(new Request(`${origin}${path}`, {
      headers: { 'user-agent': 'Googlebot' },
    }))
    const mapped = await response('/stories/exploring-the-canopy-a-guide-to-kakum-national-park')
    expect(mapped?.status).toBe(308)
    expect(mapped?.headers.get('Location'))
      .toBe(`${origin}/blog/kakum-national-park-canopy-walkway`)
    // A story with no successor still lands somewhere useful, and a legacy
    // .html suffix (the old static-file URLs) resolves like the bare slug.
    for (const path of ['/stories', '/stories/the-best-beaches-in-ghana-for-a-weekend-escape',
      '/stories/a-food-lovers-guide-to-accra.html']) {
      const res = await response(path)
      expect(res?.status).toBe(308)
      expect(res?.headers.get('Location')).toBe(`${origin}/blog`)
    }
  })
})

describe('entity routes: real 404s and edge caching', () => {
  const browser = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36'
  const googlebot = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'

  it('recognises entity routes but not hubs, dashboards or review forms', () => {
    for (const path of [
      '/places/elmina-castle',
      '/restaurants/vixie-s-delicacies-accra',
      '/tour/abc/tour-slug',
      '/tour/abc',
      '/blog/some-post',
    ]) {
      expect(isEntityRoute(path), path).toBe(true)
    }
    for (const path of [
      '/places', '/restaurants', '/restaurants/own', '/restaurants/manage',
      '/restaurants/manage/invite', '/places/elmina-castle/review',
      '/restaurants/vixie/review', '/blog', '/tours',
    ]) {
      expect(isEntityRoute(path), path).toBe(false)
    }
  })

  it('pins preview and unknown hosts to the TravioGhana brand host', () => {
    expect(prerenderPublicHost('www.travioghana.com')).toBe('www.travioghana.com')
    expect(prerenderPublicHost('travioghana.com')).toBe('travioghana.com')
    expect(prerenderPublicHost('www.expeditiongotours.com')).toBe('www.expeditiongotours.com')
    expect(prerenderPublicHost('expeditiongotours.com')).toBe('expeditiongotours.com')
    expect(prerenderPublicHost('travio-ghana-store-git-storetabs-expedition-go-tours-projects.vercel.app'))
      .toBe('www.travioghana.com')
    // Preview subdomains share the apex cookie scope but are not production
    // storefront hosts; the backend would fall back to the wrong brand.
    expect(prerenderPublicHost('storetabs.travioghana.com')).toBe('www.travioghana.com')
    expect(prerenderPublicHost('preview.travioghana.com')).toBe('www.travioghana.com')
    expect(prerenderPublicHost('localhost:3000')).toBe('www.travioghana.com')
  })

  it('keeps tours at a 1h edge TTL and places/restaurants at 6h', () => {
    expect(prerenderCacheControl('/tour/abc/slug')).toContain('s-maxage=3600')
    expect(prerenderCacheControl('/tours')).toContain('s-maxage=3600')
    expect(prerenderCacheControl('/places/elmina-castle')).toContain('s-maxage=21600')
    expect(prerenderCacheControl('/restaurants/vixie')).toContain('s-maxage=21600')
  })

  it('proxies a valid entity to Googlebot with CDN cache headers', async () => {
    const upstream = stubFetch(() => new Response('<title>Elmina Castle</title>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    }))
    const res = await middleware(new Request(`${origin}/places/elmina-castle`, {
      headers: { 'user-agent': googlebot },
    }))
    expect(res?.status).toBe(200)
    expect(res?.headers.get('Cache-Control')).toContain('s-maxage=21600')
    expect(res?.headers.get('X-Prerender-Bot')).toBe('true')
    expect(await res?.text()).toContain('Elmina Castle')
    const target = new URL(String(upstream.mock.calls[0][0]))
    expect(target.searchParams.get('url')).toBe('/places/elmina-castle')
    expect(target.searchParams.get('host')).toBe('www.travioghana.com')
  })

  it('preserves the backend 404 for Googlebot and adds noindex', async () => {
    stubFetch(() => new Response('<!DOCTYPE html><title>Page not found</title>', {
      status: 404,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    }))
    const res = await middleware(new Request(`${origin}/places/this-slug-does-not-exist`, {
      headers: { 'user-agent': googlebot },
    }))
    expect(res?.status).toBe(404)
    expect(res?.headers.get('X-Robots-Tag')).toBe('noindex')
    expect(res?.headers.get('Cache-Control')).toContain('s-maxage=60')
  })

  it('preserves backend 503 + Retry-After for crawlers', async () => {
    stubFetch(() => new Response('unavailable', {
      status: 503,
      headers: { 'retry-after': '120' },
    }))
    const res = await middleware(new Request(`${origin}/restaurants/vixie-s-delicacies-accra`, {
      headers: { 'user-agent': googlebot },
    }))
    expect(res?.status).toBe(503)
    expect(res?.headers.get('Retry-After')).toBe('120')
    expect(res?.headers.get('Cache-Control')).toBe('no-store')
  })

  it('returns a true 404 to human visitors for an unknown entity', async () => {
    const upstream = stubFetch(() => new Response(null, { status: 404 }))
    const res = await middleware(new Request(`${origin}/restaurants/this-slug-does-not-exist`, {
      headers: { 'user-agent': browser },
    }))
    expect(res?.status).toBe(404)
    expect(res?.headers.get('X-Robots-Tag')).toBe('noindex')
    expect(res?.headers.get('Content-Type')).toContain('text/html')
    expect(await res?.text()).toContain('<meta name="robots" content="noindex, follow">')
    // Existence probe is a HEAD request and carries the public host.
    const init = upstream.mock.calls[0][1]
    expect(init?.method).toBe('HEAD')
    const target = new URL(String(upstream.mock.calls[0][0]))
    expect(target.searchParams.get('url')).toBe('/restaurants/this-slug-does-not-exist')
  })

  it('still serves the SPA shell to humans for a valid entity, caching the probe', async () => {
    const upstream = stubFetch(() => new Response(null, { status: 200 }))
    for (let i = 0; i < 2; i += 1) {
      const res = await middleware(new Request(`${origin}/places/elmina-castle`, {
        headers: { 'user-agent': browser },
      }))
      expect(res?.status).toBe(200)
      expect(res?.headers.get('x-middleware-rewrite')).toBe(`${origin}/index.html`)
    }
    expect(upstream).toHaveBeenCalledTimes(1)
  })

  it('does not probe reserved /restaurants dashboard paths', async () => {
    const upstream = stubFetch(() => new Response(null, { status: 200 }))
    for (const path of ['/restaurants/own', '/restaurants/manage']) {
      const res = await middleware(new Request(`${origin}${path}`, {
        headers: { 'user-agent': browser },
      }))
      expect(res?.headers.get('x-middleware-rewrite')).toBe(`${origin}/index.html`)
    }
    expect(upstream).not.toHaveBeenCalled()
  })

  it('fails open to the SPA when the existence probe errors or returns 5xx', async () => {
    stubFetch(() => { throw new Error('network down') })
    const res = await middleware(new Request(`${origin}/places/elmina-castle`, {
      headers: { 'user-agent': browser },
    }))
    expect(res?.headers.get('x-middleware-rewrite')).toBe(`${origin}/index.html`)

    resetEntityStatusCacheForTests()
    stubFetch(() => new Response(null, { status: 503 }))
    const res2 = await middleware(new Request(`${origin}/places/elmina-castle`, {
      headers: { 'user-agent': browser },
    }))
    expect(res2?.headers.get('x-middleware-rewrite')).toBe(`${origin}/index.html`)
  })

  it('normalizes trailing slashes on entity routes', async () => {
    for (const agent of [googlebot, browser]) {
      const res = await middleware(new Request(`${origin}/places/elmina-castle/`, {
        headers: { 'user-agent': agent },
      }))
      expect(res?.status).toBe(308)
      expect(res?.headers.get('Location')).toBe(`${origin}/places/elmina-castle`)
    }
  })
})

describe('crawler exclusions apply to every user agent', () => {
  it('publishes a single wildcard group, so named crawlers cannot override exclusions', () => {
    const robots = readFileSync(resolve(ROOT, 'public/robots.txt'), 'utf8')
    expect(robots.match(/^User-agent:.*$/gm)).toEqual(['User-agent: *'])
    for (const path of ['/__seo/', '/booking/', '/dashboard/', '/search', '/api/']) {
      expect(robots).toContain(`Disallow: ${path}`)
    }
    expect(robots).toContain(`Sitemap: ${origin}/sitemap.xml`)
  })

  it('the build preserves the same robots rules', () => {
    const script = readFileSync(resolve(ROOT, 'scripts/generate-sitemap.cjs'), 'utf8')
    const template = script.match(/const robots = `([\s\S]*?)`;/)![1]
    expect(template.replace('${SITE_URL}', origin).trim())
      .toBe(readFileSync(resolve(ROOT, 'public/robots.txt'), 'utf8').trim())
  })
})
