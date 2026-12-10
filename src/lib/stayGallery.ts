import galleryManifest from '../data/stayGalleryImages.json'

export interface StayGalleryEntry {
  propertyName: string
  images: string[]
  /** Booking.com's reported gallery total (should equal images.length). */
  totalCount?: number
  /** Property page used for the scrape. */
  bookingUrl?: string
}

interface StayGalleryManifest {
  generatedAt: string
  source: string
  galleries: Record<string, StayGalleryEntry>
}

const manifest = galleryManifest as StayGalleryManifest

/**
 * Precomputed Booking.com gallery for a reference stay. The manifest is built
 * by `npm run stays:galleries`; keeping it synchronous removes the cold
 * SerpApi request (up to ~9s) from the property page's critical path.
 */
export function lookupStayGallery(stayId: string | null | undefined): StayGalleryEntry | null {
  if (!stayId) return null
  const entry = manifest.galleries[stayId]
  if (!entry || !Array.isArray(entry.images) || entry.images.length === 0) return null
  return entry
}
