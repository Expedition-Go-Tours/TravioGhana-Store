import { lazyWithPreload } from './lazyWithPreload'

/** Preloadable dashboard pages shared by DashboardLayout and the navbar warmup. */
export const SettingsPage = lazyWithPreload(() => import('../pages/dashboard/AccountSettingsPage'))
export const BookingHistoryPage = lazyWithPreload(() => import('../pages/BookingHistory'))
export const WishlistPage = lazyWithPreload(() => import('../pages/Wishlist'))
export const ReviewsPage = lazyWithPreload(() => import('../pages/dashboard/ReviewsPage'))
export const NotificationsPage = lazyWithPreload(() => import('../pages/dashboard/NotificationsPage'))
export const ChatPage = lazyWithPreload(() => import('../pages/dashboard/ChatPage'))
export const BookingModifyPage = lazyWithPreload(() => import('../pages/BookingModifyPage'))
