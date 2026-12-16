import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import type { DotLottie } from '@lottiefiles/dotlottie-react'
import { isMobileViewport, prefersReducedData, prefersReducedMotion } from '../lib/perfProfile'
import { safeLazy } from '../lib/safeLazy'
import './BookingTransition.css'

/**
 * Full-screen transition played between clicking "Book Now" and landing on the
 * booking page. Shows a Lottie animation with a caption and progress bar.
 *
 * Rendered via a portal to <body> so it sits above the navbar and all page
 * chrome (gallery buttons, share, wishlist, etc.).
 *
 * Performance:
 * - `warmBookingTransition()` is called by BookingWidget on idle / button
 *   hover / focus / touch: it downloads this chunk, boots the dotLottie player
 *   and decodes the session's animation off-screen, so when the overlay mounts
 *   the Lottie is already there instead of appearing late.
 * - The animation plays on phones too. The only opt-out is an explicit
 *   `prefers-reduced-motion` preference; constrained profiles (phone /
 *   reduced data) use the smallest animation file.
 * - Every repeating animation (loader spin, dots, progress) runs in CSS on the
 *   compositor; framer-motion is only used for the overlay's opacity fade, so
 *   there is no per-frame JS during the transition.
 * - This component guarantees a single `onDone` even if the timer races a
 *   parent re-render.
 */

// Lazy so the ~64 KB player wrapper never lands in the booking route chunk.
// The player WASM is self-hosted (`?url` below): by default dotlottie fetches
// it from jsDelivr at runtime, which can be blocked or slow — in that case the
// animation would never appear and the overlay would sit on the CSS fallback.
// Only fetched when this chunk is actually used, versioned + cache-busted by
// Vite, and served from our own origin.
const DotLottieReact = safeLazy(
  () =>
    Promise.all([
      import('@lottiefiles/dotlottie-react'),
      import('@lottiefiles/dotlottie-web/dotlottie-player.wasm?url'),
    ]).then(([mod, wasm]) => {
      // The side effect is best-effort: if the wasm URL or setWasmUrl is
      // missing, the player falls back to its own CDN default rather than
      // rejecting the whole import (which used to surface as a render crash).
      try {
        const wasmUrl = (wasm as { default?: string } | undefined)?.default
        const setWasmUrl = (mod as { setWasmUrl?: (u?: string) => void } | undefined)?.setWasmUrl
        if (wasmUrl && typeof setWasmUrl === 'function') setWasmUrl(wasmUrl)
      } catch {
        /* best effort — see above */
      }
      return mod
    }),
  'DotLottieReact',
)

const REDUCED_MOTION = prefersReducedMotion()
const CONSTRAINED = isMobileViewport() || prefersReducedData()
const TOTAL_MS = CONSTRAINED ? 2200 : 2400

/** Smallest bundled animation (~10 KB) — used on constrained profiles. */
const LIGHT_ANIMATION = '/animations/vintage-car.lottie'

const ANIMATION_PATHS = [
  '/animations/vintage-car.lottie',
  '/animations/sandy-loading.lottie',
  '/animations/globe.lottie',
  '/animations/dice-roll.lottie',
]

// One animation per session: picked at module scope so the off-screen warmup
// and the real transition always decode the exact same file (and the browser
// HTTP cache serves it instantly).
const DEFAULT_ANIMATION = CONSTRAINED
  ? LIGHT_ANIMATION
  : ANIMATION_PATHS[Math.floor(Math.random() * ANIMATION_PATHS.length)]

let warmPlayer: WarmedPlayer | null = null
let warmPromise: Promise<WarmedPlayer | null> | null = null
let warmAnimationSrc: string | null = null
let warmGeneration = 0

interface WarmedPlayer {
  canvas: HTMLCanvasElement
  player: DotLottie
  ready: boolean
  src: string
}

/**
 * Boots the dotLottie WASM and decodes the session animation off-screen.
 * Called by BookingWidget on idle / button hover / focus / touch, so the
 * overlay can adopt the already-decoded player the instant Book Now is
 * pressed — the Lottie is on screen from the first frame, with no CSS
 * fallback spinner and no late animation.
 *
 * Pass `animationSrc` when warming a custom overlay animation so the overlay
 * only adopts a player decoded for the exact source it is about to show.
 */
export function warmBookingTransition(animationSrc: string = DEFAULT_ANIMATION): void {
  if (REDUCED_MOTION) return
  if (warmAnimationSrc === animationSrc && warmPromise) return

  const generation = ++warmGeneration
  warmAnimationSrc = animationSrc
  if (warmPlayer) {
    warmPlayer.player.destroy()
    warmPlayer = null
  }

  warmPromise = Promise.all([
    // The player class lives in the engine package — the React wrapper does
    // not re-export it at runtime, and `new` on an undefined export used to
    // make this warmup fail silently.
    import('@lottiefiles/dotlottie-web'),
    import('@lottiefiles/dotlottie-web/dotlottie-player.wasm?url'),
  ])
    .then(([web, wasm]) => {
      if (generation !== warmGeneration) return null
      web.DotLottie.setWasmUrl(wasm.default)
      // 2× the largest display box (320px) so the canvas stays crisp.
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 640
      const player = new web.DotLottie({
        canvas,
        src: animationSrc,
        autoplay: false,
        loop: true,
      })
      if (generation !== warmGeneration) {
        player.destroy()
        return null
      }
      const state: WarmedPlayer = { canvas, player, ready: false, src: animationSrc }
      player.addEventListener('load', () => {
        state.ready = true
      })
      warmPlayer = state
      return state
    })
    .catch(() => null)
}

