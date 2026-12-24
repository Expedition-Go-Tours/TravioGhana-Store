/**
 * Shared sticky-tab thresholds for the property/stay detail page.
 *
 * The enter threshold catches the bar as soon as its CSS sticky position is
 * reached. Once stuck, the bar stays latched until it has clearly left that
 * boundary again, avoiding one-pixel state flapping from fractional scroll
 * positions or mobile browser chrome resizing.
 */
export const STICKY_TABS_ENTER_OFFSET = 1
export const STICKY_TABS_EXIT_OFFSET = 10

export function nextStickyTabsState(
  wasStuck: boolean,
  tabsTop: number,
  stickyTop: number,
): boolean {
  if (wasStuck) return tabsTop <= stickyTop + STICKY_TABS_EXIT_OFFSET
  return tabsTop <= stickyTop + STICKY_TABS_ENTER_OFFSET
}

/** Offset at which the sticky tab bar pins, matching `.tour-detail-tabs` CSS. */
export function readStickyTop(): number {
  if (typeof document === 'undefined') return 64
  const rootStyle = getComputedStyle(document.documentElement)
  const navbar = Number.parseFloat(rootStyle.getPropertyValue('--navbar-offset')) || 64
  const banner = Number.parseFloat(rootStyle.getPropertyValue('--preview-banner-height')) || 0
  return navbar + banner
}
