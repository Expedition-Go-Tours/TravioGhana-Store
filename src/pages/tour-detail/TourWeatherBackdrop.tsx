import { useEffect, useRef } from 'react'

interface TourWeatherBackdropProps {
  condition: string
  isDay?: boolean
}

type WeatherKind = 'rain' | 'drizzle' | 'storm' | 'snow' | 'clear' | 'partly' | 'cloudy' | 'fog' | 'freezing'

function weatherKind(condition: string): WeatherKind {
  switch (String(condition || '').toLowerCase()) {
    case 'rain':
      return 'rain'
    case 'drizzle':
      return 'drizzle'
    case 'thunderstorm':
      return 'storm'
    case 'snow':
    case 'sleet':
      return 'snow'
    case 'fog':
      return 'fog'
    case 'freezing_rain':
      return 'freezing'
    case 'cloudy':
    case 'haze':
    case 'patchy_rain':
      return 'cloudy'
    case 'partly_cloudy':
      return 'partly'
    case 'clear':
    default:
      return 'clear'
  }
}

interface CloudSprite {
  canvas: HTMLCanvasElement
  width: number
  height: number
}

function createCloudSprite(rgb: [number, number, number]): CloudSprite {
  const width = 360
  const height = 180
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return { canvas, width, height }
  const blobs = [
    { x: 95, y: 112, rx: 92, ry: 42, a: 0.85 },
    { x: 152, y: 84, rx: 78, ry: 54, a: 0.95 },
    { x: 220, y: 102, rx: 88, ry: 44, a: 0.88 },
    { x: 135, y: 124, rx: 115, ry: 30, a: 0.72 },
    { x: 258, y: 120, rx: 62, ry: 28, a: 0.68 },
    { x: 60, y: 126, rx: 54, ry: 24, a: 0.6 },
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

interface LightningState {
  active: boolean
  start: number
  next: number
  bolt: Array<[number, number]> | null
}

function makeLightning(next: number): LightningState {
  return { active: false, start: 0, next, bolt: null }
}

function drawSun(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const cx = w * 0.78
  const cy = h * 0.16
  const maxDim = Math.max(w, h)
  const pulse = 1 + Math.sin(time * 0.75) * 0.05
  const rank = [0.9, 0.72, 0.56]
  const radius = maxDim * rank[0] * pulse

  const outer = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
  outer.addColorStop(0, 'rgba(255,250,226,0.95)')
  outer.addColorStop(0.1, 'rgba(255,241,188,0.8)')
  outer.addColorStop(0.28, 'rgba(255,224,132,0.32)')
  outer.addColorStop(0.6, 'rgba(255,208,95,0.1)')
  outer.addColorStop(1, 'rgba(255,208,95,0)')
  ctx.fillStyle = outer
  ctx.fillRect(0, 0, w, h)

  // Soft rotating halo rings for depth.
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(time * 0.025)
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath()
    ctx.arc(0, 0, radius * (0.22 + i * 0.13), 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255, 246, 214, ${0.06 - i * 0.015})`
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  clouds: CloudLayer[],
  time: number,
  w: number,
) {
  for (const cloud of clouds) {
    const span = w + cloud.width * 1.4
    let x = (cloud.x + time * cloud.speed) % span
    if (x < -cloud.width) x += span
    const drawX = x - cloud.width * 0.5
    ctx.save()
    ctx.globalAlpha = cloud.alpha
    ctx.drawImage(cloud.sprite.canvas, drawX, cloud.y, cloud.width, cloud.height)
    ctx.restore()
  }
}

function drawRain(
  ctx: CanvasRenderingContext2D,
  drops: RainDrop[],
  kind: WeatherKind,
  w: number,
  h: number,
  time: number,
) {
  const gust = Math.sin(time * 0.65) * 0.03 + Math.sin(time * 0.27 + 1.7) * 0.02
  const slant = kind === 'storm' ? -0.24 + gust : kind === 'rain' || kind === 'freezing' ? -0.17 + gust : -0.1 + gust
  ctx.save()
  ctx.lineCap = 'round'
  for (const drop of drops) {
    const dx = Math.tan(slant) * drop.length
    ctx.beginPath()
    ctx.moveTo(drop.x, drop.y)
    ctx.lineTo(drop.x - dx, drop.y + drop.length)
    ctx.strokeStyle =
      kind === 'storm'
        ? `rgba(214, 232, 255, ${drop.alpha})`
        : kind === 'freezing'
          ? `rgba(226, 242, 255, ${drop.alpha})`
          : `rgba(206, 228, 250, ${drop.alpha})`
    ctx.lineWidth = drop.thickness
    ctx.stroke()
  }
  ctx.restore()

  // Low mist / spray near the bottom gives the falling rain a sense of depth.
  if (kind === 'rain' || kind === 'storm' || kind === 'freezing') {
    const mist = ctx.createLinearGradient(0, h * 0.55, 0, h)
    mist.addColorStop(0, 'rgba(210, 228, 245, 0)')
    mist.addColorStop(1, kind === 'storm' ? 'rgba(190, 210, 235, 0.16)' : 'rgba(210, 228, 245, 0.1)')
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

  // Sky flash
  const flash = ctx.createLinearGradient(0, 0, 0, h)
  flash.addColorStop(0, `rgba(232, 238, 255, ${0.52 * intensity})`)
  flash.addColorStop(0.42, `rgba(198, 216, 255, ${0.24 * intensity})`)
  flash.addColorStop(1, 'rgba(196, 214, 255, 0)')
  ctx.fillStyle = flash
  ctx.fillRect(0, 0, w, h)

  // Occasional bolt silhouette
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
  top.addColorStop(0, 'rgba(255, 255, 255, 0.08)')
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
 * snow with depth, pulsing sun glow and storm lightning. Falls back to the CSS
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

    const kind = weatherKind(condition)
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

    const whiteClouds = createCloudSprite([255, 255, 255])
    const greyClouds = createCloudSprite([170, 190, 214])
    const darkClouds = createCloudSprite([34, 46, 72])

    let clouds: CloudLayer[] = []
    let drops: RainDrop[] = []
    let flakes: SnowFlake[] = []
    let lightning: LightningState = makeLightning(2.5 + Math.random() * 3.5)

    const random = (min: number, max: number) => min + Math.random() * (max - min)

    const buildScenery = () => {
      const scale = Math.max(0.8, Math.min(2.4, height / 180))
      const area = width * height
      clouds = []
      drops = []
      flakes = []

      const rainKinds: WeatherKind[] = ['rain', 'drizzle', 'storm', 'freezing']
      const hasRain = rainKinds.includes(kind)
      const hasClouds = kind !== 'clear'

      if (hasClouds) {
        const cloudWidthBase = Math.max(150, Math.min(width * 0.82, Math.max(height * 1.45, 210)))
        const cloudCount = kind === 'fog' ? 4 : Math.max(2, Math.min(6, Math.round(width / 110)))
        for (let i = 0; i < cloudCount; i += 1) {
          const isDark = kind === 'storm' || kind === 'rain' || kind === 'freezing'
          const sprite = kind === 'storm' ? darkClouds : isDark ? greyClouds : whiteClouds
          const layerScale = kind === 'fog' ? 1.5 : random(0.62, 1.12)
          const cw = cloudWidthBase * layerScale
          const ch = cw * 0.5
          const yBase = kind === 'fog'
            ? random(height * 0.15, height * 0.68)
            : random(-height * 0.08, height * 0.34)
          const speed = (kind === 'fog' ? random(10, 18) : random(9, 19)) * (i % 2 === 0 ? 1 : 0.72)
          const alpha = kind === 'storm'
            ? random(0.55, 0.8)
            : kind === 'partly'
              ? random(0.36, 0.55)
              : kind === 'cloudy' || kind === 'fog'
                ? random(0.42, 0.64)
                : kind === 'snow'
                  ? random(0.32, 0.5)
                  : random(0.38, 0.58)
          clouds.push({
            sprite,
            x: random(0, width + cw),
            y: yBase,
            width: cw,
            height: ch,
            speed,
            alpha,
          })
        }
        // Fill the sky on the large expanded panel with higher drifting clouds.
        if (height > 260 && kind !== 'fog') {
          for (let i = 0; i < 2; i += 1) {
            const cw = cloudWidthBase * random(0.8, 1.2)
            clouds.push({
              sprite: kind === 'storm' ? darkClouds : kind === 'rain' || kind === 'freezing' ? greyClouds : whiteClouds,
              x: random(0, width + cw),
              y: random(height * 0.08, height * 0.28),
              width: cw,
              height: cw * 0.5,
              speed: random(5, 10),
              alpha: kind === 'storm' ? 0.45 : 0.26,
            })
          }
        }
      }

      if (hasRain) {
        const density =
          kind === 'drizzle'
            ? 2300
            : kind === 'storm'
              ? 420
              : kind === 'freezing'
                ? 560
                : 700
        const count = Math.max(12, Math.min(460, Math.round(area / density)))
        for (let i = 0; i < count; i += 1) {
          const depth = Math.random()
          const baseLength = kind === 'drizzle' ? 8 : kind === 'storm' ? 26 : 20
          drops.push({
            x: random(-40, width + 40),
            y: random(-height, height),
            length: random(baseLength * 0.55, baseLength * 1.35) * (0.7 + depth * 0.6),
            speed:
              random(360, 820) *
              scale *
              (kind === 'drizzle' ? 0.55 : kind === 'storm' ? 1.18 : 1) *
              (0.72 + depth * 0.55),
            thickness:
              (kind === 'drizzle' ? 0.55 : 0.7) +
              depth * (kind === 'storm' ? 0.95 : 0.65),
            alpha:
              kind === 'drizzle'
                ? random(0.18, 0.36)
                : kind === 'storm'
                  ? random(0.3, 0.66)
                  : random(0.22, 0.52),
          })
        }
      }

      if (kind === 'snow') {
        const count = Math.max(20, Math.min(170, Math.round(area / 3400)))
        const snowScale = Math.max(0.75, Math.min(2.4, height / 170))
        for (let i = 0; i < count; i += 1) {
          const depth = Math.random()
          flakes.push({
            x: random(0, width),
            y: random(0, height),
            radius: random(0.7, 2.4) * (0.7 + depth * 0.7),
            speed: random(34, 112) * snowScale * (0.65 + depth * 0.6),
            drift: random(8, 24) * (0.6 + depth * 0.6),
            phase: random(0, Math.PI * 2),
            alpha: random(0.4, 0.92),
          })
        }
      }

      lightning = makeLightning(time + 4 + Math.random() * 5)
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
      if (clouds.length) {
        // Positions are computed from time + speed in drawClouds; no state update needed.
      }
      if (drops.length) {
        const gust = Math.sin(time * 0.65) * 0.03 + Math.sin(time * 0.27 + 1.7) * 0.02
        const slant = kind === 'storm' ? -0.24 + gust : kind === 'rain' || kind === 'freezing' ? -0.17 + gust : -0.1 + gust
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
          flake.x +=
            (Math.sin(time * 0.8 + flake.phase) * flake.drift + 6 * scaleY) * dt
          if (flake.y > height + 8) {
            flake.y = -8
            flake.x = random(0, width)
          }
          if (flake.x > width + 10) flake.x = -10
          if (flake.x < -10) flake.x = width + 10
        }
      }
      if (kind === 'storm') {
        if (!lightning.active && time >= lightning.next) {
          lightning.active = true
          lightning.start = time
          lightning.next = time + 4.5 + Math.random() * 6.5
          // Most strikes carry a visible bolt; the rest are sheet lightning.
          lightning.bolt = Math.random() < 0.68 ? createBolt(width, height) : null
        }
      }
    }

    const drawFrame = () => {
      context.clearRect(0, 0, width, height)

      if (kind === 'clear' || kind === 'partly') {
        drawSun(context, width, height, time)
      }
      if (clouds.length) {
        drawClouds(context, clouds, time, width)
      }
      if (drops.length) {
        drawRain(context, drops, kind, width, height, time)
      }
      if (flakes.length) {
        drawSnow(context, flakes)
      }
      if (kind === 'storm') {
        drawLightning(context, lightning, time, width, height)
      }

      // Subtle edge scrim keeps the white widget copy readable while the live
      // weather moves behind it.
      const heavy = kind === 'rain' || kind === 'storm' || kind === 'cloudy' || kind === 'drizzle' || kind === 'freezing' || kind === 'fog' || kind === 'snow'
      const scrim = context.createLinearGradient(0, 0, width, 0)
      scrim.addColorStop(0, heavy ? 'rgba(4, 14, 28, 0.26)' : 'rgba(4, 14, 28, 0.10)')
      scrim.addColorStop(0.55, heavy ? 'rgba(4, 14, 28, 0.08)' : 'rgba(4, 14, 28, 0.02)')
      scrim.addColorStop(1, heavy ? 'rgba(4, 14, 28, 0.14)' : 'rgba(4, 14, 28, 0)')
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
