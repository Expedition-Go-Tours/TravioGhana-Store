import type { jsPDF } from 'jspdf'
import type { TourDetailData } from '../../hooks/useExpeditionTours'
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../support'
import {
  buildTourItineraryPdfModel,
  type ItineraryPdfModel,
  type ItineraryPdfNode,
  type ItineraryPdfStats,
  type ItineraryPdfStop,
} from './tourItineraryModel'
import dmSansRegularUrl from '../../assets/fonts/pdf/DMSans-Regular.ttf?url'
import dmSansBoldUrl from '../../assets/fonts/pdf/DMSans-Bold.ttf?url'
import manropeBoldUrl from '../../assets/fonts/pdf/Manrope-Bold.ttf?url'
import wordmarkUrl from '../../assets/pdf/travio-ghana-wordmark.png?url'

/* A4 portrait. All drawing helpers use millimetres. */
const PAGE_W = 210
const PAGE_H = 297
const MX = 16
const MT = 16
const CW = PAGE_W - MX * 2
const CONTENT_BOTTOM = PAGE_H - 24

type Rgb = readonly [number, number, number]

const GREEN: Rgb = [23, 146, 55]
const DEEP: Rgb = [15, 61, 46]
const GOLD: Rgb = [224, 168, 0]
const INK: Rgb = [15, 23, 42]
const MUTED: Rgb = [100, 116, 139]
const RULE: Rgb = [226, 232, 240]
const TINT: Rgb = [241, 248, 244]
const WHITE: Rgb = [255, 255, 255]
const RED: Rgb = [220, 38, 38]
const ON_DARK: Rgb = [214, 232, 220]

export interface ItineraryPdfAssets {
  dmSansRegular: string
  dmSansBold: string
  manropeBold: string
  logoDataUrl: string
}

let assetsPromise: Promise<ItineraryPdfAssets> | null = null

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunk = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

