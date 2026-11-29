import { CARD_MM, SCAN_MARK } from './cardGeometry'
import { type Homography, type Point, applyHomography, invertHomography, jacobian, solveHomography } from './homography'
import { type RgbaImage, adaptiveDark, integral, labelComponents, regionStats, toGray } from './vision'

/** Where the card is in a photo, and how photo pixels map onto the card's millimetres. */
export interface CardFix {
  /** Image pixels to card millimetres (and to the table the card lies on). */
  toCard: Homography
  /** Card millimetres to image pixels. */
  toImage: Homography
  /** The card's four corners in the image, in card order (top left first, clockwise). */
  corners: Point[]
  /** The four scan-mark centres in the image, in the same order as SCAN_MARK.centres. */
  marks: Point[]
  /** The card's paper colour in this photo, for white balance. */
  white: [number, number, number]
  /** Image pixels per millimetre at the card's centre. */
  pxPerMm: number
}

/** A possible scan mark: an ink square inside a white square ring, in image pixels. */
interface MarkCandidate {
  x: number
  y: number
  /** White square plus centre, in pixels, and its second moments. */
  area: number
  xx: number
  yy: number
  xy: number
  /** How mark-like the region shapes are; lower is better. */
  score: number
}

/** Ink-to-mean ratios tried in turn; the first finds marks in most photos. */
const FACTORS = [0.8, 0.88, 0.7] as const
/** Area of the white square including its centre, in mm² (SCAN_MARK.white squared). */
const MARK_AREA_MM2 = SCAN_MARK.white * SCAN_MARK.white
const MAX_CANDIDATES = 14
/**
 * White-to-centre area ratio a mark may show. Printed it is 3 (12 mm² of white round a
 * 4 mm² centre), but when the card is small in the photo, blur eats into the 2 mm centre
 * in the ink mask and the ratio climbs (8.7 seen at 4 px/mm). The four marks must still
 * fit the card's layout and size (bestCard), which rejects look-alikes.
 */
const MARK_RATIO = { min: 0.9, max: 14 }

/**
 * Find the printed card by its four corner marks. Each mark is an ink dot inside a
 * white square inside an ink square, which almost nothing else in a photo looks like;
 * the four must also sit where the card puts them. Returns null when the card is not
 * clearly in view: the caller then says so and never guesses a size.
 */
export function findCard(img: RgbaImage): CardFix | null {
  const { width: w, height: h } = img
  const gray = toGray(img)
  const sat = integral(gray, w, h)
  const radius = Math.min(60, Math.max(8, Math.round(Math.max(w, h) / 40)))
  for (const factor of FACTORS) {
    const dark = adaptiveDark(gray, sat, w, h, radius, factor)
    const candidates = markCandidates(dark, w, h)
    const fix = bestCard(candidates, img)
    if (fix) return fix
  }
  return null
}

