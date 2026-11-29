import type { PadFill } from '@/domain'
import { CARD_MM, type ClotStep } from './cardGeometry'
import { type CardFix, findCard } from './findCard'
import { type Point, applyHomography, areaScale } from './homography'
import { clotNearEdge, clotStepFor, padFillFor, padNearEdge } from './steps'
import { type RgbaImage, diameter, labelComponents, openMask, polygonArea, regionStats, simplifyClosed, smoothRgb, traceOuter } from './vision'

/**
 * Measuring a clot or a pad from one photo taken beside the printed card. Plain
 * image processing, entirely on the phone: find the card's four marks, map the
 * table onto the card's millimetres, then measure the red region beside the card.
 * Never a guess: when the card is not clearly in view, or the picture does not
 * measure cleanly, the result says so and she answers by hand.
 */

/** Why a photo gave no measurement. */
export type ScanProblem =
  /** The card's four marks are not all clearly in view. */
  | 'no-card'
  /** Nothing red beside the card. */
  | 'nothing'
  /** The red runs off the edge of the photo. */
  | 'cut-off'
  /** The red touches the card or the gap round it. */
  | 'touches-card'
  /** The red is too far from the card to measure. */
  | 'too-far'
  /** A stain on white that does not close into a pad: the pad runs off the photo. */
  | 'pad-cut-off'
  /**
   * A stain on a pad that lies on something as white as the pad, so the pad's outline is
   * not found and its stained share is unknown. She chooses the pad picture by hand.
   */
  | 'pad-on-white'
  /** Something red, but neither a clot's shape nor on a pad: she answers by hand. */
  | 'unclear'

export interface ClotReading {
  kind: 'clot'
  /** Longest width in millimetres. */
  longestMm: number
  step: ClotStep
  /** The clot's outline, in image pixels. */
  outline: Point[]
  /** The longest width as a line, in image pixels. */
  widthLine: [Point, Point]
  /** The outline in millimetres, centred on 0,0, for drawing beside the card's outlines. */
  outlineMm: Point[]
}

export interface PadReading {
  kind: 'pad'
  /** Stained share of the pad, 0 to 1. */
  share: number
  fill: PadFill
  /** The pad's outline, in image pixels. */
  padOutline: Point[]
  /** The stain's outlines, largest first, in image pixels. */
  stainOutlines: Point[][]
}

export type Reading = ClotReading | PadReading

export type ScanResult =
  /** Measured, and clear of every step edge. */
  | { status: 'measured'; reading: Reading; card: Point[] }
  /** Measured, but too close to the edge between two steps to call: shown as measured, naming the other step (steps.ts). */
  | { status: 'unsure'; reading: Reading; card: Point[] }
  | { status: 'failed'; problem: ScanProblem; card?: Point[] }

/** Smallest red region that counts, in mm² (smaller specks are noise). */
const MIN_RED_MM2 = 3
/** The card plus this margin is never searched, in mm. */
const CARD_MARGIN_MM = 4
/** A pad's plausible area, in mm² (a liner to an overnight pad). */
const PAD_AREA_MM2 = { min: 2500, max: 90_000 }
/**
 * A pad is long and narrow: longest width² / area at least this. A square is 2, a letter
 * sheet 2.06, a pad opened flat with its wings out about 2.3, a pad without wings 3 or more.
 */
const PAD_ELONGATION = 2.2
/** A clot's area at least this share of a circle as wide as its longest width. */
const CLOT_FILL = 0.25
const CLOT_MAX_MM = 150
/** Beyond this distance from the card's centre the map stretches too far to trust, in mm. */
const MAX_REACH_MM = 300

/** Longest side a photo is measured at. */
export const MEASURE_SIDE = 1600
/** When the card is not found, one retry at this size if the photo is bigger (a card small in the frame). */
export const RETRY_SIDE = 2600

/**
 * Measure a photo whose longest side is `side` pixels: at MEASURE_SIDE, then once more
 * at RETRY_SIDE if the card was not found and the photo has the pixels for it.
 * `pixelsAt(scale)` gives the photo resized by `scale`. Returns the scale measured at.
 */
