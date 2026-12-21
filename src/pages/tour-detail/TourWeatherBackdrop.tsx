import { useEffect, useRef } from 'react'
import { weatherScene, type WeatherScene } from '../../lib/weather'

interface TourWeatherBackdropProps {
  condition: string
  isDay?: boolean
}

interface CloudSprite {
  canvas: HTMLCanvasElement
  width: number
  height: number
}

/**
 * Soft cloud sprite built from overlapping radial-gradient puffs with a
 * gently shaded underside so clouds have volume instead of looking like flat
 * blobs when scaled up inside the panel.
 */
function createCloudSprite(
  rgb: [number, number, number],
  shade?: [number, number, number],
): CloudSprite {
  const width = 420
  const height = 200
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return { canvas, width, height }
  const blobs = [
    { x: 96, y: 132, rx: 78, ry: 36, a: 0.78 },
    { x: 156, y: 108, rx: 74, ry: 46, a: 0.9 },
    { x: 214, y: 90, rx: 62, ry: 50, a: 0.95 },
    { x: 276, y: 116, rx: 82, ry: 42, a: 0.86 },
    { x: 338, y: 130, rx: 66, ry: 34, a: 0.74 },
    { x: 190, y: 140, rx: 118, ry: 30, a: 0.72 },
    { x: 260, y: 146, rx: 96, ry: 26, a: 0.62 },
    { x: 120, y: 148, rx: 74, ry: 24, a: 0.56 },
  ]
  const [r, g, b] = rgb
  for (const blob of blobs) {
    const radius = Math.max(blob.rx, blob.ry)
    const grad = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, radius)
    grad.addColorStop(0, `rgba(${r},${g},${b},${blob.a})`)
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${blob.a * 0.55})`)
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
    ctx.save()
    ctx.translate(blob.x, blob.y)
    ctx.scale(blob.rx / radius, blob.ry / radius)
    ctx.translate(-blob.x, -blob.y)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(blob.x, blob.y, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  if (shade) {
    const [sr, sg, sb] = shade
    const underside = ctx.createLinearGradient(0, 92, 0, 176)
    underside.addColorStop(0, `rgba(${sr},${sg},${sb},0)`)
    underside.addColorStop(0.72, `rgba(${sr},${sg},${sb},0.2)`)
    underside.addColorStop(1, `rgba(${sr},${sg},${sb},0)`)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = underside
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
  }
  return { canvas, width, height }
}

interface CloudLayer {
  sprite: CloudSprite
  x: number
  y: number
  width: number
  height: number
  speed: number
  alpha: number
}

interface RainDrop {
  x: number
  y: number
  length: number
  speed: number
  thickness: number
  alpha: number
}

interface SnowFlake {
  x: number
  y: number
  radius: number
  speed: number
  drift: number
  phase: number
  alpha: number
}

interface Star {
  x: number
  y: number
  radius: number
  phase: number
  speed: number
  alpha: number
  bright: boolean
}

interface DustMote {
  x: number
  y: number
  radius: number
  speed: number
  phase: number
  alpha: number
}

interface LightningState {
  active: boolean
  start: number
  next: number
  bolt: Array<[number, number]> | null
}

function makeLightning(next: number): LightningState {
  return { active: false, start: 0, next, bolt: null }
}

const RAIN_SCENES: WeatherScene[] = ['drizzle', 'rain', 'storm', 'freezing-rain', 'sleet']
const SNOW_SCENES: WeatherScene[] = ['snow', 'sleet']

/**
 * Compact widget: place the sun/moon just left of the condition icon so the
 * two don't stack on top of each other. Tall expanded panel: anchor light
 * off the top-right corner so the content stays calm and readable.
 */
function celestialAnchor(w: number, h: number) {
  const compact = h < 180
  if (compact) {
    const base = Math.max(120, Math.min(h, w * 0.55))
    return { compact, base, cx: w * 0.77, cy: h * 0.34 }
  }
  const base = Math.max(120, Math.min(w * 0.55, 190))
  return { compact, base, cx: w * 0.86, cy: 0 }
}

/**
 * Daylight sun: warm core disc, slow breathing bloom and soft god-rays that
 * drift around the disc. Deliberately restrained so it reads as light in the
 * sky behind the card instead of a white blob washing out the copy.
 */
function drawSun(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const { compact, base, cx, cy } = celestialAnchor(w, h)
  const breathe = 0.5 + 0.5 * Math.sin(time * 0.6)

  // Wide atmospheric bloom with a smooth, low-alpha falloff.
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const bloomRadius = base * (2.0 + breathe * 0.1)
  const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, bloomRadius)
  bloom.addColorStop(0, 'rgba(255, 246, 214, 0.72)')
  bloom.addColorStop(0.12, 'rgba(255, 236, 177, 0.46)')
  bloom.addColorStop(0.32, 'rgba(255, 216, 128, 0.2)')
  bloom.addColorStop(0.62, 'rgba(255, 202, 104, 0.06)')
  bloom.addColorStop(1, 'rgba(255, 196, 96, 0)')
  ctx.fillStyle = bloom
  ctx.fillRect(0, 0, w, h)
  ctx.restore()

  // Slow, tapered rays of warm light.
  ctx.save()
  ctx.translate(cx, cy)
  const rayCount = 12
  for (let i = 0; i < rayCount; i += 1) {
    const angle = (i / rayCount) * Math.PI * 2 + time * 0.032
    const outer = base * (1.04 + 0.3 * Math.sin(time * 0.42 + i * 1.7))
    const halfAngle = 0.04 + 0.014 * Math.sin(time * 0.5 + i * 1.1)
    const inner = base * 0.15
    const alpha = 0.06 + 0.03 * (0.5 + 0.5 * Math.sin(time * 0.45 + i * 1.9))

    ctx.beginPath()
    ctx.moveTo(Math.cos(angle - halfAngle * 0.35) * inner, Math.sin(angle - halfAngle * 0.35) * inner)
    ctx.lineTo(Math.cos(angle - halfAngle) * outer, Math.sin(angle - halfAngle) * outer)
    ctx.lineTo(Math.cos(angle + halfAngle) * outer, Math.sin(angle + halfAngle) * outer)
    ctx.lineTo(Math.cos(angle + halfAngle * 0.35) * inner, Math.sin(angle + halfAngle * 0.35) * inner)
    ctx.closePath()

    const ray = ctx.createRadialGradient(0, 0, inner, 0, 0, outer)
    ray.addColorStop(0, `rgba(255, 244, 205, ${alpha * 1.9})`)
    ray.addColorStop(0.4, `rgba(255, 232, 166, ${alpha})`)
    ray.addColorStop(1, 'rgba(255, 220, 130, 0)')
    ctx.fillStyle = ray
    ctx.fill()
  }
  ctx.restore()

  // Full sun disc only in the compact widget; the expanded panel gets the
  // soft bloom + rays so a second bright disc doesn't sit behind its content.
  if (!compact) return

  // Bright core disc with a soft edge.
  const core = base * (0.15 + 0.004 * breathe)
  const disc = ctx.createRadialGradient(
    cx - core * 0.18,
    cy - core * 0.2,
    core * 0.05,
    cx,
    cy,
    core,
  )
  disc.addColorStop(0, 'rgba(255, 255, 250, 1)')
  disc.addColorStop(0.45, 'rgba(255, 249, 226, 0.98)')
  disc.addColorStop(0.8, 'rgba(255, 238, 189, 0.92)')
  disc.addColorStop(1, 'rgba(255, 226, 152, 0)')
  ctx.fillStyle = disc
  ctx.beginPath()
  ctx.arc(cx, cy, core, 0, Math.PI * 2)
  ctx.fill()

  // Faint breathing corona ring for depth.
  ctx.save()
  ctx.strokeStyle = `rgba(255, 250, 232, ${0.12 + 0.05 * breathe})`
  ctx.lineWidth = Math.max(1, base * 0.008)
  ctx.beginPath()
  ctx.arc(cx, cy, core * 1.65 + Math.sin(time * 0.6) * base * 0.015, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/** Crescent moon with a cool halo for clear nights. */
function drawMoon(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const { compact, base, cx, cy } = celestialAnchor(w, h)
  const radius = base * 0.115
  const breathe = 0.5 + 0.5 * Math.sin(time * 0.5)

  const haloRadius = radius * 5.2
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, haloRadius)
  halo.addColorStop(0, `rgba(214, 230, 255, ${0.3 + 0.05 * breathe})`)
  halo.addColorStop(0.24, 'rgba(170, 200, 255, 0.14)')
  halo.addColorStop(0.58, 'rgba(130, 168, 255, 0.05)')
  halo.addColorStop(1, 'rgba(110, 150, 255, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, w, h)

  if (!compact) return

  const offsetX = radius * 0.42
  const offsetY = -radius * 0.3
  const biteRadius = radius * 0.93

  ctx.save()
  ctx.shadowColor = 'rgba(214, 230, 255, 0.5)'
  ctx.shadowBlur = radius * 0.9
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.moveTo(cx + offsetX + biteRadius, cy + offsetY)
  ctx.arc(cx + offsetX, cy + offsetY, biteRadius, 0, Math.PI * 2)
  const moon = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius)
  moon.addColorStop(0, 'rgba(255, 253, 243, 1)')
  moon.addColorStop(0.55, 'rgba(232, 240, 255, 0.98)')
  moon.addColorStop(1, 'rgba(184, 205, 244, 0.94)')
  ctx.fillStyle = moon
  ctx.fill('evenodd')
  ctx.restore()
}

function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], time: number) {
  for (const star of stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.phase)
    const alpha = star.alpha * (0.35 + 0.65 * twinkle)
    if (star.bright) {
      const glowRadius = star.radius * 4.4
      const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, glowRadius)
      glow.addColorStop(0, `rgba(244, 249, 255, ${alpha})`)
      glow.addColorStop(0.35, `rgba(206, 224, 255, ${alpha * 0.42})`)
      glow.addColorStop(1, 'rgba(180, 206, 255, 0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(star.x, star.y, glowRadius, 0, Math.PI * 2)
      ctx.fill()

      const arm = star.radius * 3.6
      ctx.save()
      ctx.strokeStyle = `rgba(240, 247, 255, ${alpha * 0.58})`
      ctx.lineWidth = 0.7
      ctx.beginPath()
      ctx.moveTo(star.x - arm, star.y)
      ctx.lineTo(star.x + arm, star.y)
      ctx.moveTo(star.x, star.y - arm)
      ctx.lineTo(star.x, star.y + arm)
      ctx.stroke()
      ctx.restore()
    } else {
      ctx.fillStyle = `rgba(228, 239, 255, ${alpha})`
      ctx.beginPath()
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  clouds: CloudLayer[],
  time: number,
  w: number,
) {
  for (const cloud of clouds) {
    // Wrap over a range that is fully off-screen on both ends so clouds never
    // pop into view at the card edge.
    const range = w + cloud.width * 2
    const raw = ((cloud.x + time * cloud.speed) % range + range) % range
    const drawX = raw - cloud.width
    ctx.save()
    ctx.globalAlpha = cloud.alpha
    ctx.drawImage(cloud.sprite.canvas, drawX, cloud.y, cloud.width, cloud.height)
    ctx.restore()
  }
}

/** Warm, dust-laden harmattan haze: muted sun, drifting veils and specks. */
function drawHaze(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  motes: DustMote[],
) {
  const { compact, base, cx, cy } = celestialAnchor(w, h)

  const bloomRadius = base * 2.05
  const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, bloomRadius)
  bloom.addColorStop(0, 'rgba(255, 234, 190, 0.46)')
  bloom.addColorStop(0.18, 'rgba(255, 214, 150, 0.28)')
  bloom.addColorStop(0.48, 'rgba(255, 190, 118, 0.1)')
  bloom.addColorStop(1, 'rgba(255, 180, 100, 0)')
  ctx.fillStyle = bloom
  ctx.fillRect(0, 0, w, h)

  // Sun seen through dust: dimmed and softly diffused (compact widget only).
  if (compact) {
    const discRadius = base * 0.088
    const disc = ctx.createRadialGradient(cx, cy, 0, cx, cy, discRadius)
    disc.addColorStop(0, 'rgba(255, 248, 224, 0.82)')
    disc.addColorStop(0.55, 'rgba(255, 234, 188, 0.6)')
    disc.addColorStop(1, 'rgba(255, 222, 166, 0)')
    ctx.fillStyle = disc
    ctx.beginPath()
    ctx.arc(cx, cy, discRadius, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < 4; i += 1) {
    const y = h * (0.16 + i * 0.22) + Math.sin(time * 0.18 + i * 1.4) * h * 0.04
    const thickness = h * (0.16 + i * 0.04)
    const alpha = 0.06 + 0.035 * Math.sin(time * 0.25 + i * 2.1)
    const band = ctx.createLinearGradient(0, y - thickness, 0, y + thickness)
    band.addColorStop(0, 'rgba(255, 226, 178, 0)')
    band.addColorStop(0.5, `rgba(255, 222, 170, ${Math.max(0.02, alpha)})`)
    band.addColorStop(1, 'rgba(255, 214, 158, 0)')
    ctx.fillStyle = band
    ctx.fillRect(0, y - thickness, w, thickness * 2)
  }

  const span = w + 24
  for (const mote of motes) {
    const x = ((mote.x + time * mote.speed) % span + span) % span - 12
    const y = mote.y + Math.sin(time * 0.4 + mote.phase) * 4
    const alpha = mote.alpha * (0.55 + 0.45 * Math.sin(time * 0.5 + mote.phase))
    ctx.fillStyle = `rgba(255, 236, 205, ${Math.max(0.04, alpha)})`
    ctx.beginPath()
    ctx.arc(x, y, mote.radius, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Soft low fog banks drifting across the card. */
function drawFog(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const travel = w + 320
  for (let i = 0; i < 5; i += 1) {
    const speed = 6 + i * 2.2
    const x = ((((i * w * 0.27 + time * speed) % travel) + travel) % travel) - 160
    const y = h * (0.16 + i * 0.17) + Math.sin(time * 0.22 + i * 1.3) * h * 0.03
    const rx = w * (0.55 + (i % 2) * 0.2)
    const ry = h * (0.16 + (i % 3) * 0.04)
    const alpha = 0.15 + 0.06 * Math.sin(time * 0.3 + i * 1.7)

    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const bank = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    bank.addColorStop(0, `rgba(232, 240, 248, ${Math.max(0.02, alpha)})`)
    bank.addColorStop(0.55, `rgba(220, 232, 244, ${Math.max(0.01, alpha * 0.45)})`)
    bank.addColorStop(1, 'rgba(212, 226, 240, 0)')
    ctx.fillStyle = bank
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

function drawRain(
  ctx: CanvasRenderingContext2D,
  drops: RainDrop[],
  scene: WeatherScene,
  w: number,
  h: number,
  time: number,
) {
  const gust = Math.sin(time * 0.65) * 0.03 + Math.sin(time * 0.27 + 1.7) * 0.02
  const slant =
    scene === 'storm'
      ? -0.24 + gust
      : scene === 'rain' || scene === 'freezing-rain' || scene === 'sleet'
        ? -0.17 + gust
        : -0.1 + gust
  ctx.save()
  ctx.lineCap = 'round'
  for (const drop of drops) {
    const dx = Math.tan(slant) * drop.length
    ctx.beginPath()
    ctx.moveTo(drop.x, drop.y)
    ctx.lineTo(drop.x - dx, drop.y + drop.length)
    ctx.strokeStyle =
      scene === 'storm'
        ? `rgba(214, 232, 255, ${drop.alpha})`
        : scene === 'freezing-rain' || scene === 'sleet'
          ? `rgba(226, 242, 255, ${drop.alpha})`
          : `rgba(206, 228, 250, ${drop.alpha})`
    ctx.lineWidth = drop.thickness
    ctx.stroke()
  }
  ctx.restore()

  // Low mist / spray near the bottom gives falling rain depth.
  if (scene !== 'drizzle') {
    const mist = ctx.createLinearGradient(0, h * 0.55, 0, h)
    mist.addColorStop(0, 'rgba(210, 228, 245, 0)')
    mist.addColorStop(1, scene === 'storm' ? 'rgba(190, 210, 235, 0.16)' : 'rgba(210, 228, 245, 0.1)')
    ctx.fillStyle = mist
    ctx.fillRect(0, 0, w, h)
  }
}

function drawSnow(ctx: CanvasRenderingContext2D, flakes: SnowFlake[]) {
  ctx.save()
  for (const flake of flakes) {
    ctx.beginPath()
    ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha})`
    ctx.fill()
    if (flake.radius > 2) {
      ctx.beginPath()
      ctx.arc(flake.x, flake.y, flake.radius * 2.1, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha * 0.14})`
      ctx.fill()
    }
  }
  ctx.restore()
}

function drawLightning(
  ctx: CanvasRenderingContext2D,
  lightning: LightningState,
  time: number,
  w: number,
  h: number,
) {
  if (!lightning.active) return
  const elapsed = time - lightning.start
  let intensity: number
  if (elapsed < 0.07) intensity = 0.9
  else if (elapsed < 0.12) intensity = 0.16
  else if (elapsed < 0.19) intensity = 0.62
  else if (elapsed < 0.27) intensity = 0.1
  else {
    lightning.active = false
    lightning.bolt = null
    return
  }

  const flash = ctx.createLinearGradient(0, 0, 0, h)
  flash.addColorStop(0, `rgba(232, 238, 255, ${0.52 * intensity})`)
  flash.addColorStop(0.42, `rgba(198, 216, 255, ${0.24 * intensity})`)
  flash.addColorStop(1, 'rgba(196, 214, 255, 0)')
  ctx.fillStyle = flash
  ctx.fillRect(0, 0, w, h)

  if (lightning.bolt && intensity > 0.3) {
    ctx.save()
    ctx.beginPath()
    lightning.bolt.forEach(([bx, by], index) => {
      if (index === 0) ctx.moveTo(bx, by)
      else ctx.lineTo(bx, by)
    })
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.96 * intensity})`
    ctx.lineWidth = 1.8
    ctx.shadowColor = 'rgba(210, 225, 255, 0.98)'
    ctx.shadowBlur = 18
    ctx.stroke()
    ctx.restore()
  }
}

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const top = ctx.createLinearGradient(0, 0, 0, h)
  top.addColorStop(0, 'rgba(255, 255, 255, 0.07)')
  top.addColorStop(0.35, 'rgba(255, 255, 255, 0)')
  top.addColorStop(1, 'rgba(4, 12, 24, 0.16)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, w, h)
}

