/**
 * Detail-tab keys in page order. The tour page stacks all four panels in one
 * scroll flow and highlights the panel being read, so this order doubles as the
 * scroll order for the scroll-spy.
 */
export const TOUR_TAB_KEYS = ['overview', 'additional', 'reviews', 'supplier'] as const

export type TourTabKey = (typeof TOUR_TAB_KEYS)[number]

/** Stable panel ids, used for anchoring and deep links. */
export const TOUR_TAB_IDS: Record<TourTabKey, string> = {
  overview: 'tour-tab-overview',
  additional: 'tour-tab-additional',
  reviews: 'tour-tab-reviews',
  supplier: 'tour-tab-supplier',
}

/**
 * Which panel owns the tab highlight at a given scroll position.
 *
 * The active panel is the last one whose top has crossed the activation line
 * below the sticky chrome. `atBottom` pins the final panel because a short last
 * section can stop above the line, and panels that aren't mounted read as
 * `Infinity` so they can never win.
 */
export function resolveActiveTab(
  tops: ReadonlyArray<{ key: TourTabKey; top: number }>,
  line: number,
  atBottom: boolean,
): TourTabKey {
  if (atBottom) return TOUR_TAB_KEYS[TOUR_TAB_KEYS.length - 1]
  let current: TourTabKey = TOUR_TAB_KEYS[0]
  for (const { key, top } of tops) {
    if (top <= line) current = key
  }
  return current
}

/**
 * Map a URL hash to a tab key. Accepts both the legacy `#reviews` form the
 * write-review flow returns to and the panel ids (`#tour-tab-reviews`).
 */
export function tabKeyFromHash(hash: string): TourTabKey | null {
  const raw = hash.replace(/^#/, '')
  if (!raw) return null
  let decoded = raw
  try {
    decoded = decodeURIComponent(raw)
  } catch {
    /* malformed escape: fall back to the raw value */
  }
  const byPanelId = (Object.entries(TOUR_TAB_IDS) as Array<[TourTabKey, string]>)
    .find(([, id]) => id === decoded)
  if (byPanelId) return byPanelId[0]
  return (TOUR_TAB_KEYS as readonly string[]).includes(decoded)
    ? (decoded as TourTabKey)
    : null
}
