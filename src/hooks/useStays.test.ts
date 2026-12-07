import { describe, expect, it } from 'vitest'
import { STAYS } from '../data/stays'
import { mapApiStay } from './useStays'

describe('mapApiStay', () => {
  it('never attaches Booking.com data to live TravioGhana inventory', () => {
    const reference = STAYS[0]

    const stay = mapApiStay({
      id: reference.id,
      slug: reference.slug,
      name: reference.name,
      city: reference.city,
      type: reference.type,
      categories: reference.categories,
      features: reference.features,
      priceGhs: reference.priceGhs,
      photos: reference.photos,
    })

    expect(stay.source).toBe('live-api')
    expect(stay.booking).toBeUndefined()
  })
})