function markCandidates(dark: Uint8Array, w: number, h: number): MarkCandidate[] {
  const darkL = labelComponents(dark, w, h, true, 1)
  const lightL = labelComponents(dark, w, h, false, 0)
  const nd = darkL.count
  // One label space: dark regions 1..nd, light regions nd+1..nd+nl.
  const labels = new Int32Array(w * h)
  for (let i = 0; i < labels.length; i++) labels[i] = dark[i] ? darkL.labels[i]! : lightL.labels[i]! + nd
  const total = nd + lightL.count
  const stats = regionStats({ labels, count: total }, w, h)

  // Up to two distinct neighbours per region; 3 means "more than two".
  const n1 = new Int32Array(total + 1)
  const n2 = new Int32Array(total + 1)
  const nc = new Uint8Array(total + 1)
  const link = (a: number, b: number) => {
    if (nc[a] === 3 || n1[a] === b || n2[a] === b) return
    if (nc[a] === 0) n1[a] = b
    else if (nc[a] === 1) n2[a] = b
    nc[a]!++
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const l = labels[i]!
      if (x < w - 1) {
        const r = labels[i + 1]!
        if (r !== l) {
          link(l, r)
          link(r, l)
        }
      }
      if (y < h - 1) {
        const d = labels[i + w]!
        if (d !== l) {
          link(l, d)
          link(d, l)
        }
      }
    }
  }

  const out: MarkCandidate[] = []
  for (let d = 1; d <= nd; d++) {
    // The centre: one ink region whose only neighbour is one white region ...
    if (nc[d] !== 1 || stats.border[d]) continue
    const dArea = stats.area[d]!
    if (dArea < 4) continue
    const wl = n1[d]!
    // ... and that white region touches only the centre and the outer ink square.
    if (nc[wl] !== 2 || stats.border[wl]) continue
    const wArea = stats.area[wl]!
    const ratio = wArea / dArea
    if (ratio < MARK_RATIO.min || ratio > MARK_RATIO.max) continue
    const bw = stats.maxX[d]! - stats.minX[d]! + 1
    const bh = stats.maxY[d]! - stats.minY[d]! + 1
    if (Math.max(bw, bh) / Math.min(bw, bh) > 3 || dArea / (bw * bh) < 0.4) continue
    const area = dArea + wArea
    const cx = (stats.cx[d]! * dArea + stats.cx[wl]! * wArea) / area
    const cy = (stats.cy[d]! * dArea + stats.cy[wl]! * wArea) / area
    const offset = Math.hypot(stats.cx[d]! - cx, stats.cy[d]! - cy) / Math.sqrt(area)
    if (offset > 0.2) continue
    const second = (m: Float64Array, a: Float64Array, b: Float64Array, ca: number, cb: number) =>
      (dArea * (m[d]! + a[d]! * b[d]!) + wArea * (m[wl]! + a[wl]! * b[wl]!)) / area - ca * cb
    out.push({
      x: cx,
      y: cy,
      area,
      xx: second(stats.xx, stats.cx, stats.cx, cx, cx),
      yy: second(stats.yy, stats.cy, stats.cy, cy, cy),
      xy: second(stats.xy, stats.cx, stats.cy, cx, cy),
      score: Math.abs(Math.log(ratio / 2.4)) + offset * 4,
    })
  }
  out.sort((a, b) => a.score - b.score)
  return out.slice(0, MAX_CANDIDATES)
}

/** How well one mark matches the printed mark once mapped onto the card. */
function markFit(c: MarkCandidate, toCard: Homography): number | null {
  const [a, b, cc, d] = jacobian(toCard, c.x, c.y)
  const det = Math.abs(a * d - b * cc)
  const areaMm = c.area * det
  // Second moments in millimetres: J S J^T.
  const sxx = a * a * c.xx + 2 * a * b * c.xy + b * b * c.yy
  const syy = cc * cc * c.xx + 2 * cc * d * c.xy + d * d * c.yy
  const sxy = a * cc * c.xx + (a * d + b * cc) * c.xy + b * d * c.yy
  const tr = sxx + syy
  const disc = Math.sqrt(Math.max(0, ((sxx - syy) / 2) ** 2 + sxy * sxy))
  const lmax = tr / 2 + disc
  const lmin = tr / 2 - disc
  if (lmin <= 0) return null
  const aniso = Math.sqrt(lmax / lmin)
  const scale = areaMm / MARK_AREA_MM2
  if (scale < 0.45 || scale > 1.9 || aniso > 1.45) return null
  return Math.log(scale) ** 2 + (aniso - 1) ** 2
}

function bestCard(cands: MarkCandidate[], img: RgbaImage): CardFix | null {
  if (cands.length < 4) return null
  const targets = SCAN_MARK.centres as readonly Point[]
  let best: { error: number; marks: MarkCandidate[]; toCard: Homography } | null = null
  const n = cands.length
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++)
        for (let l = k + 1; l < n; l++) {
          const four = clockwise([cands[i]!, cands[j]!, cands[k]!, cands[l]!])
          if (!four) continue
          for (let r = 0; r < 4; r++) {
            const ordered = [0, 1, 2, 3].map((q) => four[(q + r) % 4]!)
            const toCard = solveHomography(ordered, targets)
            if (!toCard) continue
            let error = 0
            for (const m of ordered) {
              const fit = markFit(m, toCard)
              if (fit === null) {
                error = Infinity
                break
              }
              error += fit
            }
            if (error >= (best?.error ?? Infinity)) continue
            // Four mark-like specks can fit the layout loosely; a real card fits a real camera.
            const toImage = invertHomography(toCard)
            if (!toImage || !cameraCouldSee(toImage, img.width, img.height)) continue
            best = { error, marks: ordered, toCard }
          }
        }
  if (!best) return null
  const toImage = invertHomography(best.toCard)
  if (!toImage) return null
  const corners = [
    { x: 0, y: 0 },
    { x: CARD_MM.width, y: 0 },
    { x: CARD_MM.width, y: CARD_MM.height },
    { x: 0, y: CARD_MM.height },
  ].map((p) => applyHomography(toImage, p))
  const centre = applyHomography(toImage, { x: CARD_MM.width / 2, y: CARD_MM.height / 2 })
  const [a, b, c, d] = jacobian(best.toCard, centre.x, centre.y)
  return {
    toCard: best.toCard,
    toImage,
    corners,
    marks: best.marks.map(({ x, y }) => ({ x, y })),
    white: paperWhite(img, toImage),
    pxPerMm: 1 / Math.sqrt(Math.abs(a * d - b * c)),
  }
}

