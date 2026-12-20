import { describe, expect, it } from 'vitest'
import {
  CAMPAIGN_END,
  COMBO_DUPLICATE_DATE_ERROR,
  HERO_TOUR_IDS,
  buildComboShareUrl,
  canonicalComboTourIds,
  classifyComboSelection,
  computeComboDiscountPreview,
  dealPriceSummary,
  dealRewardPriceSummary,
  encodeComboSelection,
  findDuplicateComboDate,
  formatUsd,
  heroTourPulseDelay,
  isCampaignLive,
  isHeroTourId,
  isHolidayDecorLive,
  normalizeDecemberConfig,
  parseComboSelection,
  FALLBACK_DECEMBER_CONFIG,
  HERO_STANDARD_ADULT_PRICES,
  HERO_COMBO_PRICING,
  getHeroStandardAdultPrice,
  getHeroComboPricing,
} from './decemberDeals'
import type { SpecialOfferData } from '../hooks/useExpeditionTours'

const [capeCoast, accraCity, shaiHills, botiFalls] = HERO_TOUR_IDS
const OTHER = 'other-tour-id'

const offer = (overrides: Partial<SpecialOfferData> = {}): SpecialOfferData => ({
  id: 'offer-1',
  name: 'December Sale',
  offerType: 'LIMITED_TIME',
  discountType: 'PERCENTAGE',
  discountPercentage: 20,
  fixedDiscountValue: null,
  startDate: '2026-12-01T00:00:00.000Z',
  endDate: '2027-02-01T00:00:00.000Z',
  promoCode: null,
  timeSlotMode: 'ALL_DAYS',
  specificWeekdays: [],
  capacityType: 'UNLIMITED',
  maxSpots: null,
  spotsSold: 0,
  minQuantity: null,
  minSpendAmount: null,
  maxRedemptionsPerCustomer: null,
  stackable: false,
  earlyBirdAdvanceDays: null,
  lastMinuteWindowHours: null,
  targets: [],
  ...overrides,
})

