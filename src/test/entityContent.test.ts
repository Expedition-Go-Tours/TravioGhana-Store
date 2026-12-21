import { describe, expect, it } from 'vitest'
import * as content from '../lib/entityContent'
import * as schema from '../lib/entitySchema'

/**
 * Mirror of Expedition-Go-Backend-v2/__tests__/unit/entityContent.test.js.
 * Keep both fixture sets identical so prerender HTML and the hydrated SPA emit
 * the same FAQ copy and structured data.
 */

const restaurant = {
  slug: 'bush-lounge',
  name: 'Bush Lounge',
  description: 'A riverside grill serving Ghanaian and continental dishes in Cape Coast.',
  city: 'Cape Coast',
  region: 'Central',
  addressLine: '12 River Street',
  country: 'Ghana',
  cuisines: ['grill', 'african'],
  dietary: ['vegetarian', 'vegan'],
  priceBand: 2,
  hours: {
    mon: [['07:00', '22:00']],
    tue: [['07:00', '22:00']],
    sat: [['09:00', '23:00']],
  },
  amenities: ['reservations', 'wheelchair-accessible', 'free-wifi'],
  phone: '+233 20 000 0000',
  website: 'https://example.com',
  menuUrl: 'https://example.com/menu',
  latitude: 5.105,
  longitude: -1.247,
  coverPhoto: 'https://cdn.example/cover.jpg',
  photos: ['https://cdn.example/p1.jpg'],
  rating: 4.5,
  reviewCount: 12,
}

const place = {
  slug: 'kakum-national-park',
  name: 'Kakum National Park',
  about: 'Kakum National Park protects a large tract of Ghanaian rainforest and is famous for its canopy walkway above the forest floor.',
  town: 'Cape Coast',
  region: 'Central',
  category: 'Nature & Wildlife',
  placeType: 'National Park',
  latitude: 5.35,
  longitude: -1.38,
  heroImage: 'https://cdn.example/kakum.jpg',
  gallery: [{ url: 'https://cdn.example/g1.jpg', credit: null, license: null }],
  tourCount: 4,
  reviewCount: 2,
  reviewAvgRating: 4.5,
  visit: {
    hours: 'Daily 07:00–17:00',
    address: 'Cape Coast, Ghana',
    visitorNotes: 'Wear comfortable shoes for the canopy walk.',
    accessNote: 'About 30 minutes by road from Cape Coast.',
    bookingNotes: 'Entry tickets are available at the gate.',
    hoursAdvisory: 'Hours basis: Venue or authority.',
  },
}

const restaurantFaqs = [
  {
    question: 'What kind of food does Bush Lounge serve?',
    answer: 'Bush Lounge serves grill and african cuisine. Listed dietary options include vegetarian and vegan.',
  },
  {
    question: "What are Bush Lounge's opening hours?",
    answer: 'Opening hours: Monday 07:00–22:00; Tuesday 07:00–22:00; Saturday 09:00–23:00.',
  },
  {
    question: 'Where is Bush Lounge located?',
    answer: 'Bush Lounge is located at 12 River Street, Cape Coast, Central, Ghana.',
  },
  {
    question: 'What is the price range at Bush Lounge?',
    answer: 'Prices at Bush Lounge are in the $$ (mid-range) range.',
  },
  {
    question: 'Does Bush Lounge accept reservations?',
    answer: "Yes — reservations are listed among Bush Lounge's amenities.",
  },
  {
    question: 'Is Bush Lounge wheelchair accessible?',
    answer: 'Yes — Bush Lounge lists wheelchair access among its amenities.',
  },
]