/** Focal lengths tried, as a share of the photo's long side: ultra-wide to a 3x lens. */
const FOCAL_SHARE = { min: 0.25, max: 3 }
/** How far the card's two directions may miss square and equal, at the best focal length. */
const CAMERA_TOLERANCE = 0.05
/** How far the lens centre may sit from the photo's centre (a cropped photo), as a share of its long side. */
const CENTRE_SHIFT = 0.1

/**
 * Whether a pinhole camera (square pixels, its centre near the photo's) could see the flat
 * card this way: at some focal length the card's across and down directions come out at
 * right angles and equally scaled. Real and generated views fit within 0.015; one wrong
 * mark among the four missed by 0.085 (a fleck of carpet in a real photo, IMG_1257 at 1500 px).
 */
export function cameraCouldSee(toImage: Homography, w: number, h: number): boolean {
  const [a, b, , d, e, , g, i] = toImage
  const long = Math.max(w, h)
  for (let sx = -CENTRE_SHIFT; sx <= CENTRE_SHIFT + 1e-9; sx += CENTRE_SHIFT / 2)
    for (let sy = -CENTRE_SHIFT; sy <= CENTRE_SHIFT + 1e-9; sy += CENTRE_SHIFT / 2) {
      // First two columns, with the lens centre moved to the origin.
      const cx = w / 2 + sx * long
      const cy = h / 2 + sy * long
      const c1 = [a - cx * g, d - cy * g, g] as const
      const c2 = [b - cx * i, e - cy * i, i] as const
      for (let k = FOCAL_SHARE.min; k <= FOCAL_SHARE.max; k *= 1.02) {
        const f = k * long
        const n1 = Math.hypot(c1[0] / f, c1[1] / f, c1[2])
        const n2 = Math.hypot(c2[0] / f, c2[1] / f, c2[2])
        const cos = ((c1[0] * c2[0]) / (f * f) + (c1[1] * c2[1]) / (f * f) + c1[2] * c2[2]) / (n1 * n2)
        if (Math.abs(cos) <= CAMERA_TOLERANCE && Math.abs(Math.log(n1 / n2)) <= CAMERA_TOLERANCE) return true
      }
    }
  return false
}

/** Orders four points clockwise on screen; null when they do not make a convex shape. */
function clockwise(pts: MarkCandidate[]): MarkCandidate[] | null {
  const mx = pts.reduce((s, p) => s + p.x, 0) / 4
  const my = pts.reduce((s, p) => s + p.y, 0) / 4
  const sorted = [...pts].sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx))
  for (let i = 0; i < 4; i++) {
    const a = sorted[i]!
    const b = sorted[(i + 1) % 4]!
    const c = sorted[(i + 2) % 4]!
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) <= 0) return null
  }
  return sorted
}

/** The card's paper colour: the brightest fifth of a grid of points across the card. */
function paperWhite(img: RgbaImage, toImage: Homography): [number, number, number] {
  const samples: [number, number, number, number][] = []
  for (let y = 3; y < CARD_MM.height - 2; y += 2.5) {
    for (let x = 3; x < CARD_MM.width - 2; x += 2.5) {
      const p = applyHomography(toImage, { x, y })
      const px = Math.round(p.x)
      const py = Math.round(p.y)
      if (px < 0 || py < 0 || px >= img.width || py >= img.height) continue
      const o = (py * img.width + px) * 4
      const r = img.data[o]!
      const g = img.data[o + 1]!
      const b = img.data[o + 2]!
      samples.push([r * 0.3 + g * 0.59 + b * 0.11, r, g, b])
    }
  }
  if (samples.length === 0) return [255, 255, 255]
  samples.sort((a, b) => b[0] - a[0])
  const top = samples.slice(0, Math.max(1, Math.round(samples.length / 5)))
  const avg = (k: 1 | 2 | 3) => Math.max(1, top.reduce((s, v) => s + v[k], 0) / top.length)
  return [avg(1), avg(2), avg(3)]
}