describe('December Deals combo rules', () => {
  it('classifies two heroes as Combo Deal', () => {
    const result = classifyComboSelection([capeCoast, accraCity])
    expect(result.ok).toBe(true)
    expect(result.tier?.key).toBe('COMBO')
    expect(result.tier?.name).toBe('Combo Deal')
    const discount = computeComboDiscountPreview(result, [
      { tourId: capeCoast, afterOfferTotal: 74.7 },
      { tourId: accraCity, afterOfferTotal: 25.2 },
    ])
    expect(discount.discount).toBe(0)
  })

  it('classifies 3 heroes + a fourth chosen tour as TravioGhana Special and discounts only that tour', () => {
    const result = classifyComboSelection([capeCoast, accraCity, shaiHills, OTHER])
    expect(result.ok).toBe(true)
    expect(result.tier?.name).toBe('TravioGhana Special')
    expect(result.extraTourId).toBe(OTHER)
    const discount = computeComboDiscountPreview(result, [
      { tourId: capeCoast, afterOfferTotal: 74.7 },
      { tourId: accraCity, afterOfferTotal: 25.2 },
      { tourId: shaiHills, afterOfferTotal: 64.8 },
      { tourId: OTHER, afterOfferTotal: 100 },
    ])
    expect(discount.discount).toBe(1.5)
    expect(discount.shares[OTHER]).toBe(1.5)
    expect(discount.shares[capeCoast]).toBe(0)
  })

  it('classifies all 4 heroes as TravioGhana Super Sale with no discount on the four — it unlocks a 3% next-tour reward', () => {
    const result = classifyComboSelection([capeCoast, accraCity, shaiHills, botiFalls])
    expect(result.ok).toBe(true)
    expect(result.tier?.name).toBe('TravioGhana Super Sale')
    expect(result.tier?.discountPct).toBe(0)
    expect(result.tier?.nextTourDiscountPct).toBe(3)
    const discount = computeComboDiscountPreview(result, [
      { tourId: capeCoast, afterOfferTotal: 74.7 },
      { tourId: accraCity, afterOfferTotal: 25.2 },
      { tourId: shaiHills, afterOfferTotal: 64.8 },
      { tourId: botiFalls, afterOfferTotal: 64.8 },
    ])
    expect(discount.discount).toBe(0)
    expect(Object.values(discount.shares).every((value) => value === 0)).toBe(true)
  })

  it('classifies three heroes alone as TravioGhana Special with no extra discount', () => {
    const result = classifyComboSelection([capeCoast, accraCity, shaiHills])
    expect(result.ok).toBe(true)
    expect(result.tier?.key).toBe('SPECIAL')
    expect(result.tier?.name).toBe('TravioGhana Special')
    expect(result.extraTourId).toBeUndefined()

    const discount = computeComboDiscountPreview(result, [
      { tourId: capeCoast, afterOfferTotal: 74.7 },
      { tourId: accraCity, afterOfferTotal: 25.2 },
      { tourId: shaiHills, afterOfferTotal: 64.8 },
    ])
    expect(discount.discount).toBe(0)
    expect(Object.values(discount.shares).every((value) => value === 0)).toBe(true)
  })

  it('rejects duplicates and unknown mixes', () => {
    expect(classifyComboSelection([capeCoast, capeCoast]).ok).toBe(false)
    expect(classifyComboSelection([capeCoast, accraCity, OTHER]).ok).toBe(false)
  })

  it('flags duplicate dates across selected combo tours', () => {
    const ids = [capeCoast, accraCity, shaiHills]
    expect(COMBO_DUPLICATE_DATE_ERROR).toMatch(/different date/i)
    expect(
      findDuplicateComboDate(ids, {
        [capeCoast]: '2026-12-20',
        [accraCity]: '2026-12-21',
        [shaiHills]: '2026-12-22',
      }),
    ).toBeNull()
    expect(
      findDuplicateComboDate(ids, {
        [capeCoast]: '2026-12-20',
        [accraCity]: '2026-12-20',
        [shaiHills]: '2026-12-20',
      }),
    ).toBe('2026-12-20')
    expect(
      findDuplicateComboDate(ids, {
        [capeCoast]: '2026-12-20',
        [accraCity]: '2026-12-21',
        [shaiHills]: '2026-12-20',
      }),
    ).toBe('2026-12-20')
    expect(
      findDuplicateComboDate(ids, {
        [capeCoast]: '2026-12-20',
      }),
    ).toBeNull()
  })

  it('uses the 10 January 2027 campaign window', () => {
    expect(isCampaignLive(FALLBACK_DECEMBER_CONFIG, new Date('2026-12-16T12:00:00Z').getTime())).toBe(true)
    expect(isCampaignLive(FALLBACK_DECEMBER_CONFIG, new Date('2027-01-10T23:59:00Z').getTime())).toBe(true)
    expect(isCampaignLive(FALLBACK_DECEMBER_CONFIG, new Date('2027-01-11T00:00:01Z').getTime())).toBe(false)
    expect(CAMPAIGN_END).toBe('2027-01-10T23:59:59.999Z')
  })

  it('gates seasonal decorations to the campaign window', () => {
    expect(isHolidayDecorLive(new Date('2026-11-30T23:59:59Z').getTime())).toBe(false)
    expect(isHolidayDecorLive(new Date('2026-12-16T12:00:00Z').getTime())).toBe(true)
    expect(isHolidayDecorLive(new Date('2027-01-10T23:59:00Z').getTime())).toBe(true)
    expect(isHolidayDecorLive(new Date('2027-01-11T00:00:01Z').getTime())).toBe(false)
  })

  it('recognises exactly the four hero tour IDs', () => {
    for (const id of HERO_TOUR_IDS) expect(isHeroTourId(id)).toBe(true)
    expect(isHeroTourId(OTHER)).toBe(false)
    expect(isHeroTourId('')).toBe(false)
    expect(isHeroTourId(null)).toBe(false)
    expect(isHeroTourId(undefined)).toBe(false)
    expect(heroTourPulseDelay(capeCoast)).toBe('0s')
    expect(heroTourPulseDelay(accraCity)).toBe('0.45s')
    expect(heroTourPulseDelay(shaiHills)).toBe('0.9s')
    expect(heroTourPulseDelay(botiFalls)).toBe('1.35s')
    expect(heroTourPulseDelay(OTHER)).toBeNull()
  })

  it('applies active offers but ignores expired ones for card previews', () => {
    expect(dealPriceSummary({
      priceValue: 90,
      price: '$90',
      specialOffers: [offer({ discountPercentage: 20 })],
    })).toEqual({ original: 90, saleDiscount: 18, afterOffer: 72, hasOffer: true })

    expect(dealPriceSummary({
      priceValue: 90,
      price: '$90',
      specialOffers: [offer({ endDate: '2020-01-01T00:00:00.000Z' })],
    })).toEqual({ original: 90, saleDiscount: 0, afterOffer: 90, hasOffer: false })
  })

  it('calculates the Super Sale 3% reward on the after-offer price in integer cents', () => {
    expect(dealRewardPriceSummary({
      priceValue: 90,
      price: '$90',
      specialOffers: [offer({ discountPercentage: 20 })],
    })).toEqual({
      original: 90,
      saleDiscount: 18,
      afterOffer: 72,
      hasOffer: true,
      rewardPercent: 3,
      rewardDiscount: 2.16,
      afterReward: 69.84,
    })

    expect(dealRewardPriceSummary({
      priceValue: 74.7,
      price: '$74.70',
      specialOffers: [],
    })).toMatchObject({
      afterOffer: 74.7,
      rewardDiscount: 2.24,
      afterReward: 72.46,
    })

    expect(dealRewardPriceSummary({
      priceValue: 0,
      price: '',
      specialOffers: [],
    })).toMatchObject({
      afterOffer: 0,
      rewardDiscount: 0,
      afterReward: 0,
    })
  })

  it('canonicalizes combo tour order for links and checkout', () => {
    expect(canonicalComboTourIds([OTHER, botiFalls, capeCoast])).toEqual([capeCoast, botiFalls, OTHER])
    expect(canonicalComboTourIds([shaiHills, accraCity, capeCoast, OTHER])).toEqual([
      capeCoast,
      accraCity,
      shaiHills,
      OTHER,
    ])
    expect(canonicalComboTourIds([OTHER, capeCoast, OTHER])).toEqual([capeCoast, OTHER])
    expect(encodeComboSelection([OTHER, accraCity, shaiHills, capeCoast])).toBe(
      `${capeCoast},${accraCity},${shaiHills},${OTHER}`,
    )
  })

  it('parses shared combo links for all three tiers', () => {
    const combo = parseComboSelection(`${accraCity},${capeCoast}`)
    expect(combo?.classification.tier?.key).toBe('COMBO')
    expect(combo?.heroTourIds).toEqual([capeCoast, accraCity])
    expect(combo?.extraTourId).toBeNull()
    expect(combo?.tourIds).toEqual([capeCoast, accraCity])

    const special = parseComboSelection(`${botiFalls},${OTHER},${capeCoast},${accraCity}`)
    expect(special?.classification.tier?.key).toBe('SPECIAL')
    expect(special?.heroTourIds).toEqual([capeCoast, accraCity, botiFalls])
    expect(special?.extraTourId).toBe(OTHER)
    expect(special?.tourIds).toEqual([capeCoast, accraCity, botiFalls, OTHER])

    const threeHeroes = parseComboSelection(`${shaiHills},${capeCoast},${accraCity}`)
    expect(threeHeroes?.classification.tier?.key).toBe('SPECIAL')
    expect(threeHeroes?.heroTourIds).toEqual([capeCoast, accraCity, shaiHills])
    expect(threeHeroes?.extraTourId).toBeNull()
    expect(threeHeroes?.tourIds).toEqual([capeCoast, accraCity, shaiHills])

    const superSale = parseComboSelection(HERO_TOUR_IDS.join(','))
    expect(superSale?.classification.tier?.key).toBe('SUPER_SALE')
    expect(superSale?.heroTourIds).toEqual([...HERO_TOUR_IDS])
  })

  it('round-trips encoded combo selections and rejects malformed links', () => {
    const encoded = encodeComboSelection([OTHER, shaiHills, capeCoast, accraCity])
    expect(parseComboSelection(encoded)?.tourIds).toEqual([capeCoast, accraCity, shaiHills, OTHER])

    // Messaging apps can re-encode commas (%2C -> %252C) or add spaces.
    const plainCombo = `${capeCoast},${accraCity}`
    expect(parseComboSelection(encodeURIComponent(plainCombo))?.tourIds).toEqual([capeCoast, accraCity])
    expect(parseComboSelection(encodeURIComponent(encodeURIComponent(plainCombo)))?.tourIds).toEqual([
      capeCoast,
      accraCity,
    ])
    expect(parseComboSelection(` ${capeCoast} , ${accraCity} `)?.tourIds).toEqual([capeCoast, accraCity])

    expect(parseComboSelection(null)).toBeNull()
    expect(parseComboSelection('')).toBeNull()
    expect(parseComboSelection(`${capeCoast},${capeCoast}`)).toBeNull()
    expect(parseComboSelection(`${capeCoast},${accraCity},${shaiHills}`)?.classification.tier?.key).toBe('SPECIAL')
    expect(parseComboSelection(`${capeCoast},${accraCity},${OTHER}`)).toBeNull()
    expect(parseComboSelection(`${capeCoast},does-not-exist`)).toBeNull()
  })

  it('builds canonical public share URLs independent of the current origin', () => {
    const url = buildComboShareUrl(
      [OTHER, shaiHills, capeCoast, accraCity],
      FALLBACK_DECEMBER_CONFIG,
      'https://www.travioghana.com/',
    )
    expect(url.startsWith('https://www.travioghana.com/december-deals?combo=')).toBe(true)
    expect(new URL(url).pathname).toBe('/december-deals')
    expect(parseComboSelection(new URL(url).searchParams.get('combo'))?.tourIds).toEqual([
      capeCoast,
      accraCity,
      shaiHills,
      OTHER,
    ])
  })

  it('normalizes partial backend configs with defaults', () => {
    const config = normalizeDecemberConfig({ checkoutEnabled: false, campaign: { endDate: CAMPAIGN_END } })
    expect(config.checkoutEnabled).toBe(false)
    expect(config.heroTourIds).toEqual([...HERO_TOUR_IDS])
    expect(config.tiers.map((tier) => tier.name)).toEqual([
      'Combo Deal',
      'TravioGhana Special',
      'TravioGhana Super Sale',
    ])
    expect(formatUsd(222.61)).toBe('$222.61')
  })

  it('uses standard single-tour hero prices and explicit combo display pricing separately', () => {
    expect(HERO_STANDARD_ADULT_PRICES).toMatchObject({
      [capeCoast]: 80,
      [accraCity]: 30,
      [shaiHills]: 75,
      [botiFalls]: 70,
    })
    expect(getHeroStandardAdultPrice(capeCoast)).toBe(80)
    expect(getHeroStandardAdultPrice(OTHER)).toBeNull()
    expect(getHeroComboPricing(OTHER)).toBeNull()

    const combo = getHeroComboPricing(capeCoast)
    expect(combo).toEqual({
      standardAdultPrice: 80,
      comboAdultPrice: 70,
      originalAdultPrice: 90,
      comboDiscountPercentage: 22,
    })

    // December Deals builder/hero cards pass the explicit combo pricing.
    expect(dealPriceSummary(
      { priceValue: 80, price: '$80', specialOffers: [] },
      combo,
    )).toEqual({ original: 90, saleDiscount: 20, afterOffer: 70, hasOffer: true })

    const config = normalizeDecemberConfig({
      heroPricing: {
        [capeCoast]: {
          standardAdultPrice: 80,
          comboAdultPrice: 70,
          originalAdultPrice: 90,
          comboDiscountPercentage: 22,
        },
      },
    })
    expect(config.heroPricing[capeCoast].comboAdultPrice).toBe(70)
    expect(config.heroPricing[accraCity]).toEqual(HERO_COMBO_PRICING[accraCity])
    expect(config.heroPricing[shaiHills].standardAdultPrice).toBe(75)
  })
})