export function measureAtPhotoSize(side: number, pixelsAt: (scale: number) => RgbaImage): { result: ScanResult; scale: number } {
  let scale = Math.min(1, MEASURE_SIDE / side)
  let result = measurePhoto(pixelsAt(scale))
  if (result.status === 'failed' && result.problem === 'no-card' && side > MEASURE_SIDE) {
    scale = Math.min(1, RETRY_SIDE / side)
    result = measurePhoto(pixelsAt(scale))
  }
  return { result, scale }
}

export function measurePhoto(img: RgbaImage): ScanResult {
  const fix = findCard(img)
  if (!fix) return { status: 'failed', problem: 'no-card' }
  const card = fix.corners
  const fail = (problem: ScanProblem): ScanResult => ({ status: 'failed', problem, card })

  const { width: w, height: h } = img
  const px = pixelClasses(img, fix)

  // The biggest red region beside the card.
  const reds = labelComponents(px.red, w, h, true)
  if (reds.count === 0) return fail('nothing')
  const rs = regionStats(reds, w, h)
  let main = 0
  let mainMm2 = 0
  for (let l = 1; l <= reds.count; l++) {
    const mm2 = rs.area[l]! * areaScale(fix.toCard, rs.cx[l]!, rs.cy[l]!)
    if (mm2 > mainMm2) {
      mainMm2 = mm2
      main = l
    }
  }
  if (mainMm2 < MIN_RED_MM2) return fail('nothing')
  if (rs.border[main]) return fail('cut-off')
  const centre = applyHomography(fix.toCard, { x: rs.cx[main]!, y: rs.cy[main]! })
  if (Math.hypot(centre.x - CARD_MM.width / 2, centre.y - CARD_MM.height / 2) > MAX_REACH_MM) return fail('too-far')

  const inMain = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && reds.labels[y * w + x] === main
  if (touches(inMain, rs, main, (x, y) => px.blocked[y * w + x] === 1)) return fail('touches-card')

  const pad = findPad(img, fix, px, reds.labels, main, rs)
  if (pad.kind === 'pad') {
    const status = padNearEdge(pad.reading.share) ? 'unsure' : 'measured'
    return { status, reading: pad.reading, card }
  }
  const clot = measureClot(fix, inMain, rs, main)
  const asClot = (c: ClotReading): ScanResult => ({ status: clotNearEdge(c.longestMm) ? 'unsure' : 'measured', reading: c, card })
  if (pad.kind === 'open') {
    // Pale surface all round that never closes. On grey it is the surface, not a pad: a
    // clot's shape is a clot, anything else a pad running off the photo. On white it is a
    // clot on a plate or counter, or a stain on a pad that runs off the photo or lies on
    // something as white as itself: only a clot's shape on white smooth enough to be
    // plainly not a pad is measured as a clot; otherwise she chooses the pad picture.
    if (!pad.bright) return clot ? asClot(clot) : fail('pad-cut-off')
    const smooth = fix.pxPerMm >= ROUGH_MIN_PX_PER_MM && pad.roughness < SMOOTH_WHITE
    if (clot && smooth && clot.longestMm <= CLOT_ON_WHITE_MAX_MM) return asClot(clot)
    // The card lies on the same surface: white round the card means a pad on white,
    // anything else a pad running off the photo.
    return fail(whiteAroundCard(px, fix, w, h) ? 'pad-on-white' : 'pad-cut-off')
  }
  return clot ? asClot(clot) : fail('unclear')
}

interface PixelClasses {
  /** Blood-red beside the card. */
  red: Uint8Array
  /** Pale red: where a stain fades into the pad's white. */
  pink: Uint8Array
  /**
   * Orange-red, like ketchup or a stain drying at its edge. Wood and skin can look the
   * same, so it only ever joins a red stain it touches, and only when the whole stain
   * closes clear of the photo's edge and the card (findPad). 1 = strong, 2 = pale.
   */
  warm: Uint8Array
  /** Near-colourless and not dark, like paper or a pad. */
  neutral: Uint8Array
  /** Brightness against the card's paper: 0 to 1.7 stored as 0 to 255. */
  value: Uint8Array
  /** On the card or its margin: never searched. */
  blocked: Uint8Array
}

