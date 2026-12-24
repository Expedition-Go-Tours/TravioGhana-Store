import { describe, expect, it } from 'vitest'
import {
  STICKY_TABS_ENTER_OFFSET,
  STICKY_TABS_EXIT_OFFSET,
  nextStickyTabsState,
} from './stickyTabs'

describe('nextStickyTabsState', () => {
  const stickyTop = 64

  it('enters stuck state when the tabs reach the sticky line', () => {
    expect(nextStickyTabsState(false, stickyTop + 20, stickyTop)).toBe(false)
    expect(nextStickyTabsState(false, stickyTop + STICKY_TABS_ENTER_OFFSET, stickyTop)).toBe(true)
    expect(nextStickyTabsState(false, stickyTop - 10, stickyTop)).toBe(true)
  })

  it('stays latched inside the exit dead zone instead of flapping', () => {
    expect(nextStickyTabsState(true, stickyTop, stickyTop)).toBe(true)
    expect(nextStickyTabsState(true, stickyTop + 3, stickyTop)).toBe(true)
    expect(nextStickyTabsState(true, stickyTop + STICKY_TABS_EXIT_OFFSET, stickyTop)).toBe(true)
  })

  it('releases only after scrolling clearly back past the sticky bar', () => {
    expect(nextStickyTabsState(true, stickyTop + STICKY_TABS_EXIT_OFFSET + 0.5, stickyTop)).toBe(false)
    expect(nextStickyTabsState(true, stickyTop + 30, stickyTop)).toBe(false)
  })
})