const placeFaqs = [
  {
    question: 'Where is Kakum National Park located?',
    answer: 'Kakum National Park is in Cape Coast, Central Region, Ghana. Address: Cape Coast, Ghana.',
  },
  {
    question: 'What are the opening hours of Kakum National Park?',
    answer: 'Daily 07:00–17:00 (Hours basis: Venue or authority.)',
  },
  {
    question: 'What should I know before visiting Kakum National Park?',
    answer:
      'Wear comfortable shoes for the canopy walk. About 30 minutes by road from Cape Coast. Entry tickets are available at the gate.',
  },
  {
    question: 'Are there tours that include Kakum National Park?',
    answer:
      'Yes — 4 bookable tours are listed on Travio Ghana with Kakum National Park as part of the itinerary.',
  },
]

const reviewsPayload = {
  reviews: [
    {
      id: 'r1',
      rating: 5,
      title: 'Great views',
      body: '  The canopy walk was unforgettable.  ',
      author: { name: 'Ama' },
      createdAt: '2026-12-01T10:00:00.000Z',
      isSample: false,
      externalSource: null,
    },
    {
      id: 'r2',
      rating: 4,
      title: null,
      body: 'Sample text should never be used.',
      author: { name: 'Sample' },
      isSample: true,
    },
    {
      id: 'r3',
      rating: 5,
      title: null,
      body: '',
      author: { name: 'Empty' },
      isSample: false,
    },
  ],
}

describe('entityContent (storefront mirror)', () => {
  it('formats hours and groups opening-hours specifications', () => {
    expect(content.formatHoursText(restaurant.hours)).toBe(
      'Monday 07:00–22:00; Tuesday 07:00–22:00; Saturday 09:00–23:00',
    )
    expect(content.openingHoursSpecification(restaurant.hours)).toEqual([
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['https://schema.org/Monday', 'https://schema.org/Tuesday'],
        opens: '07:00',
        closes: '22:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['https://schema.org/Saturday'],
        opens: '09:00',
        closes: '23:00',
      },
    ])
    expect(content.priceRangeLabel(2)).toBe('$$')
    expect(content.priceRangeLabel(9)).toBeNull()
  })

  it('builds restaurant FAQs from known facts only', () => {
    expect(content.buildRestaurantFaqs(restaurant)).toEqual(restaurantFaqs)
    expect(content.buildRestaurantFaqs({ name: 'Bare' })).toEqual([])
  })

  it('builds place FAQs from VisitInfo and tour links', () => {
    expect(content.buildPlaceFaqs(place, { toursCount: 4 })).toEqual(placeFaqs)
    expect(content.buildPlaceFaqs({ name: 'Bare' })).toEqual([])
  })

  it('picks only approved, non-sample reviews with body text', () => {
    expect(content.pickCrawlerReviews(reviewsPayload, 3)).toEqual([
      {
        author: 'Ama',
        rating: 5,
        title: 'Great views',
        body: 'The canopy walk was unforgettable.',
        date: '2026-12-01T10:00:00.000Z',
      },
    ])
  })

  it('builds city hub FAQs from hub facts', () => {
    const hub = {
      city: 'Cape Coast',
      region: 'Central',
      blurb: 'Cape Coast is a historic coastal city in the Central Region.',
      travelTip: 'The old town is walkable.',
      counts: { restaurants: 5, places: 3, tours: 2 },
      restaurants: [{ name: 'Bush Lounge' }],
      places: [{ name: 'Cape Coast Castle' }, { name: 'Kakum National Park' }],
      tours: [{ name: 'Cape Coast Heritage Walk' }],
    }
    expect(content.buildCityHubFaqs(hub)).toEqual([
      {
        question: 'What is Cape Coast known for?',
        answer: 'Cape Coast is a historic coastal city in the Central Region.',
      },
      {
        question: 'What restaurants are listed in Cape Coast?',
        answer: 'Travio Ghana lists 5 restaurants in Cape Coast, including Bush Lounge.',
      },
      {
        question: 'What places can I visit in Cape Coast?',
        answer: 'Places to visit in Cape Coast include Cape Coast Castle and Kakum National Park.',
      },
      {
        question: 'Are there tours in Cape Coast?',
        answer: 'Yes — 2 bookable tours are listed in Cape Coast, including Cape Coast Heritage Walk.',
      },
      {
        question: 'How do I get around Cape Coast?',
        answer: 'The old town is walkable.',
      },
    ])
  })
})