/** `value` units: the card's paper is VALUE_WHITE. */
const VALUE_WHITE = 150
/** Roughness compares each white pixel with the pixels this far around it, in mm (a pad's embossing). */
const ROUGH_STEP_MM = 1.2
/**
 * White beside a stain this smooth or smoother is a plate, a counter or tile, not a pad.
 * Measured: generated clots on a white counter or tile 0.003 to 0.006; generated pads 0.0085
 * (a drawn pad, smoother than any real one) to 0.048; a real pad on a white table (IMG_1258) 0.027.
 */
const SMOOTH_WHITE = 0.0075
/** On white, red longer than this is more likely a stain on a pad than a clot, in mm. */
const CLOT_ON_WHITE_MAX_MM = 80
/** Below this many pixels per mm a pad's embossing is too fine to see, so white never counts as smooth. */
const ROUGH_MIN_PX_PER_MM = 2.5
/** White this many mm across or narrower, like flecks in a carpet, is not a pad's white. */
const SOLID_MM = 0.6
/** Orange-red up to this hue (degrees) can join a stain: ketchup reads 15 to 28. */
const WARM_HUE_MAX = 32

/**
 * Colours are read against the card's own paper, so warm lamps, cool daylight and
 * dim rooms all look the same to the rules below.
 */
export function pixelClasses(img: RgbaImage, fix: CardFix): PixelClasses {
  const { width: w, height: h } = img
  // A 3 x 3 average first: camera noise in dim light would otherwise scatter dark red into other hues.
  const data = smoothRgb(img)
  const n = w * h
  const red = new Uint8Array(n)
  const pink = new Uint8Array(n)
  const warm = new Uint8Array(n)
  const neutral = new Uint8Array(n)
  const value = new Uint8Array(n)
  const blocked = new Uint8Array(n)
  const m = CARD_MARGIN_MM
  const zone = [
    { x: -m, y: -m },
    { x: CARD_MM.width + m, y: -m },
    { x: CARD_MM.width + m, y: CARD_MM.height + m },
    { x: -m, y: CARD_MM.height + m },
  ].map((p) => applyHomography(fix.toImage, p))
  const edges = zone.map((a, i) => {
    const b = zone[(i + 1) % 4]!
    return { ax: a.x, ay: a.y, dx: b.x - a.x, dy: b.y - a.y }
  })
  const zx0 = Math.max(0, Math.floor(Math.min(...zone.map((p) => p.x))))
  const zx1 = Math.min(w - 1, Math.ceil(Math.max(...zone.map((p) => p.x))))
  const zy0 = Math.max(0, Math.floor(Math.min(...zone.map((p) => p.y))))
  const zy1 = Math.min(h - 1, Math.ceil(Math.max(...zone.map((p) => p.y))))
  const [wr, wg, wb] = fix.white
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (x >= zx0 && x <= zx1 && y >= zy0 && y <= zy1 && insideEdges(edges, x, y)) {
        blocked[i] = 1
        continue
      }
      const o = i * 3
      const r = data[o]! / wr
      const g = data[o + 1]! / wg
      const b = data[o + 2]! / wb
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      const c = max - min
      const s = max > 0 ? c / max : 0
      value[i] = Math.min(255, Math.round(max * VALUE_WHITE))
      if (max === r && c > 0) {
        const hue = (60 * (g - b)) / c
        if (hue >= -25 && hue <= 15) {
          if (c >= 0.1 && s >= 0.45 && max >= 0.07) {
            red[i] = 1
            continue
          }
          if (s > 0.12 && max >= 0.45) {
            pink[i] = 1
            continue
          }
        } else if (hue > 15 && hue <= WARM_HUE_MAX && s >= 0.25 && max >= 0.35) {
          warm[i] = s >= 0.45 ? 1 : 2
          continue
        }
      }
      // Clipped to white by the camera: its true colour is lost, but it is white.
      const clipped = data[o]! >= 248 && data[o + 1]! >= 248 && data[o + 2]! >= 248
      if ((s <= 0.12 || clipped) && max >= 0.4) neutral[i] = 1
    }
  }
  // A pad's white is solid; carpet, towel loops and wood grain are only flecked with white.
  // Keep the solid white only, so the pad cannot be followed out across a flecked surface.
  const solid = openMask(neutral, w, h, Math.max(1, Math.round(fix.pxPerMm * SOLID_MM)))
  return { red, pink, warm, neutral: solid, value, blocked }
}