async function fetchBase64(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load PDF asset (${response.status}): ${url}`)
  return arrayBufferToBase64(await response.arrayBuffer())
}

/** Fonts + wordmark are fetched once and reused for every download. */
export function loadItineraryPdfAssets(): Promise<ItineraryPdfAssets> {
  if (!assetsPromise) {
    assetsPromise = Promise.all([
      fetchBase64(dmSansRegularUrl),
      fetchBase64(dmSansBoldUrl),
      fetchBase64(manropeBoldUrl),
      fetchBase64(wordmarkUrl),
    ])
      .then(([dmSansRegular, dmSansBold, manropeBold, logo]) => ({
        dmSansRegular,
        dmSansBold,
        manropeBold,
        logoDataUrl: `data:image/png;base64,${logo}`,
      }))
      .catch((error) => {
        // A transient network failure should not poison every later attempt.
        assetsPromise = null
        throw error
      })
  }
  return assetsPromise
}

function setText(
  doc: jsPDF,
  family: 'DMSans' | 'Manrope',
  style: 'normal' | 'bold',
  size: number,
  color: Rgb,
): void {
  doc.setFont(family, style)
  doc.setFontSize(size)
  doc.setTextColor(...color)
}

function wrap(doc: jsPDF, text: string, width: number): string[] {
  if (!text) return []
  return doc.splitTextToSize(text, width) as string[]
}

function registerFonts(doc: jsPDF, assets: ItineraryPdfAssets): void {
  doc.addFileToVFS('DMSans-Regular.ttf', assets.dmSansRegular)
  doc.addFont('DMSans-Regular.ttf', 'DMSans', 'normal')
  doc.addFileToVFS('DMSans-Bold.ttf', assets.dmSansBold)
  doc.addFont('DMSans-Bold.ttf', 'DMSans', 'bold')
  doc.addFileToVFS('Manrope-Bold.ttf', assets.manropeBold)
  doc.addFont('Manrope-Bold.ttf', 'Manrope', 'bold')
  doc.setFont('DMSans', 'normal')
}

function drawHeader(doc: jsPDF, assets: ItineraryPdfAssets): void {
  doc.addImage(assets.logoDataUrl, 'PNG', MX, 12, 52, (52 * 256) / 768)

  setText(doc, 'DMSans', 'bold', 8, GREEN)
  doc.setCharSpace(0.55)
  doc.text('TOUR ITINERARY', PAGE_W - MX, 18, { align: 'right' })
  doc.setCharSpace(0)

  setText(doc, 'DMSans', 'normal', 8, MUTED)
  doc.text('travioghana.com', PAGE_W - MX, 23, { align: 'right' })

  doc.setDrawColor(...GOLD)
  doc.setLineWidth(0.8)
  doc.line(MX, 35, PAGE_W - MX, 35)
}

function drawChips(doc: jsPDF, items: string[], startY: number): number {
  if (items.length === 0) return startY
  const height = 7
  const gap = 2
  const padX = 3
  let x = MX
  let y = startY

  setText(doc, 'DMSans', 'bold', 8, GREEN)
  for (const item of items) {
    const width = doc.getTextWidth(item) + padX * 2
    if (x + width > PAGE_W - MX) {
      x = MX
      y += height + gap
    }
    doc.setFillColor(...TINT)
    doc.roundedRect(x, y, width, height, 3.5, 3.5, 'F')
    doc.setTextColor(...GREEN)
    doc.text(item, x + padX, y + 4.8)
    x += width + gap
  }
  return y + height + 5
}

function drawSummary(doc: jsPDF, model: ItineraryPdfModel, startY: number): number {
  const items = model.summary.slice(0, 4)
  if (items.length === 0) return startY

  const gap = 6
  const colW = (CW - gap) / 2
  const rows = Math.ceil(items.length / 2)
  const rowH = 17
  const cardH = rows * rowH + 5
  const y = startY

  doc.setFillColor(...TINT)
  doc.roundedRect(MX, y, CW, cardH, 3, 3, 'F')

  items.forEach((item, index) => {
    const col = index % 2
    const row = Math.floor(index / 2)
    const x = MX + 6 + col * (colW + gap)
    const yy = y + 6 + row * rowH

    setText(doc, 'DMSans', 'bold', 6.8, MUTED)
    doc.setCharSpace(0.35)
    doc.text(item.label.toUpperCase(), x, yy)
    doc.setCharSpace(0)

    setText(doc, 'DMSans', 'normal', 9, INK)
    const lines = wrap(doc, item.value, colW - 10).slice(0, 2)
    lines.forEach((line, lineIndex) => doc.text(line, x, yy + 4.7 + lineIndex * 4.1))
  })

  return y + cardH + 6
}

function sectionTitle(doc: jsPDF, label: string, y: number): number {
  setText(doc, 'Manrope', 'bold', 11.5, DEEP)
  doc.text(label.toUpperCase(), MX, y)
  const width = Math.min(doc.getTextWidth(label.toUpperCase()) + 4, 40)
  doc.setDrawColor(...GOLD)
  doc.setLineWidth(0.7)
  doc.line(MX, y + 2.1, MX + width, y + 2.1)
  return y + 7.5
}

function drawCheck(doc: jsPDF, x: number, y: number): void {
  doc.setDrawColor(...GREEN)
  doc.setLineWidth(0.5)
  doc.line(x, y - 0.5, x + 1.2, y + 0.7)
  doc.line(x + 1.2, y + 0.7, x + 3.4, y - 2.2)
}

function drawCross(doc: jsPDF, x: number, y: number): void {
  doc.setDrawColor(...RED)
  doc.setLineWidth(0.5)
  doc.line(x, y - 2, x + 2.8, y + 0.6)
  doc.line(x + 2.8, y - 2, x, y + 0.6)
}

function drawHighlights(doc: jsPDF, model: ItineraryPdfModel, startY: number): number {
  if (model.highlights.length === 0) return startY
  let y = startY
  if (y + 20 > CONTENT_BOTTOM) {
    doc.addPage()
    y = MT
  }
  y = sectionTitle(doc, 'Highlights', y)

  for (const highlight of model.highlights) {
    setText(doc, 'DMSans', 'normal', 9.2, INK)
    const lines = wrap(doc, highlight, CW - 8)
    if (y + lines.length * 4.5 > CONTENT_BOTTOM) {
      doc.addPage()
      y = MT
    }
    drawCheck(doc, MX + 1, y)
    lines.forEach((line, index) => doc.text(line, MX + 7, y + index * 4.5))
    y += lines.length * 4.5 + 1.2
  }
  return y + 4
}

function drawNode(doc: jsPDF, node: ItineraryPdfNode, startY: number, kind: 'start' | 'end'): number {
  setText(doc, 'DMSans', 'normal', 8.6, MUTED)
  const lines = node.lines.flatMap((line) => wrap(doc, line, CW - 20)).slice(0, 5)
  const noteLines = node.note ? wrap(doc, node.note, CW - 20).slice(0, 2) : []
  const height = 8 + lines.length * 4 + noteLines.length * 4
  let y = startY
  if (y + height > CONTENT_BOTTOM) {
    doc.addPage()
    y = MT + 2
  }

  doc.setFillColor(...(kind === 'start' ? GREEN : DEEP))
  doc.circle(MX + 5, y + 1, 3, 'F')
  doc.setFillColor(...WHITE)
  doc.circle(MX + 5, y + 1, 1, 'F')

  setText(doc, 'DMSans', 'bold', 9, INK)
  doc.text(node.title, MX + 12, y + 2.4)

  let yy = y + 7
  setText(doc, 'DMSans', 'normal', 8.5, MUTED)
  for (const line of lines) {
    doc.text(line, MX + 12, yy)
    yy += 4
  }
  if (noteLines.length > 0) {
    setText(doc, 'DMSans', 'normal', 8, MUTED)
    for (const line of noteLines) {
      doc.text(line, MX + 12, yy)
      yy += 3.8
    }
  }
  return yy + 3
}

function drawStop(doc: jsPDF, stop: ItineraryPdfStop, startY: number): number {
  const contentX = MX + 12
  const contentW = CW - 12

  setText(doc, 'Manrope', 'bold', 10.5, INK)
  const titleLines = wrap(doc, stop.title, contentW)

  setText(doc, 'DMSans', 'normal', 8.3, MUTED)
  const locationLines = stop.location ? wrap(doc, stop.location, contentW) : []

  setText(doc, 'DMSans', 'bold', 7.8, GREEN)
  const metaLines = stop.meta.length > 0 ? wrap(doc, stop.meta.join('   ·   '), contentW) : []

  setText(doc, 'DMSans', 'normal', 9, INK)
  const descriptionLines = stop.description ? wrap(doc, stop.description, contentW) : []

  const headHeight = titleLines.length * 5 + locationLines.length * 3.8 + metaLines.length * 3.9 + 3
  let y = startY
  if (y + headHeight + Math.min(descriptionLines.length, 2) * 4.5 > CONTENT_BOTTOM) {
    doc.addPage()
    y = MT + 2
  }
  const blockTop = y
  const pageAtStart = doc.getCurrentPageInfo().pageNumber

  doc.setFillColor(...GREEN)
  doc.circle(MX + 4, y + 1, 3.6, 'F')
  setText(doc, 'DMSans', 'bold', 8, WHITE)
  doc.text(stop.number, MX + 4, y + 2.3, { align: 'center' })

  let yy = y + 3
  setText(doc, 'Manrope', 'bold', 10.5, INK)
  for (const line of titleLines) {
    doc.text(line, contentX, yy)
    yy += 5
  }
  if (locationLines.length > 0) {
    setText(doc, 'DMSans', 'normal', 8.3, MUTED)
    for (const line of locationLines) {
      doc.text(line, contentX, yy)
      yy += 3.8
    }
  }
  if (metaLines.length > 0) {
    setText(doc, 'DMSans', 'bold', 7.8, GREEN)
    for (const line of metaLines) {
      doc.text(line, contentX, yy)
      yy += 3.9
    }
    yy += 0.6
  }
  if (descriptionLines.length > 0) {
    setText(doc, 'DMSans', 'normal', 9, INK)
    descriptionLines.forEach((line, index) => {
      if (yy > CONTENT_BOTTOM - 2) {
        doc.addPage()
        yy = MT + 4
        setText(doc, 'DMSans', 'normal', 7.4, MUTED)
        doc.text(`${stop.title} (continued)`, contentX, yy)
        yy += 5
        setText(doc, 'DMSans', 'normal', 9, INK)
        void index
      }
      doc.text(line, contentX, yy)
      yy += 4.5
    })
  }

  doc.setDrawColor(...RULE)
  doc.setLineWidth(0.3)
  if (doc.getCurrentPageInfo().pageNumber === pageAtStart) {
    doc.line(MX + 4, blockTop + 5, MX + 4, Math.max(blockTop + 6, yy - 3))
  }
  doc.setLineWidth(0.2)
  doc.line(contentX, yy + 1.2, PAGE_W - MX, yy + 1.2)
  return yy + 6
}

function drawDayLogistics(doc: jsPDF, lines: string[], startY: number): number {
  if (lines.length === 0) return startY
  let y = startY
  setText(doc, 'DMSans', 'bold', 8, GREEN)
  for (const line of lines) {
    const wrapped = wrap(doc, line, CW - 8)
    if (y + wrapped.length * 4 > CONTENT_BOTTOM) {
      doc.addPage()
      y = MT
    }
    wrapped.forEach((part) => {
      doc.text(part, MX + 4, y)
      y += 4
    })
  }
  return y + 2
}

function drawItinerary(doc: jsPDF, model: ItineraryPdfModel, startY: number): number {
  let y = startY
  if (y + 25 > CONTENT_BOTTOM) {
    doc.addPage()
    y = MT
  }
  y = sectionTitle(doc, 'Your itinerary', y)

  model.days.forEach((day, index) => {
    if (model.isMultiDay) {
      // Keep the day band and its first stop together, but let short days flow
      // on from the previous page instead of forcing a break and leaving most
      // of the sheet blank.
      if (y + 40 > CONTENT_BOTTOM) {
        doc.addPage()
        y = MT
      }
      doc.setFillColor(...DEEP)
      doc.roundedRect(MX, y, CW, 9, 2, 2, 'F')
      setText(doc, 'Manrope', 'bold', 10.5, WHITE)
      doc.text(`Day ${day.day}`, MX + 5, y + 6.2)
      y += 13
    }

    y = drawDayLogistics(doc, day.logistics, y)
    if (index === 0 && model.start) y = drawNode(doc, model.start, y, 'start')
    for (const stop of day.stops) y = drawStop(doc, stop, y)
    if (index === model.days.length - 1 && model.end) y = drawNode(doc, model.end, y, 'end')
  })

  return y
}

function drawIncludes(doc: jsPDF, model: ItineraryPdfModel, startY: number): number {
  if (model.included.length === 0 && model.excluded.length === 0) return startY

  const gap = 6
  const colW = (CW - gap) / 2
  const textW = colW - 7

  setText(doc, 'DMSans', 'normal', 8.8, INK)
  const included = model.included.map((item) => wrap(doc, item, textW))
  const excluded = model.excluded.map((item) => wrap(doc, item, textW))
  const columnHeight = (items: string[][]) =>
    items.reduce((total, lines) => total + lines.length * 4.2 + 1.3, 0)
  const contentHeight = Math.max(columnHeight(included), columnHeight(excluded))
  let y = startY
  if (y + 10 + contentHeight > CONTENT_BOTTOM) {
    doc.addPage()
    y = MT
  }

  y = sectionTitle(doc, "What's included", y)
  setText(doc, 'DMSans', 'bold', 8.5, GREEN)
  doc.text('INCLUDED', MX, y)
  setText(doc, 'DMSans', 'bold', 8.5, RED)
  doc.text('NOT INCLUDED', MX + colW + gap, y)
  y += 5

  const drawColumn = (items: string[][], x: number, positive: boolean) => {
    let yy = y
    for (const lines of items) {
      if (yy > CONTENT_BOTTOM) break
      if (positive) drawCheck(doc, x + 1, yy)
      else drawCross(doc, x + 1, yy)
      setText(doc, 'DMSans', 'normal', 8.8, INK)
      lines.forEach((line) => {
        doc.text(line, x + 6, yy)
        yy += 4.2
      })
      yy += 1.3
    }
  }

  drawColumn(included, MX, true)
  drawColumn(excluded, MX + colW + gap, false)
  return y + contentHeight + 4
}

function drawCta(doc: jsPDF, model: ItineraryPdfModel, startY: number): number {
  if (!model.bookingUrl) return startY
  let y = startY
  if (y + 24 > CONTENT_BOTTOM) {
    doc.addPage()
    y = MT
  }

  doc.setFillColor(...DEEP)
  doc.roundedRect(MX, y, CW, 18, 3, 3, 'F')
  setText(doc, 'Manrope', 'bold', 10, WHITE)
  doc.text('Ready to experience it?', MX + 5, y + 6.5)
  setText(doc, 'DMSans', 'normal', 8.5, ON_DARK)
  doc.text(model.priceLabel || 'Book online at travioghana.com', MX + 5, y + 12)
  setText(doc, 'DMSans', 'bold', 8.5, WHITE)
  doc.textWithLink('Book at travioghana.com →', PAGE_W - MX - 5, y + 9.5, {
    align: 'right',
    url: model.bookingUrl,
  })
  return y + 22
}

function drawFooters(doc: jsPDF): void {
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    const y = PAGE_H - 14
    doc.setDrawColor(...RULE)
    doc.setLineWidth(0.3)
    doc.line(MX, y - 4, PAGE_W - MX, y - 4)
    setText(doc, 'DMSans', 'normal', 7.3, MUTED)
    doc.text('Travio Ghana · www.travioghana.com', MX, y)
    const phone = SUPPORT_PHONE.replace(/(\+\d{3})(\d{2})(\d{3})(\d{4})$/, '$1 $2 $3 $4')
    doc.text(`${SUPPORT_EMAIL} · ${phone}`, MX, y + 3.6)
    doc.text(`Page ${page} of ${pages}`, PAGE_W - MX, y, { align: 'right' })
  }
}

/** Draw the complete itinerary document into an existing jsPDF instance. */
export function renderItineraryPdf(doc: jsPDF, model: ItineraryPdfModel, assets: ItineraryPdfAssets): void {
  registerFonts(doc, assets)

  drawHeader(doc, assets)
  let y = 44

  setText(doc, 'Manrope', 'bold', 19, INK)
  const titleLines = wrap(doc, model.title, CW).slice(0, 3)
  titleLines.forEach((line) => {
    doc.text(line, MX, y)
    y += 7.4
  })

  if (model.intro) {
    y += 1
    setText(doc, 'DMSans', 'normal', 9.4, MUTED)
    const introLines = wrap(doc, model.intro, CW).slice(0, 4)
    introLines.forEach((line) => {
      doc.text(line, MX, y)
      y += 4.6
    })
  }
  y += 3

  y = drawChips(doc, model.meta, y)
  y = drawSummary(doc, model, y)
  y = drawHighlights(doc, model, y)
  y = drawItinerary(doc, model, y)
  y = drawIncludes(doc, model, y)
  y = drawCta(doc, model, y)

  drawFooters(doc)
}

export function itineraryPdfFilename(title: string): string {
  const safe = title
    .replace(/[\\/:*?"<>|\n\r\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  return `Travio Ghana - ${safe || 'Tour'} - Itinerary.pdf`
}

/**
 * Builds the branded itinerary PDF and saves it as a direct download.
 * `jspdf` and the font/logo assets are loaded on demand, so the tour page's
 * initial bundle is unaffected.
 */
export async function downloadTourItineraryPdf(
  tour: TourDetailData,
  stats: ItineraryPdfStats = {},
): Promise<void> {
  const model = buildTourItineraryPdfModel(tour, stats)
  const [{ jsPDF }, assets] = await Promise.all([import('jspdf'), loadItineraryPdfAssets()])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  renderItineraryPdf(doc, model, assets)
  doc.setProperties({
    title: `${model.title} — Tour itinerary`,
    subject: 'Travio Ghana tour itinerary',
    author: 'Travio Ghana',
    creator: 'Travio Ghana',
    keywords: 'Travio Ghana, tour, itinerary',
  })
  doc.save(itineraryPdfFilename(model.title))
}
