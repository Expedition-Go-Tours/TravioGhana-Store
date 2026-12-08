import { Outlet, useLocation } from 'react-router-dom'
import Hero from './Hero'
import { heroVisibleForRoute } from '../lib/heroVertical'

/**
 * Persistent chrome for the four storefront verticals (tours, places,
 * restaurants, stays). The hero derives its copy and search behaviour from the
 * route, so keeping it here — above the routed page content — means switching
 * tabs swaps only the content below it instead of tearing the hero down and
 * rebuilding it. Result views (filtered lists) hide the hero and keep only
 * their compact search, exactly as the pages did before.
 */
export default function VerticalShell() {
  const { pathname, search } = useLocation()
  return (
    <>
      {heroVisibleForRoute(pathname, search) && <Hero />}
      <Outlet />
    </>
  )
}