/** Whether the surface just round the card is white (most of a ring 6 to 14 mm out from the card). */
function whiteAroundCard(px: PixelClasses, fix: CardFix, w: number, h: number): boolean {
  let seen = 0
  let white = 0
  for (const out of [CARD_MARGIN_MM + 2, CARD_MARGIN_MM + 6, CARD_MARGIN_MM + 10]) {
    const W = CARD_MM.width + 2 * out
    const H = CARD_MM.height + 2 * out
    for (let t = 0; t < 2 * (W + H); t += 2) {
      const p =
        t < W ? { x: t - out, y: -out } : t < W + H ? { x: W - out, y: t - W - out } : t < 2 * W + H ? { x: 2 * W + H - t - out, y: H - out } : { x: -out, y: 2 * (W + H) - t - out }
      const q = applyHomography(fix.toImage, p)
      const x = Math.round(q.x)
      const y = Math.round(q.y)
      if (x < 0 || y < 0 || x >= w || y >= h) continue
      seen++
      if (px.neutral[y * w + x] && px.value[y * w + x]! >= VALUE_WHITE * 0.75) white++
    }
  }
  return seen > 0 && white >= seen * 0.6
}

function insideEdges(edges: { ax: number; ay: number; dx: number; dy: number }[], x: number, y: number): boolean {
  let sign = 0
  for (const e of edges) {
    const c = e.dx * (y - e.ay) - e.dy * (x - e.ax)
    const s = c > 0 ? 1 : c < 0 ? -1 : 0
    if (s === 0) continue
    if (sign === 0) sign = s
    else if (s !== sign) return false
  }
  return true
}

/** Whether a region has a pixel next to one that passes `other`. */
function touches(
  inside: (x: number, y: number) => boolean,
  rs: ReturnType<typeof regionStats>,
  l: number,
  other: (x: number, y: number) => boolean,
): boolean {
  for (let y = rs.minY[l]!; y <= rs.maxY[l]!; y++) {
    for (let x = rs.minX[l]!; x <= rs.maxX[l]!; x++) {
      if (!inside(x, y)) continue
      if (other(x - 1, y) || other(x + 1, y) || other(x, y - 1) || other(x, y + 1)) return true
    }
  }
  return false
}

type PadSearch =
  | { kind: 'pad'; reading: PadReading }
  | { kind: 'not-a-pad' }
  /** White round the stain that runs off the photo; `bright` when as white as paper. */
  | { kind: 'open'; roughness: number; bright: boolean }

/** Brightest share of the white that touches the stain, taken as the pad's own white. */
const PAD_LEVEL_QUANTILE = 0.8
/** White touching the stain counts as pad when at least this bright against the pad's white. */
const PAD_ENTRY = 0.7
/** No pad pixel darker than this share of the pad's white, however gently the light fades. */
const PAD_FLOOR = 0.62
/** Between two pad pixels, brightness may change by at most this share (soft light passes, a pad's edge does not). */
const PAD_STEP = 0.1

/**
 * A pad is the white, colourless region that holds the stain. It grows out from
 * the stain across white whose brightness changes smoothly, so uneven light
 * passes but the pad's edge stops it. It must close before the photo's edge
 * (else the surface is as white as the pad and the pad's size is unknown) and be
 * long and narrow.
 */
