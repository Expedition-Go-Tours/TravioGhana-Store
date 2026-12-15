import { lazyWithPreload } from './lazyWithPreload'

/**
 * Preloadable lazy storefront route components. App, vertical prefetching and
 * card hover warmups all call preload() on the same instance, so the resolved
 * component is stored synchronously and navigation past the prefetched page
 * never flashes a route fallback.
 */
export const TourDetailPage = lazyWithPreload(() => import('../pages/tour-detail/TourDetailPage'))
export const AllToursPage = lazyWithPreload(() => import('../pages/AllToursPage'))
export const RestaurantDetailPage = lazyWithPreload(
  () => import('../pages/restaurants/RestaurantDetailPage'),
)
export const StaysPage = lazyWithPreload(() => import('../pages/StaysPage'))
export const StayDetailPage = lazyWithPreload(() => import('../pages/StayDetailPage'))
export const PlacesPage = lazyWithPreload(() => import('../pages/places/PlacesPage'))
export const PlaceDetailPage = lazyWithPreload(() => import('../pages/places/PlaceDetailPage'))
export const RestaurantsPage = lazyWithPreload(() => import('../pages/RestaurantsPage'))
export const DashboardApp = lazyWithPreload(() => import('../pages/dashboard/DashboardApp'))
