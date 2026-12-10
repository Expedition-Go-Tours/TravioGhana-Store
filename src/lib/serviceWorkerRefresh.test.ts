import { describe, expect, it, vi } from 'vitest'
import { installServiceWorkerRefresh } from './serviceWorkerRefresh'

function emitters() {
  const listeners: Record<string, Array<() => void>> = {}
  return {
    addEventListener: (type: string, listener: () => void) => {
      ;(listeners[type] ||= []).push(listener)
    },
    removeEventListener: (type: string, listener: () => void) => {
      listeners[type] = (listeners[type] || []).filter((entry) => entry !== listener)
    },
    fire: (type: string) => (listeners[type] || []).forEach((listener) => listener()),
    count: (type: string) => (listeners[type] || []).length,
  }
}

function setup(visibilityState: 'visible' | 'hidden' = 'visible') {
  const update = vi.fn().mockResolvedValue(undefined)
  const getRegistration = vi.fn().mockResolvedValue({ update })
  const doc = { ...emitters(), visibilityState }
  const win = emitters()
  const cleanup = installServiceWorkerRefresh({
    serviceWorker: { getRegistration },
    doc,
    win,
    setIntervalFn: (() => 1) as unknown as typeof setInterval,
    clearIntervalFn: (() => {}) as unknown as typeof clearInterval,
  })
  return { update, getRegistration, doc, win, cleanup }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('installServiceWorkerRefresh', () => {
  it('asks the registration for an update when the tab regains focus', async () => {
    const { update, getRegistration, win } = setup()

    win.fire('focus')
    await settle()

    expect(getRegistration).toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('checks again when a hidden tab becomes visible', async () => {
    const { update, doc } = setup('hidden')

    doc.fire('visibilitychange')
    await settle()
    expect(update).not.toHaveBeenCalled()

    doc.visibilityState = 'visible'
    doc.fire('visibilitychange')
    await settle()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('does nothing while the tab is hidden', async () => {
    const { getRegistration, win } = setup('hidden')

    win.fire('focus')
    await settle()

    expect(getRegistration).not.toHaveBeenCalled()
  })

  it('swallows a failed update instead of throwing into the app', async () => {
    const { update, win } = setup()
    update.mockRejectedValueOnce(new Error('offline'))

    win.fire('focus')
    await settle()

    expect(update).toHaveBeenCalledTimes(1)
  })

  it('removes its listeners on cleanup so StrictMode cannot double-bind', () => {
    const { doc, win, cleanup } = setup()

    cleanup()

    expect(win.count('focus')).toBe(0)
    expect(doc.count('visibilitychange')).toBe(0)
  })
})