function findPad(img: RgbaImage, fix: CardFix, px: PixelClasses, redLabels: Int32Array, main: number, rs: ReturnType<typeof regionStats>): PadSearch {
  const { width: w, height: h } = img
  // The pad's white: the brightest of the colourless pixels just outside the stain's faded
  // edge. A stain can fade into the pad over many pixels, so walk out through the pale red
  // first and take the white that borders it, however wide the fade.
  // Orange joins the stain only if the stain then closes clear of the photo's edge and the
  // card: orange that runs on is the surface (a wooden table), so walk again without it.
  let warm = px.warm
  let walked = walkStain(px, warm, redLabels, main, rs, w, h)
  if (walked.open) {
    warm = new Uint8Array(w * h)
    walked = walkStain(px, warm, redLabels, main, rs, w, h)
  }
  const { edge, touching } = walked
  if (touching.length < 12) return { kind: 'not-a-pad' }
  touching.sort((a, b) => a - b)
  const padLevel = touching[Math.floor(touching.length * PAD_LEVEL_QUANTILE)]!
  const entry = padLevel * PAD_ENTRY

  // Grow from the stain across pad white.
  const region = new Uint8Array(w * h)
  const queue = new Int32Array(w * h)
  let head = 0
  let tail = 0
  for (let y = rs.minY[main]!; y <= rs.maxY[main]!; y++)
    for (let x = rs.minX[main]!; x <= rs.maxX[main]!; x++) {
      const i = y * w + x
      if (redLabels[i] === main) {
        region[i] = 1
        queue[tail++] = i
      }
    }
  const stainPixels = tail
  let leaked = false
  let minX = w
  let maxX = 0
  let minY = h
  let maxY = 0
  while (head < tail) {
    const i = queue[head++]!
    const x = i % w
    const y = (i - x) / w
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
      leaked = true
      break
    }
    const fromStain = px.red[i] === 1 || px.pink[i] === 1 || warm[i]! > 0
    const v = px.value[i]!
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (region[j] || px.blocked[j]) continue
      // Orange joins only from the stain: from the pad's white it would be the table beside it.
      let ok = px.red[j] === 1 || px.pink[j] === 1 || (fromStain && warm[j]! > 0 && edge[j] === 1)
      if (!ok && px.neutral[j]) {
        const vj = px.value[j]!
        ok = fromStain ? vj >= entry : Math.abs(vj - v) <= v * PAD_STEP && vj >= padLevel * PAD_FLOOR
      }
      if (ok) {
        region[j] = 1
        queue[tail++] = j
      }
    }
  }
  // No closed pad around a stain on white: a white surface, or a pad running off the photo.
  if (leaked) {
    const r = roughness(px, edge, w, h, fix.pxPerMm, padLevel, { x: rs.cx[main]!, y: rs.cy[main]! })
    return { kind: 'open', roughness: r, bright: padLevel >= VALUE_WHITE * 0.75 }
  }
  if (tail - stainPixels < 12) return { kind: 'not-a-pad' } // nothing white around it

  fillHoles(region, w, minX, maxX, minY, maxY)
  // The stain is everything red, orange or pink on the pad, however many patches.
  const stain = new Uint8Array(w * h)
  let padMm2 = 0
  let stainMm2 = 0
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const i = y * w + x
      if (!region[i]) continue
      const a = areaScale(fix.toCard, x, y)
      padMm2 += a
      if (px.red[i] || warm[i] || px.pink[i]) stain[i] = 1
      if (px.red[i]) stainMm2 += a
      else if (warm[i] === 1) stainMm2 += a
      else if (px.pink[i] || warm[i]) stainMm2 += a / 2
    }
  if (padMm2 < PAD_AREA_MM2.min || padMm2 > PAD_AREA_MM2.max) return { kind: 'not-a-pad' }

  const inRegion = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && region[y * w + x] === 1
  const start = firstIn(region, w, minX, maxX, minY, maxY)
  const outline = traceOuter(inRegion, start)
  const longest = diameter(outline.map((p) => applyHomography(fix.toCard, p))).length
  if ((longest * longest) / padMm2 < PAD_ELONGATION) return { kind: 'not-a-pad' }

  const share = Math.min(1, stainMm2 / padMm2)
  return {
    kind: 'pad',
    reading: {
      kind: 'pad',
      share,
      fill: padFillFor(share),
      padOutline: simplifyClosed(outline, 1.2),
      stainOutlines: stainOutlines(stain, w, h, fix),
    },
  }
}