describe('entitySchema (storefront mirror)', () => {
  it('builds the restaurant schema with local attributes, FAQs and reviews', () => {
    const node = schema.buildRestaurantSchema({
      siteUrl: 'https://www.travioghana.com',
      venue: restaurant,
      reviews: content.pickCrawlerReviews(reviewsPayload, 3),
    })
    expect(node).toMatchObject({
      '@type': 'Restaurant',
      name: 'Bush Lounge',
      url: 'https://www.travioghana.com/restaurants/bush-lounge',
      servesCuisine: ['grill', 'african'],
      priceRange: '$$',
      telephone: '+233 20 000 0000',
      hasMenu: 'https://example.com/menu',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '12 River Street',
        addressLocality: 'Cape Coast',
        addressRegion: 'Central',
        addressCountry: 'Ghana',
      },
      geo: { '@type': 'GeoCoordinates', latitude: 5.105, longitude: -1.247 },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: 4.5,
        reviewCount: 12,
        bestRating: 5,
        worstRating: 1,
      },
      review: [
        {
          '@type': 'Review',
          author: { '@type': 'Person', name: 'Ama' },
          reviewBody: 'The canopy walk was unforgettable.',
          reviewRating: { '@type': 'Rating', ratingValue: 5, bestRating: 5, worstRating: 1 },
        },
      ],
    })
    expect(node.openingHoursSpecification).toHaveLength(2)
    expect((node.amenityFeature as Array<{ name: string }>).map((a) => a.name)).toEqual([
      'Reservations',
      'Wheelchair Accessible',
      'Free Wifi',
    ])
    expect(node).not.toHaveProperty('subjectOf')
  })

  it('builds the place schema as TouristAttraction with FAQPage parity', () => {
    const node = schema.buildPlaceSchema({
      siteUrl: 'https://www.travioghana.com',
      place,
      nearbyPlaces: [{ name: 'Cape Coast Castle', slug: 'cape-coast-castle' }],
    })
    expect(node).toMatchObject({
      '@type': 'TouristAttraction',
      name: 'Kakum National Park',
      url: 'https://www.travioghana.com/places/kakum-national-park',
      image: ['https://cdn.example/kakum.jpg', 'https://cdn.example/g1.jpg'],
      geo: { '@type': 'GeoCoordinates', latitude: 5.35, longitude: -1.38 },
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Cape Coast',
        addressRegion: 'Central Region',
        addressCountry: 'GH',
      },
    })
    expect(schema.buildFaqSchema(placeFaqs)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: placeFaqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    })
  })

  it('builds city hub CollectionPage, BreadcrumbList and FAQPage schema', () => {
    const nodes = schema.buildCityHubSchema({
      siteUrl: 'https://www.travioghana.com',
      hub: { slug: 'cape-coast', city: 'Cape Coast', region: 'Central', description: 'Historic coastal city.' },
      vertical: 'restaurants',
      items: [{ name: 'Bush Lounge', url: 'https://www.travioghana.com/restaurants/bush-lounge' }],
      faqs: [restaurantFaqs[0]],
    })
    expect(nodes.map((node) => node['@type'])).toEqual(['CollectionPage', 'BreadcrumbList', 'FAQPage'])
    expect(nodes[0].url).toBe('https://www.travioghana.com/ghana/cape-coast/restaurants')
    expect(
      (nodes[0].mainEntity as { itemListElement: Array<Record<string, unknown>> }).itemListElement[0],
    ).toMatchObject({ name: 'Bush Lounge', position: 1 })
    expect(
      (nodes[1].itemListElement as Array<{ name: string }>).map((item) => item.name),
    ).toEqual(['Home', 'Ghana', 'Restaurants'])
  })
})