/** Hand the warmed player to the overlay when it matches the requested source. */
export function takeWarmedPlayer(animationSrc: string = DEFAULT_ANIMATION): WarmedPlayer | null {
  if (!warmPlayer || warmPlayer.src !== animationSrc) return null
  return warmPlayer
}

/** True once the warmed animation has decoded its first frame. */
function isWarmedPlayerReady(animationSrc: string): boolean {
  return !!takeWarmedPlayer(animationSrc)?.ready
}

/** Move the warmed canvas into the overlay and start playback. */
function mountWarmedPlayer(host: HTMLElement): void {
  if (!warmPlayer) return
  const { canvas, player } = warmPlayer
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.display = 'block'
  host.appendChild(canvas)
  player.play()
}

/** Pause the warmed player when the overlay goes away. */
function unmountWarmedPlayer(): void {
  warmPlayer?.player.pause()
}

/** Run `cb` when the warmed player finishes loading; returns an unsubscribe. */
function onWarmedPlayerLoad(cb: () => void): () => void {
  const player = warmPlayer?.player
  if (!player) return () => {}
  player.addEventListener('load', cb)
  return () => player.removeEventListener('load', cb)
}

/** Free the warmed player once the transition has actually played out. */
function releaseWarmedPlayer(): void {
  warmPlayer?.player.destroy()
  warmPlayer = null
  warmPromise = null
  warmAnimationSrc = null
  warmGeneration += 1
}

export interface BookingTransitionProps {
  onDone: () => void
  caption?: string
  animationSrc?: string
  /** Override how long the overlay stays up before calling `onDone`. */
  durationMs?: number
}

export default function BookingTransition({
  onDone,
  caption = 'Preparing your booking',
  animationSrc,
  durationMs,
}: BookingTransitionProps) {
  const showLottie = !REDUCED_MOTION
  const [selectedAnimation] = useState(() => animationSrc || DEFAULT_ANIMATION)
  const requestedMs = typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs > 0
    ? durationMs
    : TOTAL_MS
  // Reduced-motion users get the static CSS loader — no need to hold them for
  // the full custom animation cycle.
  const totalMs = REDUCED_MOTION ? Math.min(requestedMs, 800) : requestedMs
  // Reuse the player warmed for this exact animation (already decoded → the
  // animation shows immediately). Falls back to the lazy player if warmup
  // never ran or warmed a different source.
  const [warmMode] = useState(() => showLottie && !!takeWarmedPlayer(selectedAnimation))
  const [ready, setReady] = useState(() => showLottie && isWarmedPlayerReady(selectedAnimation))
  const warmHostRef = useRef<HTMLDivElement | null>(null)

  // Move the warmed canvas into the overlay before the first paint so the
  // animation (not the CSS fallback) is what the user sees.
  useLayoutEffect(() => {
    const host = warmHostRef.current
    if (!warmMode || !host) return
    mountWarmedPlayer(host)
    if (ready) {
      return () => unmountWarmedPlayer()
    }
    // Load can still be in flight if the click beat the warmup.
    const off = onWarmedPlayerLoad(() => setReady(true))
    return () => {
      off()
      unmountWarmedPlayer()
    }
  }, [warmMode, ready])

  // Reveal the animation only once the player has actually decoded its first
  // frame — `dotLottieRefCallback` fires when the instance is created, which
  // can be before the WASM/asset load finishes. (Fallback player path only.)
  const handlePlayerRef = useCallback((dotLottie: DotLottie | null) => {
    if (!dotLottie) return
    if (dotLottie.isLoaded) {
      setReady(true)
      return
    }
    const onLoad = () => {
      setReady(true)
      dotLottie.removeEventListener('load', onLoad)
    }
    dotLottie.addEventListener('load', onLoad)
  }, [])

  // Read onDone through a ref so a new callback identity can never restart the
  // completion timer mid-transition.
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDoneRef.current()
      // Destroy the warmed player after the navigation commit replaces the
      // overlay — tearing it down before onDone could show a blank final frame.
      // Left un-cancelled on unmount so navigation can't leave it paused forever.
      window.setTimeout(releaseWarmedPlayer, 0)
    }, totalMs)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.clearTimeout(timer)
      document.body.style.overflow = prevOverflow
    }
  }, [totalMs])

  const overlay = (
    <motion.div
      className="bt-overlay"
      style={{ '--bt-duration': `${totalMs}ms` } as CSSProperties}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      role="status"
    >
      <div className="bt-lottie">
        {showLottie && (
          warmMode ? (
            <div
              ref={warmHostRef}
              className={`bt-lottie-player${ready ? ' bt-lottie-player--ready' : ''}`}
            />
          ) : (
            <Suspense fallback={null}>
              <div className={`bt-lottie-player${ready ? ' bt-lottie-player--ready' : ''}`}>
                <DotLottieReact
                  src={selectedAnimation}
                  loop
                  autoplay
                  dotLottieRefCallback={handlePlayerRef}
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
            </Suspense>
          )
        )}
        <div className={`bt-loader${ready && showLottie ? ' bt-loader--hidden' : ''}`} aria-hidden="true">
          <span className="bt-loader-ring" />
          <span className="bt-loader-dot" />
        </div>
      </div>

      <div className="bt-caption">
        <span>{caption}</span>
        <span className="bt-dots" aria-hidden="true">
          <span className="bt-dot" />
          <span className="bt-dot" />
          <span className="bt-dot" />
        </span>
      </div>

      <div className="bt-bar" aria-hidden="true">
        <span className="bt-bar-fill" />
      </div>
    </motion.div>
  )

  return createPortal(overlay, document.body)
}