/**
 * How rough the white just beside a stain is: the mean brightness difference between
 * each white pixel 1 to 6 mm from the stain and the pixels half a millimetre around it,
 * as a share of the white's brightness, on whichever of eight sides round the stain is
 * roughest. A plate, a counter or tile is smooth; a pad's fibres and embossing are not,
 * and a stain on a pad has pad on at least one side, however much of the pad it covers.
 */
function roughness(px: PixelClasses, edge: Uint8Array, w: number, h: number, pxPerMm: number, level: number, centre: Point): number {
  const reach = Math.max(2, Math.round(6 * pxPerMm))
  const near = Math.max(1, Math.round(pxPerMm))
  const k = Math.max(1, Math.round(ROUGH_STEP_MM * pxPerMm))
  const dist = new Int32Array(w * h).fill(-1)
  const queue = new Int32Array(w * h)
  let tail = 0
  for (let i = 0; i < w * h; i++)
    if (edge[i] === 1) {
      dist[i] = 0
      queue[tail++] = i
    }
  const sum = new Float64Array(8)
  const count = new Float64Array(8)
  for (let head = 0; head < tail; head++) {
    const i = queue[head]!
    const d = dist[i]!
    const x = i % w
    const y = (i - x) / w
    const inside = x >= k && y >= k && x < w - k && y < h - k
    if (d >= near && inside && px.neutral[i] && px.neutral[i - k] && px.neutral[i + k] && px.neutral[i - k * w] && px.neutral[i + k * w]) {
      const v = px.value[i]!
      const around = (px.value[i - k]! + px.value[i + k]! + px.value[i - k * w]! + px.value[i + k * w]!) / 4
      const side = Math.floor(((Math.atan2(y - centre.y, x - centre.x) + Math.PI) / (2 * Math.PI)) * 8) % 8
      sum[side]! += Math.abs(v - around)
      count[side]!++
    }
    if (d >= reach || x === 0 || y === 0 || x === w - 1 || y === h - 1) continue
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (dist[j]! >= 0 || px.blocked[j]) continue
      dist[j] = d + 1
      queue[tail++] = j
    }
  }
  let roughest = 0
  for (let k8 = 0; k8 < 8; k8++) if (count[k8]! >= 40) roughest = Math.max(roughest, sum[k8]! / count[k8]! / level)
  return roughest
}

/**
 * Walks out from the stain's red through pale red and orange to the white that borders it.
 * `edge` marks the stain 1 and the bordering white 2; `open` when the stain reaches the
 * photo's edge or the card.
 */
function walkStain(px: PixelClasses, warm: Uint8Array, redLabels: Int32Array, main: number, rs: ReturnType<typeof regionStats>, w: number, h: number) {
  const edge = new Uint8Array(w * h)
  const walk = new Int32Array(w * h)
  let head = 0
  let tail = 0
  for (let y = rs.minY[main]!; y <= rs.maxY[main]!; y++)
    for (let x = rs.minX[main]!; x <= rs.maxX[main]!; x++) {
      const i = y * w + x
      if (redLabels[i] === main) {
        edge[i] = 1
        walk[tail++] = i
      }
    }
  const touching: number[] = []
  let open = false
  while (head < tail) {
    const i = walk[head++]!
    const x = i % w
    if (x === 0 || x === w - 1 || i < w || i >= w * (h - 1)) {
      open = true
      continue
    }
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (edge[j]) continue
      if (px.blocked[j]) {
        open = true
        continue
      }
      if (px.pink[j] || warm[j] || px.red[j]) {
        edge[j] = 1
        walk[tail++] = j
      } else if (px.neutral[j]) {
        edge[j] = 2
        touching.push(px.value[j]!)
      }
    }
  }
  return { edge, touching, open }
}

