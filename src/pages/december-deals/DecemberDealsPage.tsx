import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  ArrowRight,
  BadgePercent,
  CalendarDays,
  Check,
  CircleHelp,
  Compass,
  Flag,
  Gift,
  ListChecks,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Users,
  X,
} from 'lucide-react'
import SEO, {
  SITE_URL,
  buildBreadcrumbSchema,
  buildFAQSchema,
  buildItemListSchema,
} from '../../components/SEO'
import Footer from '../../components/Footer'
import BookingTransition, { warmBookingTransition } from '../../components/BookingTransition'
import OptimizedImage from '../../components/shared/OptimizedImage'
import DecemberHeroCard from './DecemberHeroCard'
import { useCountdown } from '../../hooks/useCountdown'
import {
  HERO_TOUR_LABELS,
  classifyComboSelection,
  computeComboDiscountPreview,
  dealPriceSummary,
  dealRewardPriceSummary,
  getHeroComboPricing,
  buildComboShareUrl,
  encodeComboSelection,
  formatUsd,
  isCampaignLive,
  parseComboSelection,
  type ComboClassification,
} from '../../lib/decemberDeals'
import {
  useDecemberCatalogue,
  useDecemberDealsConfig,
  useDecemberHeroTours,
  useDecemberTourSummary,
} from '../../hooks/useDecemberDeals'
import type { TourCardData } from '../../hooks/useExpeditionTours'
import { isExpeditionGoSupplier } from '../../lib/supplierIdentity'
import { prefetchComboCheckout } from '../../lib/prefetchComboCheckout'
import { shouldIdlePrefetch } from '../../lib/perfProfile'
import { getNavbarHeight, scrollToSection, SECTION_SCROLL_GAP } from '../../lib/scrollToSection'
import './DecemberDealsPage.css'

const SANTA_BELL_ANIMATION = '/animations/santaringsthebell.lottie'

function warmComboCheckoutTransition(): void {
  warmBookingTransition(SANTA_BELL_ANIMATION)
}

const FAQ_ITEMS = [
  {
    question: 'What are the hero tours in the Massive December Deals?',
    answer:
      'The four hero tours are Cape Coast Castle, Elmina Castle & Kakum National Park Tour; Accra Guided City Tour; Accra: Shai Hills Safari & Akosombo Boat Cruise Day Tour; and From Accra: Waterfalls, Aburi Gardens & Cocoa Farm Tour (Boti Falls). Their December Sale prices apply when you book two or more hero tours together as a combo; a single hero tour booked on its own is at its standard price.',
  },
  {
    question: 'How do the combo deals work?',
    answer:
      'Combo Deal: pick any 2 hero tours and book them together at their December Sale prices. TravioGhana Special: pick any 3 hero tours and book them at their December Sale prices. Optionally add any other tour operated by Expedition-Go Tours to get 1.5% off that fourth tour. TravioGhana Super Sale: book all 4 hero tours at December Sale prices and unlock a one-time 3% reward on your next other tour operated by Expedition-Go Tours, booked while signed in with the same email, valid until 10 January 2027.',
  },
  {
    question: 'Can I book a single hero tour on its own?',
    answer:
      'Yes. Single hero tours are booked at their standard adult price with no December Sale or combo discount. The December Sale and combo prices apply only when you book at least two hero tours together as a combo.',
  },
  {
    question: 'Can I pick different dates for each tour in a combo?',
    answer:
      'Yes. Each tour in your combo has its own date selector, so you can spread the experiences across December and January. All four hero tours run on different days, so you can plan them at your own pace.',
  },
  {
    question: 'How does pickup work for a combo?',
    answer:
      'You confirm one shared pickup location for the whole combo before paying. We check that address against the pickup zone of every pickup-enabled tour in your combo. Tours that use a meeting point instead show their meeting point in the tour details.',
  },
  {
    question: 'When does the sale end?',
    answer:
      'The Massive December Deals combo offers are available until 10 January 2027 at 23:59 GMT. Each tour’s own December Sale offer may have its own end date.',
  },
  {
    question: 'How do I pay for a combo?',
    answer:
      'You pay once in a single secure Stripe checkout on this website. Every tour in your combo receives its own booking reference and confirmation email, and each booking follows that tour’s own cancellation policy.',
  },
]