function createBolt(w: number, h: number): Array<[number, number]> {
  const points: Array<[number, number]> = []
  let x = w * (0.32 + Math.random() * 0.38)
  let y = 0
  points.push([x, y])
  const segments = 6
  for (let i = 0; i < segments; i += 1) {
    y += (h * 0.82) / segments
    x += (Math.random() - 0.5) * w * 0.14
    x = Math.max(w * 0.12, Math.min(w * 0.88, x))
    points.push([x, y])
  }
  return points
}

/**
 * Canvas-backed live weather backdrop: layered drifting clouds, falling rain /
 * snow with depth, a refined animated sun or crescent-moon night sky,
 * harmattan haze, fog banks and storm lightning. Falls back to the CSS
 * gradient only (canvas unsupported or zero-size), and draws a single still
 * frame when the user prefers reduced motion.
 */
export default function TourWeatherBackdrop({ condition, isDay = true }: TourWeatherBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const parent = canvas.parentElement
    if (!parent) return

    const initialRect = canvas.getBoundingClientRect()
    if (initialRect.width < 8 || initialRect.height < 8) return

    let ctx: CanvasRenderingContext2D | null
    try {
      ctx = canvas.getContext('2d')
    } catch {
      ctx = null
    }
    if (!ctx) return
    const context: CanvasRenderingContext2D = ctx

    const scene = weatherScene(condition, isDay)
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let width = 0
    let height = 0
    let raf = 0
    let last = 0
    let time = 0
    let running = true
    let visible = true

    const whiteClouds = createCloudSprite([255, 255, 255], [164, 190, 222])
    const softClouds = createCloudSprite([236, 244, 255], [128, 158, 194])
    const greyClouds = createCloudSprite([188, 204, 222], [78, 100, 130])
    const darkClouds = createCloudSprite([112, 128, 164], [22, 28, 52])

    let clouds: CloudLayer[] = []
    let drops: RainDrop[] = []
    let flakes: SnowFlake[] = []
    let stars: Star[] = []
    let motes: DustMote[] = []
    let lightning: LightningState = makeLightning(2.5 + Math.random() * 3.5)

    const random = (min: number, max: number) => min + Math.random() * (max - min)

    const buildScenery = () => {
      const scale = Math.max(0.8, Math.min(2.4, height / 180))
      const area = width * height
      clouds = []
      drops = []
      flakes = []
      stars = []
      motes = []

      const hasClouds =
        scene !== 'clear-day' && scene !== 'clear-night' && scene !== 'haze'

      if (hasClouds) {
        const cloudWidthBase = Math.max(120, Math.min(width * 0.72, Math.max(height * 1.15, 170)))
        let count = Math.max(2, Math.min(6, Math.round(width / 105)))
        let sprite: CloudSprite = whiteClouds
        let alphaRange: [number, number] = [0.38, 0.58]
        let speedRange: [number, number] = [7, 14]
        let yRange: [number, number] = [-height * 0.12, height * 0.36]
        let scaleRange: [number, number] = [0.62, 1.08]

        switch (scene) {
          case 'partly-day':
          case 'partly-night':
            count = Math.max(2, Math.min(3, Math.round(width / 150)))
            sprite = scene === 'partly-day' ? whiteClouds : softClouds
            alphaRange = scene === 'partly-day' ? [0.42, 0.58] : [0.24, 0.38]
            speedRange = [5, 11]
            yRange = [-height * 0.15, height * 0.4]
            scaleRange = [0.55, 0.95]
            break
          case 'cloudy':
            count = Math.max(3, Math.min(6, Math.round(width / 90)))
            sprite = greyClouds
            alphaRange = [0.46, 0.7]
            speedRange = [8, 16]
            break
          case 'fog':
            count = 3
            sprite = softClouds
            alphaRange = [0.2, 0.32]
            speedRange = [5, 10]
            scaleRange = [1.15, 1.55]
            yRange = [height * 0.08, height * 0.55]
            break
          case 'drizzle':
            count = Math.max(3, Math.min(5, Math.round(width / 110)))
            sprite = greyClouds
            alphaRange = [0.46, 0.68]
            speedRange = [7, 13]
            break
          case 'rain':
            count = Math.max(3, Math.min(6, Math.round(width / 95)))
            sprite = greyClouds
            alphaRange = [0.52, 0.74]
            speedRange = [9, 17]
            break
          case 'storm':
            count = Math.max(4, Math.min(6, Math.round(width / 85)))
            sprite = darkClouds
            alphaRange = [0.62, 0.86]
            speedRange = [11, 20]
            break
          case 'snow':
          case 'sleet':
            count = Math.max(3, Math.min(5, Math.round(width / 110)))
            sprite = softClouds
            alphaRange = [0.36, 0.56]
            speedRange = [6, 12]
            break
          case 'freezing-rain':
            count = 4
            sprite = greyClouds
            alphaRange = [0.5, 0.72]
            speedRange = [9, 15]
            break
          default:
            break
        }

        for (let i = 0; i < count; i += 1) {
          const cw = cloudWidthBase * random(scaleRange[0], scaleRange[1])
          const ch = cw * 0.48
          clouds.push({
            sprite,
            x: random(0, width + cw * 2),
            y: random(yRange[0], yRange[1]),
            width: cw,
            height: ch,
            speed: random(speedRange[0], speedRange[1]) * (i % 2 === 0 ? 1 : 0.75),
            alpha: random(alphaRange[0], alphaRange[1]),
          })
        }

        // Fill the tall expanded panel with a few high, faint clouds.
        if (
          height > 260 &&
          scene !== 'fog' &&
          scene !== 'partly-day' &&
          scene !== 'partly-night'
        ) {
          for (let i = 0; i < 2; i += 1) {
            const cw = cloudWidthBase * random(0.8, 1.2)
            clouds.push({
              sprite,
              x: random(0, width + cw * 2),
              y: random(height * 0.08, height * 0.28),
              width: cw,
              height: cw * 0.48,
              speed: random(5, 10),
              alpha: scene === 'storm' ? 0.42 : 0.24,
            })
          }
        }
      }

      if (RAIN_SCENES.includes(scene)) {
        const density =
          scene === 'drizzle'
            ? 2200
            : scene === 'storm'
              ? 390
              : scene === 'freezing-rain'
                ? 560
                : scene === 'sleet'
                  ? 1500
                  : 640
        const count = Math.max(12, Math.min(460, Math.round(area / density)))
        const baseLength =
          scene === 'drizzle'
            ? 7
            : scene === 'storm'
              ? 27
              : scene === 'freezing-rain'
                ? 21
                : scene === 'sleet'
                  ? 14
                  : 19
        const speedFactor =
          scene === 'drizzle' ? 0.52 : scene === 'storm' ? 1.2 : scene === 'sleet' ? 1.05 : 1
        const thicknessBase = scene === 'drizzle' ? 0.5 : 0.68
        const thicknessExtra = scene === 'storm' ? 0.95 : 0.6
        const alphaRange: [number, number] =
          scene === 'drizzle'
            ? [0.16, 0.32]
            : scene === 'storm'
              ? [0.3, 0.62]
              : scene === 'freezing-rain'
                ? [0.28, 0.56]
                : scene === 'sleet'
                  ? [0.24, 0.46]
                  : [0.22, 0.5]
        for (let i = 0; i < count; i += 1) {
          const depth = Math.random()
          drops.push({
            x: random(-40, width + 40),
            y: random(-height, height),
            length: random(baseLength * 0.55, baseLength * 1.35) * (0.7 + depth * 0.6),
            speed: random(360, 820) * scale * speedFactor * (0.72 + depth * 0.55),
            thickness: thicknessBase + depth * thicknessExtra,
            alpha: random(alphaRange[0], alphaRange[1]),
          })
        }
      }

      if (SNOW_SCENES.includes(scene)) {
        const density = scene === 'sleet' ? 4600 : 1900
        const count = Math.max(16, Math.min(180, Math.round(area / density)))
        const snowScale = Math.max(0.75, Math.min(2.4, height / 170))
        const maxRadius = scene === 'sleet' ? 1.5 : 2.4
        for (let i = 0; i < count; i += 1) {
          const depth = Math.random()
          flakes.push({
            x: random(0, width),
            y: random(0, height),
            radius: random(0.55, maxRadius) * (0.7 + depth * 0.7),
            speed:
              random(36, 105) *
              snowScale *
              (scene === 'sleet' ? 1.18 : 1) *
              (0.65 + depth * 0.6),
            drift: random(6, 22) * (0.6 + depth * 0.6),
            phase: random(0, Math.PI * 2),
            alpha: random(0.38, 0.9),
          })
        }
      }

      if (scene === 'clear-night' || scene === 'partly-night') {
        const density = scene === 'clear-night' ? 2600 : 4200
        const count = Math.max(10, Math.min(70, Math.round(area / density)))
        const maxY = scene === 'clear-night' ? 0.95 : 0.72
        for (let i = 0; i < count; i += 1) {
          const bright = Math.random() < 0.12
          stars.push({
            x: random(0, width),
            y: random(0, height * maxY),
            radius: bright ? random(1.1, 1.7) : random(0.45, 1.05),
            phase: random(0, Math.PI * 2),
            speed: random(0.5, 1.9),
            alpha: random(0.35, 0.9),
            bright,
          })
        }
      }

      if (scene === 'haze') {
        const count = Math.max(12, Math.min(42, Math.round(area / 2400)))
        for (let i = 0; i < count; i += 1) {
          motes.push({
            x: random(0, width),
            y: random(0, height),
            radius: random(0.5, 1.5),
            speed: random(3, 12),
            phase: random(0, Math.PI * 2),
            alpha: random(0.12, 0.32),
          })
        }
      }

      lightning = makeLightning(time + 2 + Math.random() * 3.5)
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const nextWidth = Math.max(1, Math.round(rect.width))
      const nextHeight = Math.max(1, Math.round(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = nextWidth
      height = nextHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      buildScenery()
      drawFrame()
    }

    const step = (dt: number) => {
      time += dt
      const scaleY = Math.max(0.8, Math.min(2.4, height / 180))
      if (drops.length) {
        const gust = Math.sin(time * 0.65) * 0.03 + Math.sin(time * 0.27 + 1.7) * 0.02
        const slant =
          scene === 'storm'
            ? -0.24 + gust
            : scene === 'rain' || scene === 'freezing-rain' || scene === 'sleet'
              ? -0.17 + gust
              : -0.1 + gust
        const dxRatio = Math.tan(slant)
        for (const drop of drops) {
          drop.y += drop.speed * dt
          drop.x += drop.speed * dt * dxRatio
          if (drop.y - drop.length > height) {
            drop.y = -random(10, 120)
            drop.x = random(-60, width + 120)
          }
          if (drop.x < -100) drop.x = width + random(0, 80)
          else if (drop.x > width + 140) drop.x = random(-80, 0)
        }
      }
      if (flakes.length) {
        for (const flake of flakes) {
          flake.y += flake.speed * dt
          flake.x += (Math.sin(time * 0.8 + flake.phase) * flake.drift + 6 * scaleY) * dt
          if (flake.y > height + 8) {
            flake.y = -8
            flake.x = random(0, width)
          }
          if (flake.x > width + 10) flake.x = -10
          if (flake.x < -10) flake.x = width + 10
        }
      }
      if (scene === 'storm' && !lightning.active && time >= lightning.next) {
        lightning.active = true
        lightning.start = time
        lightning.next = time + 4.5 + Math.random() * 6.5
        // Most strikes carry a visible bolt; the rest are sheet lightning.
        lightning.bolt = Math.random() < 0.68 ? createBolt(width, height) : null
      }
    }

    const drawFrame = () => {
      context.clearRect(0, 0, width, height)

      if (scene === 'clear-day' || scene === 'partly-day') {
        drawSun(context, width, height, time)
      }
      if (scene === 'clear-night' || scene === 'partly-night') {
        drawStars(context, stars, time)
        drawMoon(context, width, height, time)
      }
      if (scene === 'haze') {
        drawHaze(context, width, height, time, motes)
      }
      if (clouds.length) {
        drawClouds(context, clouds, time, width)
      }
      if (scene === 'fog') {
        drawFog(context, width, height, time)
      }
      if (drops.length) {
        drawRain(context, drops, scene, width, height, time)
      }
      if (flakes.length) {
        drawSnow(context, flakes)
      }
      if (scene === 'storm') {
        drawLightning(context, lightning, time, width, height)
      }

      // Edge scrim keeps the white widget copy readable over the live scene.
      const light =
        scene === 'clear-day' ||
        scene === 'clear-night' ||
        scene === 'partly-day' ||
        scene === 'partly-night'
      const scrim = context.createLinearGradient(0, 0, width, 0)
      scrim.addColorStop(0, light ? 'rgba(4, 14, 28, 0.12)' : 'rgba(4, 14, 28, 0.24)')
      scrim.addColorStop(0.55, light ? 'rgba(4, 14, 28, 0.02)' : 'rgba(4, 14, 28, 0.08)')
      scrim.addColorStop(1, light ? 'rgba(4, 14, 28, 0)' : 'rgba(4, 14, 28, 0.12)')
      context.fillStyle = scrim
      context.fillRect(0, 0, width, height)

      drawVignette(context, width, height)
    }

    const tick = (now: number) => {
      if (!running || !visible) return
      if (!last) last = now
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      step(dt)
      drawFrame()
      raf = requestAnimationFrame(tick)
    }

    const start = () => {
      if (reducedMotion || raf) return
      running = true
      last = 0
      raf = requestAnimationFrame(tick)
    }

    const stop = () => {
      running = false
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    resize()
    if (reducedMotion) {
      drawFrame()
    } else {
      start()
    }

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        resize()
        if (reducedMotion) drawFrame()
      })
      resizeObserver.observe(parent)
    } else {
      window.addEventListener('resize', resize)
    }

    let intersectionObserver: IntersectionObserver | null = null
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting)
        if (visible && !reducedMotion) {
          stop()
          start()
        } else if (!visible) {
          stop()
        }
      })
      intersectionObserver.observe(parent)
    }

    const onVisibility = () => {
      if (document.hidden) stop()
      else if (!reducedMotion) {
        stop()
        start()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stop()
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [condition, isDay])

  return <canvas ref={canvasRef} className="tour-weather__canvas" aria-hidden="true" />
}
