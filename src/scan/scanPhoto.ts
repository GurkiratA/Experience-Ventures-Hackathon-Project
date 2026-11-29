import type { BleedingPhoto, PhotoMeasure, PhotoPoint } from '@/domain'
import type { Point } from './homography'
import { type Reading, type ScanProblem, measureAtPhotoSize } from './measure'
import { biggerThanEgg, clotStepNearEdge, padStepNearEdge } from './steps'
import type { RgbaImage } from './vision'

/**
 * Browser side of photo measuring: decode her photo (or a bundled sample), shrink
 * it, measure it, and make the small JPEG that is shown and, if she chooses, sent.
 * Load this module with a dynamic import so the measuring code stays off every
 * other screen. Nothing leaves the phone here.
 */

/** Longest side of the photo she sees and may send. */
const PHOTO_SIDE = 720
/** The sent photo's data URL stays at or under this many characters (about 75 KB of JPEG). */
export const PHOTO_MAX_CHARS = 100_000

export type PhotoScan =
  | {
      /** unsure: too close to a step edge; the measure then holds the higher step and names the lower one. */
      status: 'measured' | 'unsure'
      measure: PhotoMeasure
      /** "Bigger than an egg" rather than "about the size of an egg". */
      biggerThanEgg: boolean
      /** The shrunk photo with the measured outlines, in its own pixels. */
      photo: BleedingPhoto
    }
  | { status: 'failed'; problem: ScanProblem; photo: BleedingPhoto }

/** Measure a photo file from the camera or the library, or a bundled sample by URL. */
export async function scanPhoto(source: Blob | string): Promise<PhotoScan> {
  const blob = typeof source === 'string' ? await fetchBlob(source) : source
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  try {
    const { result, scale } = measureAtPhotoSize(Math.max(bitmap.width, bitmap.height), (s) => pixels(bitmap, s))
    const shown = shrink(bitmap)
    // Measured outlines are in measuring pixels; the photo she sees is smaller.
    const k = shown.width / (bitmap.width * scale)
    const to = (p: Point): PhotoPoint => ({ x: Math.round(p.x * k * 10) / 10, y: Math.round(p.y * k * 10) / 10 })
    const photo: BleedingPhoto = { ...shown, outlines: [] }
    if (result.status === 'failed') return { status: 'failed', problem: result.problem, photo }
    photo.outlines = outlinesOf(result.reading).map((o) => o.map(to))
    if (result.reading.kind === 'clot') photo.widthLine = [to(result.reading.widthLine[0]), to(result.reading.widthLine[1])]
    return {
      status: result.status,
      measure: toMeasure(result.reading, result.status === 'unsure'),
      biggerThanEgg: result.reading.kind === 'clot' && biggerThanEgg(result.reading.longestMm),
      photo,
    }
  } finally {
    bitmap.close()
  }
}

async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`scan.scanPhoto: could not load sample photo ${url} (HTTP ${res.status})`)
  return res.blob()
}

function canvasFor(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function pixels(bitmap: ImageBitmap, scale: number): RgbaImage {
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvasFor(w, h).getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('scan.scanPhoto: this browser has no 2D canvas')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h)
  return { width: w, height: h, data: data.data }
}

/** The photo she sees and may send: at most PHOTO_SIDE px, at most PHOTO_MAX_CHARS as a data URL. */
function shrink(bitmap: ImageBitmap): { dataUrl: string; width: number; height: number } {
  let side = PHOTO_SIDE
  for (;;) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const canvas = canvasFor(w, h)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('scan.scanPhoto: this browser has no 2D canvas')
    ctx.drawImage(bitmap, 0, 0, w, h)
    for (const q of [0.72, 0.6, 0.48]) {
      const dataUrl = canvas.toDataURL('image/jpeg', q)
      if (dataUrl.length <= PHOTO_MAX_CHARS) return { dataUrl, width: w, height: h }
    }
    side = Math.round(side * 0.75)
  }
}

function outlinesOf(r: Reading): Point[][] {
  return r.kind === 'clot' ? [r.outline] : [r.padOutline, ...r.stainOutlines]
}

/** What she is shown and her nurse gets. Too close to call, it is the higher step, naming the lower one (steps.ts, team draft). */
export function toMeasure(r: Reading, unsure: boolean): PhotoMeasure {
  if (r.kind === 'clot') {
    const near = unsure ? clotStepNearEdge(r.longestMm) : undefined
    return {
      kind: 'clot',
      size: near?.shown ?? r.step,
      longestMm: Math.round(r.longestMm * 10) / 10,
      outlineMm: r.outlineMm.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })),
      ...(near && { closeTo: near.closeTo }),
    }
  }
  const near = unsure ? padStepNearEdge(r.share) : undefined
  return { kind: 'pad', fill: near?.shown ?? r.fill, share: Math.round(r.share * 1000) / 1000, ...(near && { closeTo: near.closeTo }) }
}