function DecemberFaqAccordion() {
  const [openItems, setOpenItems] = useState<Set<number>>(() => new Set())
  const toggleItem = useCallback((index: number) => {
    setOpenItems((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }, [])

  return (
    <div className="dd-faq-list">
      {FAQ_ITEMS.map((item, index) => {
        const isOpen = openItems.has(index)
        const triggerId = `dd-faq-trigger-${index}`
        const panelId = `dd-faq-panel-${index}`
        return (
          <div
            className={`dd-faq-item${isOpen ? ' dd-faq-item-open' : ''}`}
            key={item.question}
          >
            <h3 className="dd-faq-heading">
              <button
                type="button"
                id={triggerId}
                className="dd-faq-trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleItem(index)}
              >
                <span>{item.question}</span>
                <span className="dd-faq-icon" aria-hidden="true" />
              </button>
            </h3>
            <div
              id={panelId}
              className="dd-faq-panel"
              role="region"
              aria-labelledby={triggerId}
              aria-hidden={!isOpen}
            >
              <div className="dd-faq-panel-inner">
                <p>{item.answer}</p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Countdown({ endDate }: { endDate: string }) {
  const { days, hours, minutes, seconds, ended } = useCountdown(endDate)
  if (ended) {
    return <p className="dd-countdown-ended">This December deal has ended. Explore all our tours year-round.</p>
  }
  const tiles = [
    { value: days, label: 'Days' },
    { value: hours, label: 'Hours' },
    { value: minutes, label: 'Mins' },
    { value: seconds, label: 'Secs' },
  ]
  return (
    <div className="dd-countdown" role="timer" aria-label="Time left in the December Deals sale">
      {tiles.map((tile) => (
        <div className="dd-countdown-tile" key={tile.label}>
          <span className="dd-countdown-value">{String(tile.value).padStart(2, '0')}</span>
          <span className="dd-countdown-label">{tile.label}</span>
        </div>
      ))}
    </div>
  )
}

function HeroMosaic({ tours }: { tours: TourCardData[] }) {
  const tiles = [0, 1, 2, 3].map((index) => tours[index] || null)
  return (
    <div className="dd-mosaic" aria-hidden="true">
      {tiles.map((tour, index) => (
        <div className={`dd-mosaic-tile dd-mosaic-tile-${index + 1}`} key={tour?.id || index}>
          {tour?.image ? (
            <OptimizedImage
              src={tour.image}
              alt=""
              width={320}
              height={250}
              widths={[160, 240, 320, 480, 640]}
              fit="crop"
              gravity="auto"
              sizes="(max-width: 760px) 45vw, (max-width: 1080px) 300px, 260px"
              loading={index === 0 ? 'eager' : 'lazy'}
              priority={index === 0}
            />
          ) : (
            <span className="dd-mosaic-placeholder" />
          )}
          <span className="dd-mosaic-caption">
            {tour ? (HERO_TOUR_LABELS[tour.id] || tour.title) : ''}
          </span>
        </div>
      ))}
      <div className="dd-mosaic-stripe" />
    </div>
  )
}

interface SelectedEntry {
  tourId: string
  title: string
  card: TourCardData
  original: number
  saleDiscount: number
  afterOffer: number
  hasOffer: boolean
  isExtra?: boolean
}

function tierBadgeLabel(classification: ComboClassification): string {
  if (!classification.ok || !classification.tier) return ''
  if (classification.tier.key === 'COMBO') return 'No extra discount: December Sale prices'
  if (classification.tier.key === 'SPECIAL') {
    return classification.extraTourId
      ? '1.5% off your chosen fourth tour'
      : 'December Sale prices: add an optional fourth tour for 1.5% off it'
  }
  return 'Unlocks 3% off your next other tour operated by Expedition-Go Tours with the same email'
}

function readComboParamFromLocation(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return new URLSearchParams(window.location.search).get('combo')
  } catch {
    return null
  }
}

export default function DecemberDealsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { config, isFallback } = useDecemberDealsConfig()
  const { tours: heroTours, isLoading: heroLoading } = useDecemberHeroTours(config.heroTourIds)
  const { data: catalogue = [] } = useDecemberCatalogue()

  // A shared builder link restores its selection on the very first render so
  // the builder never flashes an empty summary before hydrating.
  const [initialLink] = useState(() => {
    const raw = readComboParamFromLocation()
    if (!raw) return { state: 'none' as const }
    const parsed = parseComboSelection(raw, config)
    return parsed
      ? { state: 'valid' as const, combo: parsed }
      : { state: 'invalid' as const }
  })
  const [selectedHeroIds, setSelectedHeroIds] = useState<string[]>(
    () => (initialLink.state === 'valid' ? initialLink.combo.heroTourIds : []),
  )
  const [extraTourId, setExtraTourId] = useState<string | null>(
    () => (initialLink.state === 'valid' ? initialLink.combo.extraTourId : null),
  )
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [shareState, setShareState] = useState<'idle' | 'copied'>('idle')
  const [showCheckoutTransition, setShowCheckoutTransition] = useState(false)
  const invalidToastShownRef = useRef(false)
  const invalidExtraToastRef = useRef<string | null>(null)
  const shareResetTimer = useRef<number | null>(null)
  const pendingCheckoutUrl = useRef<string | null>(null)
  const checkoutTransitionCommittedRef = useRef(false)
  const extraSummary = useDecemberTourSummary(extraTourId)

  // Arrival target: shared combo links open the builder, and explicit #hash
  // deep links open their section. These are arrivals, so we land directly on
  // the section (no smooth glide from the top of the page).
  const [initialSection] = useState<string | null>(() => {
    if (initialLink.state === 'valid') return 'combo-builder'
    if (typeof window === 'undefined') return null
    const id = window.location.hash.replace(/^#/, '')
    return ['hero-products', 'combo-builder', 'december-deals-faq'].includes(id) ? id : null
  })
  const heroLoadingRef = useRef(heroLoading)
  useEffect(() => {
    heroLoadingRef.current = heroLoading
  }, [heroLoading])

  // Jump before the first paint so the visitor never sees the hero flash or a
  // visible glide when opening a shared combo / deep link.
  useLayoutEffect(() => {
    if (!initialSection) return
    scrollToSection(initialSection, { updateHash: false, immediate: true })
  }, [initialSection])

  // Hero cards/fonts/images can still nudge the layout above the target after
  // mount. Silently pin the target with instant corrections while the page
  // settles; stop as soon as the visitor scrolls/touches/types/clicks, or once
  // layout is stable, so this can never fight real input.
  useEffect(() => {
    if (!initialSection) return
    let cancelled = false
    let frame = 0
    let stableFrames = 0
    const startedAt = performance.now()
    const MAX_SETTLE_MS = 2500
    const stop = () => {
      cancelled = true
    }
    const events: [string, EventTarget][] = [
      ['wheel', window],
      ['touchstart', window],
      ['keydown', window],
      ['pointerdown', window],
    ]
    for (const [name, target] of events) {
      target.addEventListener(name, stop, { passive: true })
    }
    const cleanup = () => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = 0
      for (const [name, target] of events) {
        target.removeEventListener(name, stop)
      }
    }
    const tick = () => {
      if (cancelled) return
      const el = document.getElementById(initialSection)
      if (el) {
        const offset = getNavbarHeight() + SECTION_SCROLL_GAP
        const desired = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset)
        if (Math.abs(window.scrollY - desired) > 1) {
          scrollToSection(initialSection, { updateHash: false, immediate: true })
          stableFrames = 0
        } else {
          stableFrames += 1
        }
      }
      const settled = !heroLoadingRef.current && stableFrames >= 12
      if (settled || performance.now() - startedAt >= MAX_SETTLE_MS) {
        cleanup()
        return
      }
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => {
      cancelled = true
      cleanup()
    }
  }, [initialSection])

  useEffect(() => {
    if (initialLink.state !== 'invalid' || invalidToastShownRef.current) return
    invalidToastShownRef.current = true
    toast.error('That combo link is invalid or no longer available. Build a new combo below.')
  }, [initialLink.state])

  useEffect(() => () => {
    if (shareResetTimer.current != null) window.clearTimeout(shareResetTimer.current)
  }, [])

  const handleAnchorClick = (id: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    scrollToSection(id)
  }

  const heroById = useMemo(() => new Map(heroTours.map((tour) => [tour.id, tour])), [heroTours])
  const heroIdSet = useMemo(() => new Set(config.heroTourIds), [config.heroTourIds])

  const extraCard = useMemo(() => {
    if (!extraTourId) return null
    if (extraSummary.card) return extraSummary.card
    return catalogue.find((tour) => tour.id === extraTourId) || null
  }, [extraTourId, extraSummary.card, catalogue])
  const extraCardEligible = Boolean(extraCard && isExpeditionGoSupplier(extraCard.supplierName))
  const invalidExtraTour = Boolean(extraTourId && extraCard && !extraCardEligible)
  const usableExtraTourId = invalidExtraTour ? null : extraTourId

  const selectionIds = useMemo(
    () => (selectedHeroIds.length === 3 && usableExtraTourId ? [...selectedHeroIds, usableExtraTourId] : selectedHeroIds),
    [selectedHeroIds, usableExtraTourId],
  )
  const classification = useMemo(
    () => classifyComboSelection(selectionIds, config),
    [selectionIds, config],
  )

  const selectedEntries = useMemo<SelectedEntry[]>(() => {
    const entries: SelectedEntry[] = []
    for (const id of selectedHeroIds) {
      const card = heroById.get(id)
      if (!card) continue
      const price = dealPriceSummary(card, getHeroComboPricing(id, config.heroPricing))
      entries.push({ tourId: id, title: card.title, card, ...price })
    }
    if (selectedHeroIds.length === 3 && usableExtraTourId && extraCard && extraCardEligible) {
      entries.push({
        tourId: usableExtraTourId,
        title: extraCard.title,
        card: extraCard,
        ...dealPriceSummary(extraCard),
        isExtra: true,
      })
    }
    return entries
  }, [selectedHeroIds, heroById, usableExtraTourId, extraCard, extraCardEligible, config.heroPricing])

  useEffect(() => {
    if (!invalidExtraTour || !extraTourId) return
    if (invalidExtraToastRef.current === extraTourId) return
    invalidExtraToastRef.current = extraTourId
    toast.error('Only tours operated by Expedition-Go Tours qualify for the 1.5% fourth-tour discount.')
  }, [invalidExtraTour, extraTourId])

  const pricingPreview = useMemo(() => {
    const discountResult = computeComboDiscountPreview(
      classification,
      selectedEntries.map((entry) => ({ tourId: entry.tourId, afterOfferTotal: entry.afterOffer })),
    )
    const original = selectedEntries.reduce((sum, entry) => sum + entry.original, 0)
    const saleDiscount = selectedEntries.reduce((sum, entry) => sum + entry.saleDiscount, 0)
    const afterOffer = selectedEntries.reduce((sum, entry) => sum + entry.afterOffer, 0)
    return {
      original,
      saleDiscount,
      afterOffer,
      comboDiscount: discountResult.discount,
      shares: discountResult.shares,
      total: Math.max(0, afterOffer - discountResult.discount),
    }
  }, [classification, selectedEntries])

  const toggleHero = (id: string) => {
    const next = selectedHeroIds.includes(id)
      ? selectedHeroIds.filter((value) => value !== id)
      : [...selectedHeroIds, id]
    setSelectedHeroIds(next)
    if (next.length !== 3) {
      setExtraTourId(null)
    }
    setPickerOpen(false)
  }

  const pickExtraTour = (id: string) => {
    setExtraTourId(id)
    setPickerOpen(false)
    setPickerQuery('')
  }

  const clearExtraTour = () => {
    setExtraTourId(null)
    setPickerQuery('')
  }

  const applyTierPreset = (tierKey: string) => {
    const ids = config.heroTourIds
    if (tierKey === 'COMBO') {
      setSelectedHeroIds(ids.slice(0, 2))
      setExtraTourId(null)
      setPickerOpen(false)
    } else if (tierKey === 'SPECIAL') {
      setSelectedHeroIds(ids.slice(0, 3))
      setExtraTourId(null)
      setPickerOpen(false)
    } else {
      setSelectedHeroIds(ids.slice(0, 4))
      setExtraTourId(null)
      setPickerOpen(false)
    }
    window.requestAnimationFrame(() => {
      scrollToSection('combo-builder')
    })
  }

  const pickerCandidates = useMemo(() => {
    const query = pickerQuery.trim().toLowerCase()
    return catalogue
      .filter((tour) => !heroIdSet.has(tour.id))
      .filter((tour) => isExpeditionGoSupplier(tour.supplierName))
      .filter((tour) => !selectedHeroIds.includes(tour.id))
      .filter((tour) => !query || `${tour.title} ${tour.location || ''}`.toLowerCase().includes(query))
  }, [catalogue, heroIdSet, selectedHeroIds, pickerQuery])

  const checkoutIds = useMemo(() => {
    if (!classification.ok) return []
    const heroesInConfigOrder = config.heroTourIds.filter((id) => selectedHeroIds.includes(id))
    return classification.extraTourId ? [...heroesInConfigOrder, classification.extraTourId] : heroesInConfigOrder
  }, [classification, config.heroTourIds, selectedHeroIds])

  const finishCheckoutTransition = useCallback(() => {
    if (checkoutTransitionCommittedRef.current) return
    checkoutTransitionCommittedRef.current = true
    const target = pendingCheckoutUrl.current
    pendingCheckoutUrl.current = null
    if (target) navigate(target)
  }, [navigate])

  // Warm the animation AND the destination (route chunk + selected tours) so
  // the checkout paints on the first frame after the transition ends.
  const warmCheckout = useCallback(
    (ids: readonly string[]) => {
      warmComboCheckoutTransition()
      void prefetchComboCheckout(queryClient, ids)
    },
    [queryClient],
  )

  const handleCheckout = () => {
    if (!classification.ok || checkoutIds.length === 0 || !config.checkoutEnabled || showCheckoutTransition) return
    const encoded = encodeComboSelection(checkoutIds, config)
    pendingCheckoutUrl.current = `/december-deals/checkout?tours=${encoded}`
    checkoutTransitionCommittedRef.current = false
    warmCheckout(checkoutIds)
    setShowCheckoutTransition(true)
  }

  // Safety net: if the lazy transition chunk or its animation stalls, keep the
  // customer moving to checkout instead of stranding them on the transition.
  useEffect(() => {
    if (!showCheckoutTransition) return
    const watchdog = window.setTimeout(finishCheckoutTransition, 6000)
    return () => window.clearTimeout(watchdog)
  }, [showCheckoutTransition, finishCheckoutTransition])

  const comboParam = useMemo(
    () => (classification.ok && checkoutIds.length > 0 ? encodeComboSelection(checkoutIds, config) : null),
    [classification.ok, checkoutIds, config],
  )

  // Keep the address bar copyable as the customer builds: replaceState avoids
  // polluting history and preserves unrelated params (UTM tags) and the hash.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const current = url.searchParams.get('combo')
    if (comboParam) {
      if (current === comboParam) return
      url.searchParams.set('combo', comboParam)
    } else {
      if (!url.searchParams.has('combo')) return
      url.searchParams.delete('combo')
    }
    try {
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    } catch {
      /* history unavailable — sharing still builds the link from current selection */
    }
  }, [comboParam])

  const live = isCampaignLive(config)
  const canCheckout = classification.ok && config.checkoutEnabled && live && selectedEntries.length >= 2 && !showCheckoutTransition
  const canShareCombo = classification.ok && checkoutIds.length > 0 && Boolean(classification.tier)
  const isSuperSale = selectedHeroIds.length === 4 && classification.tier?.key === 'SUPER_SALE'
  const superSaleRewardPct =
    classification.tier?.nextTourDiscountPct
    ?? config.tiers.find((tier) => tier.key === 'SUPER_SALE')?.nextTourDiscountPct
    ?? 3
  const superSaleEligibleTours = useMemo(
    () =>
      catalogue
        .filter((tour) => !heroIdSet.has(tour.id))
        .filter((tour) => isExpeditionGoSupplier(tour.supplierName))
        .map((tour) => ({
          tour,
          price: dealRewardPriceSummary(tour, superSaleRewardPct),
        })),
    [catalogue, heroIdSet, superSaleRewardPct],
  )

  // Once a combo is checkout-ready, warm the destination during idle time on
  // fast connections so the button click has no cold-start work left.
  useEffect(() => {
    if (!canCheckout || typeof window === 'undefined' || !shouldIdlePrefetch()) return
    const run = () => warmCheckout(checkoutIds)
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
      cancelIdleCallback?: (handle: number) => void
    }
    if (typeof idleWindow.requestIdleCallback === 'function') {
      const id = idleWindow.requestIdleCallback(run, { timeout: 1800 })
      return () => idleWindow.cancelIdleCallback?.(id)
    }
    const timer = window.setTimeout(run, 900)
    return () => window.clearTimeout(timer)
  }, [canCheckout, checkoutIds, warmCheckout])

  const handleShareCombo = async () => {
    if (!canShareCombo || typeof window === 'undefined') return
    const shareUrl = buildComboShareUrl(checkoutIds, config, SITE_URL)
    const tierName = classification.tier?.name || 'December combo'
    const tourNames = selectedEntries.map((entry) =>
      entry.isExtra ? entry.title : (HERO_TOUR_LABELS[entry.tourId] || entry.title),
    )
    const title = `${tierName} · TravioGhana Massive December Deals`
    const text = tourNames.length > 0
      ? `Check out this ${tierName} combo: ${tourNames.join(' + ')}`
      : `Check out this ${tierName} on TravioGhana`

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title, text, url: shareUrl })
          return
        } catch (error) {
          if ((error as { name?: string } | null)?.name === 'AbortError') return
          // Native share unavailable or blocked — fall through to clipboard.
        }
      }
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }
      await navigator.clipboard.writeText(shareUrl)
      setShareState('copied')
      toast.success('Combo link copied. Share it with your travel crew')
      if (shareResetTimer.current != null) window.clearTimeout(shareResetTimer.current)
      shareResetTimer.current = window.setTimeout(() => setShareState('idle'), 2500)
    } catch {
      toast.error('Could not share this combo link. Please try again.')
    }
  }

  const faqSchema = useMemo(
    () => buildFAQSchema(FAQ_ITEMS.map((item) => ({ question: item.question, answer: item.answer }))),
    [],
  )
  const itemListSchema = useMemo(
    () =>
      buildItemListSchema(
        heroTours.map((tour) => ({
          name: tour.title,
          url: `${SITE_URL}/tour/${encodeURIComponent(tour.id)}${tour.slug ? `/${encodeURIComponent(tour.slug)}` : ''}`,
          image: tour.image,
        })),
      ),
    [heroTours],
  )

  const endLabel = new Date(config.campaign.endDate).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="dd-page">
      <SEO
        title="TravioGhana Massive December Deals | Save on Ghana's Signature Tours"
        appendSiteName
        description="TravioGhana Massive December Deals: save on Cape Coast & Kakum, Accra City, Shai Hills and Boti Falls tours, plus combo deals, and unlock 3% off your next other tour operated by Expedition-Go Tours when you book all 4 hero tours. Ends 10 January 2027."
        keywords="TravioGhana December deals, Ghana tour deals, Cape Coast tour discount, Accra city tour offer, Shai Hills tour, Boti Falls tour, Ghana combo tour deals, Christmas travel Ghana"
        image={heroTours[0]?.image || `${SITE_URL}/search-logo.png`}
        url={`${SITE_URL}/december-deals`}
        jsonLd={[
          buildBreadcrumbSchema([
            { name: 'Home', url: `${SITE_URL}/` },
            { name: 'Massive December Deals', url: `${SITE_URL}/december-deals` },
          ]),
          itemListSchema,
          faqSchema,
        ]}
      />

      <main>
        {/* ── Hero ─────────────────────────────────────────────── */}
        <section className="dd-hero">
          <div className="dd-kente-bar" aria-hidden="true" />
          <div className="dd-hero-inner">
            <div className="dd-hero-copy">
              <p className="dd-hero-kicker">
                <span>TravioGhana</span> · 1 December to {endLabel}
              </p>
              <h1 className="dd-hero-title">
                Massive
                <br />
                December
                <br />
                <span>Deals</span>
              </h1>
              <p className="dd-hero-lead">
                Four of Ghana’s signature experiences, with December Sale prices and combo
                savings when you book two or more together. One December. Four stories to tell.
              </p>
              <div className="dd-countdown-row">
                <span className="dd-countdown-label-top">Sale ends in</span>
                <Countdown endDate={config.campaign.endDate} />
              </div>
              <div className="dd-hero-actions">
                <a href="#hero-products" className="dd-btn dd-btn-gold" onClick={handleAnchorClick('hero-products')}>
                  Explore the four tours
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
                <a href="#combo-builder" className="dd-btn dd-btn-ghost" onClick={handleAnchorClick('combo-builder')}>
                  Build your combo
                </a>
              </div>
            </div>
            <HeroMosaic tours={heroTours} />
          </div>
        </section>

        {/* ── Trust strip ──────────────────────────────────────── */}
        <section className="dd-trust-strip" aria-label="Why book with TravioGhana">
          <div className="dd-trust-item">
            <ShieldCheck size={19} aria-hidden="true" />
            <span>Secure checkout with Stripe</span>
          </div>
          <div className="dd-trust-item">
            <CalendarDays size={19} aria-hidden="true" />
            <span>Pick a different date for each tour</span>
          </div>
          <div className="dd-trust-item">
            <Users size={19} aria-hidden="true" />
            <span>Local, verified operators</span>
          </div>
          <div className="dd-trust-item">
            <Ticket size={19} aria-hidden="true" />
            <span>One payment, separate booking references</span>
          </div>
        </section>

        {/* ── Hero products ────────────────────────────────────── */}
        <section className="dd-section dd-hero-products" id="hero-products">
          <div className="dd-section-head">
            <p className="dd-eyebrow">
              <Compass size={15} aria-hidden="true" /> The Hero Products
            </p>
            <h2 className="dd-section-title">Four experiences worth December.</h2>
            <p className="dd-section-lead">
              From the castles of Cape Coast to the canopy of Kakum, the streets of Accra, the
              savannah of Shai Hills and the waterfalls of Boti. Book two or more hero tours
              together as a combo to unlock their December Sale prices.
            </p>
          </div>

          <div className="dd-hero-grid">
            {config.heroTourIds.map((id, index) => {
              const tour = heroById.get(id)
              if (!tour) {
                // Keep every slot reserved at the real card's aspect ratio while
                // tours load — a partial grid used to collapse from 4 skeletons
                // to 1 card on mobile and shift the builder below by >1000px.
                return <div className="dd-card-skeleton" key={`skeleton-${id}`} aria-hidden="true" />
              }
              return (
                <DecemberHeroCard
                  key={tour.id}
                  tour={tour}
                  label={HERO_TOUR_LABELS[tour.id] || 'Hero tour'}
                  index={index}
                  priority={false}
                  comboPricing={getHeroComboPricing(tour.id, config.heroPricing)}
                />
              )
            })}
          </div>
        </section>

        {/* ── Combo deals ──────────────────────────────────────── */}
        <section className="dd-combo-section" id="combo-deals">
          <div className="dd-section dd-combo-inner">
            <div className="dd-section-head dd-section-head-light">
              <p className="dd-eyebrow dd-eyebrow-gold">
                <Gift size={15} aria-hidden="true" /> Combo Deals
              </p>
              <h2 className="dd-section-title">The more you explore, the more you save.</h2>
              <p className="dd-section-lead">
                Mix and match the four hero tours. Special lets you book any 3 hero tours: add an
                optional fourth tour operated by Expedition-Go Tours and its 1.5% stacks on top of
                that tour’s existing December Sale price. Super Sale unlocks 3% off your next
                other tour operated by Expedition-Go Tours with the same email.
              </p>
            </div>

            <div className="dd-tier-grid">
              {config.tiers.map((tier) => {
                const active = classification.ok && classification.tier?.key === tier.key
                const icon = tier.key === 'COMBO' ? <Ticket size={22} /> : tier.key === 'SPECIAL' ? <Gift size={22} /> : <BadgePercent size={22} />
                const valueLabel = tier.key === 'COMBO'
                  ? 'No extra discount'
                  : tier.key === 'SPECIAL'
                    ? `${tier.discountPct}% off optional 4th tour`
                    : `${tier.nextTourDiscountPct ?? 3}% off next tour`
                const composition = tier.key === 'COMBO'
                  ? 'Any 2 hero tours'
                  : tier.key === 'SPECIAL'
                    ? 'Any 3 hero tours + optional 4th tour'
                    : 'All 4 hero tours'
                const description = tier.key === 'COMBO'
                  ? 'Pick any 2 hero tours and book them together at their December Sale prices.'
                  : tier.key === 'SPECIAL'
                    ? 'Pick any 3 hero tours and book them at their December Sale prices. Optionally add any other tour operated by Expedition-Go Tours for 1.5% off that fourth tour.'
                    : 'Book all 4 hero tours at December Sale prices and unlock 3% off your next other tour operated by Expedition-Go Tours with the same email, valid until 10 January 2027.'
                return (
                  <article className={`dd-tier-card${active ? ' is-active' : ''}`} key={tier.key}>
                    <div className="dd-tier-top">
                      <span className="dd-tier-icon">{icon}</span>
                      <span className="dd-tier-value">{valueLabel}</span>
                    </div>
                    <h3 className="dd-tier-name">{tier.name}</h3>
                    <p className="dd-tier-composition">{composition}</p>
                    <p className="dd-tier-desc">{description}</p>
                    <button type="button" className="dd-tier-cta" onClick={() => applyTierPreset(tier.key)}>
                      Build this combo
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </article>
                )
              })}
            </div>

            {/* Builder */}
            <div className="dd-builder" id="combo-builder">
              <div className="dd-builder-head">
                <p className="dd-eyebrow dd-eyebrow-gold">
                  <SlidersHorizontal size={15} aria-hidden="true" /> Build your combo
                </p>
                <h3 className="dd-builder-title">Choose your hero experiences</h3>
                <p className="dd-builder-sub">
                  Select 2 hero tours for the Combo Deal, 3 for TravioGhana Special (with an optional
                  fourth Expedition-Go Tours tour for 1.5% off it), or all 4 to unlock TravioGhana
                  Super Sale’s next-tour 3% reward on another Expedition-Go Tours experience.
                </p>
              </div>

              <div className={`dd-builder-layout${isSuperSale ? ' dd-builder-layout-super' : ''}`}>
                <div className="dd-builder-main">
                  <div className="dd-hero-select-grid">
                    {heroTours.map((tour) => {
                      const selected = selectedHeroIds.includes(tour.id)
                      const price = dealPriceSummary(tour, getHeroComboPricing(tour.id, config.heroPricing))
                      return (
                        <button
                          type="button"
                          key={tour.id}
                          className={`dd-select-card${selected ? ' is-selected' : ''}`}
                          aria-pressed={selected}
                          onClick={() => toggleHero(tour.id)}
                        >
                          <span className="dd-select-media">
                            {tour.image ? (
                              <OptimizedImage
                                src={tour.image}
                                alt=""
                                width={124}
                                height={104}
                                widths={[124, 248]}
                                fit="crop"
                                gravity="auto"
                                sizes="(max-width: 760px) 104px, 124px"
                                loading="lazy"
                              />
                            ) : null}
                          </span>
                          <span className="dd-select-body">
                            <span className="dd-select-label">{HERO_TOUR_LABELS[tour.id] || 'Hero tour'}</span>
                            <span className="dd-select-title">{tour.title}</span>
                            <span className="dd-select-price">
                              {price.original > 0 ? (
                                <>
                                  {price.hasOffer ? <s>{formatUsd(price.original)}</s> : null}
                                  <strong>{formatUsd(price.afterOffer)}</strong>
                                </>
                              ) : (
                                'See live price'
                              )}
                            </span>
                          </span>
                          <span className="dd-select-check" aria-hidden="true">
                            {selected ? <Check size={14} strokeWidth={3} /> : null}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {isSuperSale && (
                    <div className="dd-extra-panel dd-super-panel">
                      <div className="dd-extra-head">
                        <div>
                          <p className="dd-extra-title dd-super-title">
                            <BadgePercent size={15} aria-hidden="true" />
                            <span>
                              Your <strong>TravioGhana Super Sale</strong> is unlocked: get{' '}
                              {superSaleRewardPct}% off your next tour
                            </span>
                          </p>
                          <p className="dd-extra-sub">
                            Book all 4 hero tours at their December Sale prices. After payment,
                            you’ll get a one-time {superSaleRewardPct}% reward on your next other
                            tour operated by Expedition-Go Tours, booked while signed in with the
                            same email, valid until 10 January 2027.
                          </p>
                        </div>
                      </div>
                      <div className="dd-super-tours">
                        <div className="dd-super-tours-head">
                          <span className="dd-super-tours-heading">
                            Expedition-Go tours eligible for {superSaleRewardPct}% off
                          </span>
                          {superSaleEligibleTours.length > 0 && (
                            <span className="dd-super-tours-count">
                              {superSaleEligibleTours.length} tour
                              {superSaleEligibleTours.length === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>
                        {superSaleEligibleTours.length === 0 ? (
                          <p className="dd-super-tours-empty">
                            Eligible Expedition-Go Tours experiences will appear here once our
                            catalogue loads.
                          </p>
                        ) : (
                          <ul
                            className="dd-super-tours-list"
                            data-lenis-prevent
                            aria-label={`Tours eligible for ${superSaleRewardPct}% off`}
                          >
                            {superSaleEligibleTours.map(({ tour, price }) => (
                              <li key={tour.id} className="dd-super-tour">
                                <span className="dd-super-tour-thumb">
                                  {tour.image ? (
                                    <OptimizedImage
                                      src={tour.image}
                                      alt=""
                                      width={88}
                                      height={88}
                                      widths={[88, 176]}
                                      fit="crop"
                                      gravity="auto"
                                      sizes="44px"
                                      loading="lazy"
                                    />
                                  ) : null}
                                </span>
                                <span className="dd-super-tour-info">
                                  <span className="dd-super-tour-title">{tour.title}</span>
                                  <span className="dd-super-tour-meta">
                                    {tour.location}
                                    {tour.duration ? ` · ${tour.duration}` : ''}
                                  </span>
                                </span>
                                <span className="dd-super-tour-price">
                                  {price.afterOffer > 0 ? (
                                    <>
                                      <span className="dd-super-tour-tag">
                                        {superSaleRewardPct}% off
                                      </span>
                                      <span className="dd-super-tour-price-values">
                                        <s>{formatUsd(price.afterOffer)}</s>
                                        <strong>{formatUsd(price.afterReward)}</strong>
                                      </span>
                                    </>
                                  ) : (
                                    <span className="dd-super-tour-price-live">See live price</span>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedHeroIds.length === 3 && (
                    <div className="dd-extra-panel">
                      <div className="dd-extra-head">
                        <div>
                          <p className="dd-extra-title">
                            Your <strong>TravioGhana Special</strong> is ready. Add an optional
                            fourth tour for 1.5% off
                          </p>
                          <p className="dd-extra-sub">
                            You can continue to checkout with just your 3 hero tours at December
                            Sale prices. Or choose any other tour operated by Expedition-Go Tours
                            from our catalogue and get 1.5% off that fourth tour on top of its
                            current offers. Add the fourth hero tour above instead to unlock
                            TravioGhana Super Sale.
                          </p>
                        </div>
                      </div>

                      {usableExtraTourId && extraCard && extraCardEligible ? (
                        <div className="dd-extra-selected">
                          <div className="dd-extra-selected-info">
                            <span className="dd-extra-tag">4th tour · 1.5% off</span>
                            <span className="dd-extra-selected-title">{extraCard.title}</span>
                            <span className="dd-extra-selected-meta">
                              {extraCard.location} {extraCard.duration ? `· ${extraCard.duration}` : ''}
                            </span>
                          </div>
                          <div className="dd-extra-selected-actions">
                            <span className="dd-extra-selected-price">
                              {formatUsd(dealPriceSummary(extraCard).afterOffer)}
                            </span>
                            <button type="button" className="dd-icon-btn" onClick={clearExtraTour} aria-label="Remove fourth tour">
                              <X size={16} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="dd-picker-toggle"
                            onClick={() => setPickerOpen((open) => !open)}
                            aria-expanded={pickerOpen}
                            aria-controls="dd-tour-picker"
                          >
                            <Search size={16} aria-hidden="true" />
                            {pickerOpen ? 'Close tour picker' : 'Choose an optional fourth tour'}
                          </button>
                          <AnimatePresence initial={false}>
                            {pickerOpen && (
                              <motion.div
                                key="fourth-tour-picker"
                                id="dd-tour-picker"
                                className="dd-picker"
                                initial={{ opacity: 0, y: -8, scale: 0.985 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -6, scale: 0.985 }}
                                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                              >
                                <label className="dd-picker-search">
                                  <Search size={16} aria-hidden="true" />
                                  <input
                                    type="search"
                                    value={pickerQuery}
                                    onChange={(event) => setPickerQuery(event.target.value)}
                                    placeholder="Search tours by name or destination"
                                    autoFocus
                                  />
                                </label>
                                {pickerCandidates.length > 0 && (
                                  <p className="dd-picker-count" aria-live="polite">
                                    {pickerQuery.trim()
                                      ? `${pickerCandidates.length} matching tour${pickerCandidates.length === 1 ? '' : 's'}`
                                      : `${pickerCandidates.length} tours available`}
                                  </p>
                                )}
                                <ul
                                  className="dd-picker-list"
                                  data-lenis-prevent
                                  aria-label="Tours you can add"
                                >
                                  {pickerCandidates.length === 0 ? (
                                    <li className="dd-picker-empty">
                                      {catalogue.length === 0
                                        ? 'Loading tours…'
                                        : pickerQuery.trim()
                                          ? 'No matching Expedition-Go Tours experiences found.'
                                          : 'No other Expedition-Go Tours experiences available.'}
                                    </li>
                                  ) : (
                                    pickerCandidates.map((tour, index) => {
                                      const price = dealPriceSummary(tour)
                                      return (
                                        <motion.li
                                          key={tour.id}
                                          initial={{ opacity: 0, y: 6 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          transition={{
                                            duration: 0.22,
                                            delay: Math.min(index, 7) * 0.035,
                                            ease: 'easeOut',
                                          }}
                                        >
                                          <button type="button" className="dd-picker-item" onClick={() => pickExtraTour(tour.id)}>
                                            <span className="dd-picker-thumb">
                                              {tour.image ? (
                                                <OptimizedImage
                                                  src={tour.image}
                                                  alt=""
                                                  width={88}
                                                  height={88}
                                                  widths={[88, 176]}
                                                  fit="crop"
                                                  gravity="auto"
                                                  sizes="44px"
                                                  loading="lazy"
                                                />
                                              ) : null}
                                            </span>
                                            <span className="dd-picker-info">
                                              <span className="dd-picker-title">{tour.title}</span>
                                              <span className="dd-picker-meta">
                                                {tour.location} {tour.duration ? `· ${tour.duration}` : ''}
                                              </span>
                                            </span>
                                            <span className="dd-picker-price">{formatUsd(price.afterOffer)}</span>
                                          </button>
                                        </motion.li>
                                      )
                                    })
                                  )}
                                </ul>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </>
                      )}
                    </div>
                  )}

                  {selectedHeroIds.length === 3 && !usableExtraTourId && (
                    <p className="dd-builder-hint">
                      Your TravioGhana Special is ready to checkout with these 3 tours. Optionally
                      add another Expedition-Go Tours experience above for 1.5% off it, or select
                      the fourth hero tour to unlock TravioGhana Super Sale.
                    </p>
                  )}
                </div>

                {/* Summary */}
                <aside className="dd-summary" aria-live="polite">
                  <div className="dd-summary-top">
                    <p className="dd-summary-kicker">Your combo</p>
                    <h3 className="dd-summary-title">
                      {classification.ok && classification.tier
                        ? classification.tier.name
                        : selectedHeroIds.length === 0
                          ? 'Start with two hero tours'
                          : 'Keep building your combo'}
                    </h3>
                    <p className="dd-summary-rule">
                      {classification.ok
                        ? tierBadgeLabel(classification)
                        : classification.reason || 'Pick hero tours above to see your savings.'}
                    </p>
                  </div>

                  {selectedEntries.length > 0 && (
                    <ul className="dd-summary-items">
                      {selectedEntries.map((entry) => (
                        <li key={entry.tourId} className="dd-summary-item">
                          <span className="dd-summary-item-name">
                            {entry.isExtra
                              ? entry.card.title
                              : HERO_TOUR_LABELS[entry.tourId] || entry.card.title}
                            {entry.isExtra ? <em> · 4th tour</em> : null}
                          </span>
                          <span className="dd-summary-item-price">
                            {entry.hasOffer ? <s>{formatUsd(entry.original)}</s> : null}
                            {formatUsd(entry.afterOffer)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <dl className="dd-summary-totals">
                    <div>
                      <dt>December Sale subtotal</dt>
                      <dd>{formatUsd(pricingPreview.afterOffer)}</dd>
                    </div>
                    {pricingPreview.comboDiscount > 0 && (
                      <div className="dd-summary-discount">
                        <dt>{classification.tier?.name} discount</dt>
                        <dd>−{formatUsd(pricingPreview.comboDiscount)}</dd>
                      </div>
                    )}
                    <div className="dd-summary-total">
                      <dt>Combo total</dt>
                      <dd>{formatUsd(pricingPreview.total)}</dd>
                    </div>
                  </dl>

                  {classification.ok && classification.tier?.key === 'SUPER_SALE' && (
                    <p className="dd-summary-unlock">
                      <BadgePercent size={13} aria-hidden="true" />
                      After payment, unlock a one-time 3% reward on your next other tour operated
                      by Expedition-Go Tours with the same signed-in email. Valid until 10 January
                      2027.
                    </p>
                  )}

                  <button
                    type="button"
                    className="dd-btn dd-btn-gold dd-summary-cta"
                    disabled={!canCheckout}
                    onClick={handleCheckout}
                    onPointerEnter={() => warmCheckout(checkoutIds)}
                    onFocus={() => warmCheckout(checkoutIds)}
                    onTouchStart={() => warmCheckout(checkoutIds)}
                  >
                    {!live
                      ? 'December deals have ended'
                      : config.checkoutEnabled
                        ? 'Continue to combo checkout'
                        : 'Combo checkout opens soon'}
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="dd-summary-share"
                    onClick={handleShareCombo}
                    disabled={!canShareCombo}
                    aria-label="Share this combo link"
                  >
                    {shareState === 'copied'
                      ? <Check size={16} aria-hidden="true" />
                      : <Share2 size={16} aria-hidden="true" />}
                    <span aria-live="polite">
                      {shareState === 'copied' ? 'Link copied' : 'Share this combo'}
                    </span>
                  </button>
                  <p className="dd-summary-note">
                    From-prices per adult, before your date and traveler selection. Final pricing,
                    dates and one shared pickup location are confirmed at checkout. Offer ends{' '}
                    {endLabel}.
                  </p>
                </aside>
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────────── */}
        <section className="dd-section dd-how">
          <div className="dd-section-head">
            <p className="dd-eyebrow">
              <ListChecks size={15} aria-hidden="true" /> How it works
            </p>
            <h2 className="dd-section-title">Three steps to a December to remember.</h2>
          </div>
          <ol className="dd-steps">
            <li className="dd-step">
              <span className="dd-step-num">01</span>
              <h3>Pick your hero tours</h3>
              <p>
                Choose any two for the Combo Deal, three for TravioGhana Special (with an optional
                fourth tour for 1.5% off it), or all four to unlock TravioGhana Super Sale’s
                next-tour 3% reward.
              </p>
            </li>
            <li className="dd-step">
              <span className="dd-step-num">02</span>
              <h3>Plan dates, travelers &amp; pickup</h3>
              <p>
                Give each tour its own date, set your travelers, and confirm one shared pickup
                location for the whole combo before you pay.
              </p>
            </li>
            <li className="dd-step">
              <span className="dd-step-num">03</span>
              <h3>Pay once, get every ticket</h3>
              <p>
                One secure Stripe checkout covers the whole combo. Each tour gets its own booking
                reference and confirmation, with its own cancellation policy.
              </p>
            </li>
          </ol>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────── */}
        <section className="dd-section dd-faq" id="december-deals-faq">
          <div className="dd-section-head">
            <p className="dd-eyebrow">
              <CircleHelp size={15} aria-hidden="true" /> Good to know
            </p>
            <h2 className="dd-section-title">Massive December Deals: questions, answered.</h2>
          </div>
          <DecemberFaqAccordion />
          {isFallback && (
            <p className="dd-fallback-note">
              Live campaign details load from our booking system. Prices shown are based on the
              latest available tour data and are confirmed at checkout.
            </p>
          )}
        </section>

        {/* ── Closing CTA ──────────────────────────────────────── */}
        <section className="dd-closing">
          <div className="dd-closing-inner">
            <div>
              <p className="dd-eyebrow dd-eyebrow-gold">
                <Flag size={15} aria-hidden="true" /> Ready when you are
              </p>
              <h2 className="dd-closing-title">Give yourself a Ghanaian December.</h2>
              <p className="dd-closing-lead">
                Four signature experiences, one easy combo checkout, and extra savings when you
                book them together before {endLabel}.
              </p>
            </div>
            <div className="dd-closing-actions">
              <a href="#combo-builder" className="dd-btn dd-btn-gold" onClick={handleAnchorClick('combo-builder')}>
                Build your combo
                <ArrowRight size={17} aria-hidden="true" />
              </a>
              <a href="#hero-products" className="dd-btn dd-btn-ghost" onClick={handleAnchorClick('hero-products')}>
                See the hero tours
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <AnimatePresence>
        {showCheckoutTransition && (
          <BookingTransition
            onDone={finishCheckoutTransition}
            animationSrc={SANTA_BELL_ANIMATION}
            durationMs={3000}
            caption="Preparing your combo checkout"
          />
        )}
      </AnimatePresence>
    </div>
  )
}