/** Marks every pixel enclosed by the region as part of it. */
function fillHoles(region: Uint8Array, w: number, minX: number, maxX: number, minY: number, maxY: number) {
  const bw = maxX - minX + 1
  const bh = maxY - minY + 1
  const outside = new Uint8Array(bw * bh)
  const queue = new Int32Array(bw * bh)
  let tail = 0
  const seed = (bx: number, by: number) => {
    const k = by * bw + bx
    if (outside[k] || region[(by + minY) * w + bx + minX]) return
    outside[k] = 1
    queue[tail++] = k
  }
  for (let bx = 0; bx < bw; bx++) {
    seed(bx, 0)
    seed(bx, bh - 1)
  }
  for (let by = 0; by < bh; by++) {
    seed(0, by)
    seed(bw - 1, by)
  }
  for (let head = 0; head < tail; head++) {
    const k = queue[head]!
    const bx = k % bw
    const by = (k - bx) / bw
    if (bx > 0) seed(bx - 1, by)
    if (bx < bw - 1) seed(bx + 1, by)
    if (by > 0) seed(bx, by - 1)
    if (by < bh - 1) seed(bx, by + 1)
  }
  for (let by = 0; by < bh; by++)
    for (let bx = 0; bx < bw; bx++) if (!outside[by * bw + bx]) region[(by + minY) * w + bx + minX] = 1
}

function firstIn(mask: Uint8Array, w: number, minX: number, maxX: number, minY: number, maxY: number): Point {
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) if (mask[y * w + x]) return { x, y }
  return { x: minX, y: minY }
}

/** Outlines of the stain's patches on the pad, largest first (at most six). */
function stainOutlines(stain: Uint8Array, w: number, h: number, fix: CardFix): Point[][] {
  const labels = labelComponents(stain, w, h, true)
  const rs = regionStats(labels, w, h)
  const patches: number[] = []
  for (let l = 1; l <= labels.count; l++) {
    if (rs.area[l]! * areaScale(fix.toCard, rs.cx[l]!, rs.cy[l]!) >= MIN_RED_MM2) patches.push(l)
  }
  patches.sort((a, b) => rs.area[b]! - rs.area[a]!)
  return patches.slice(0, 6).map((l) => {
    const first = rs.first[l]!
    const start = { x: first % w, y: Math.floor(first / w) }
    const inL = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && labels.labels[y * w + x] === l
    return simplifyClosed(traceOuter(inL, start), 1)
  })
}

/** The clot's longest width, measured on the table in millimetres. */
function measureClot(
  fix: CardFix,
  inMain: (x: number, y: number) => boolean,
  rs: ReturnType<typeof regionStats>,
  main: number,
): ClotReading | null {
  const start = firstPixel(rs, main, inMain)
  const outline = traceOuter(inMain, start)
  const toMm = new Map<Point, Point>()
  const mmPoints = outline.map((p) => {
    const q = applyHomography(fix.toCard, p)
    toMm.set(q, p)
    return q
  })
  const d = diameter(mmPoints)
  // Outline points are pixel centres: the true edge lies about half a pixel further out at each end.
  const mmPerPx = Math.sqrt(areaScale(fix.toCard, rs.cx[main]!, rs.cy[main]!))
  const longestMm = d.length + mmPerPx
  const areaMm = polygonArea(mmPoints) + (d.length * mmPerPx) / 2
  if (longestMm > CLOT_MAX_MM || areaMm < CLOT_FILL * (Math.PI / 4) * longestMm * longestMm) return null
  const cx = mmPoints.reduce((s, p) => s + p.x, 0) / mmPoints.length
  const cy = mmPoints.reduce((s, p) => s + p.y, 0) / mmPoints.length
  const simple = simplifyClosed(outline, 1)
  return {
    kind: 'clot',
    longestMm,
    step: clotStepFor(longestMm),
    outline: simple,
    widthLine: [toMm.get(d.a) ?? outline[0]!, toMm.get(d.b) ?? outline[0]!],
    outlineMm: simplifyClosed(mmPoints, 0.3).map((p) => ({ x: p.x - cx, y: p.y - cy })),
  }
}

function firstPixel(rs: ReturnType<typeof regionStats>, l: number, inside: (x: number, y: number) => boolean): Point {
  for (let y = rs.minY[l]!; y <= rs.maxY[l]!; y++) for (let x = rs.minX[l]!; x <= rs.maxX[l]!; x++) if (inside(x, y)) return { x, y }
  return { x: rs.minX[l]!, y: rs.minY[l]! }
}
