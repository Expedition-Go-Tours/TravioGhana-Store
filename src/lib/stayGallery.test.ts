import { describe, expect, it } from 'vitest'
import galleryManifest from '../data/stayGalleryImages.json'
import { lookupStayGallery } from './stayGallery'

describe('lookupStayGallery', () => {
  it('returns the precomputed Booking.com gallery for a matched stay', () => {
    const gallery = lookupStayGallery('kempinski-accra')

    expect(gallery).not.toBeNull()
    expect(gallery!.images.length).toBeGreaterThan(0)
    expect(gallery!.images[0]).toMatch(/^https:\/\/(cf\.)?bstatic\.com\//)
    expect(gallery!.totalCount).toBe(gallery!.images.length)
    expect(gallery!.bookingUrl).toContain('booking.com/hotel/gh/')
  })

  it('keeps every generated gallery complete and on the Booking.com CDN', () => {
    const galleries = Object.values(
      (galleryManifest as { galleries: Record<string, { totalCount?: number; images: string[] }> })
        .galleries,
    )

    expect(galleries.length).toBeGreaterThan(0)
    for (const gallery of galleries) {
      expect(gallery.totalCount).toBe(gallery.images.length)
      expect(gallery.images.length).toBeGreaterThan(0)
      for (const image of gallery.images) {
        expect(image).toMatch(/^https:\/\/cf\.bstatic\.com\/xdata\/images\/hotel\//)
      }
    }
  })

  it('returns null for unknown or missing stay ids', () => {
    expect(lookupStayGallery('not-a-stay')).toBeNull()
    expect(lookupStayGallery(null)).toBeNull()
  })
})
