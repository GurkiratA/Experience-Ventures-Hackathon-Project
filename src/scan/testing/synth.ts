import { CARD_MM, SCAN_MARK } from '../cardGeometry'
import { type Homography, type Point, applyHomography, invertHomography } from '../homography'
import type { RgbaImage } from '../vision'
import { diameter } from '../vision'

/**
 * Generated test photos: the printed card lying on a table with a clot or a pad
 * beside it, seen by a camera at an angle, under a chosen light, with noise and
 * blur. Test-only; it knows the true size of what it draws, so the measuring can
 * be checked against it. Plane units are millimetres; the card's top left is 0,0.
 */

type Rgb = [number, number, number]

export interface Camera {
  /** Degrees the table is tilted away from the camera (0 = straight down). */
  tilt: number
  /** Degrees the picture is turned. */
  roll: number
  /**
   * Card width as a share of the image width when straight down (sets the distance).
   * Leave out to frame the card and the object automatically, filling `fill` of the frame.
   */
  cardShare?: number
  /** Share of the frame the card and object fill when framed automatically (default 0.88). */
  fill?: number
  /** Where the camera points on the table, in mm. Defaults to between the card and the object. */
  aim?: Point
}

export interface Light {
  /** Overall brightness, 1 = bright room. */
  level: number
  /** Colour of the light (multiplies each channel). */
  tint: Rgb
  /** Brightness change from one side of the image to the other (0 = even). */
  gradient: number
  /** Direction of the gradient, degrees. */
  angle: number
}

export const LIGHTS = {
  daylight: { level: 1, tint: [1, 1, 1], gradient: 0.1, angle: 30 },
  dim: { level: 0.45, tint: [1, 0.97, 0.92], gradient: 0.15, angle: 200 },
  warmLamp: { level: 0.85, tint: [1, 0.82, 0.6], gradient: 0.3, angle: 120 },
  coolShade: { level: 0.75, tint: [0.84, 0.92, 1], gradient: 0.2, angle: 300 },
  sideLight: { level: 0.95, tint: [1, 0.96, 0.9], gradient: 0.55, angle: 0 },
} satisfies Record<string, Light>

export interface ClotObject {
  kind: 'clot'
  /** Centre on the table, mm. */
  at: Point
  /** Target longest width, mm (the drawn shape's true width is returned as truth). */
  longestMm: number
  /** Height / width of the base ellipse. */
  squash: number
  seed: number
}

export interface PadObject {
  kind: 'pad'
  at: Point
  /** Pad length and width, mm. */
  length: number
  width: number
  /** Degrees the pad is turned on the table. */
  turn: number
  /** Target stained share of the pad. */
  share: number
  /** Width of the stain's fade into the pad, mm (0 = a sharp edge). The true edge is the middle of the fade. */
  feather?: number
  seed: number
}

export interface Scene {
  width: number
  height: number
  camera: Camera
  light: Light
  object: ClotObject | PadObject | null
  /** Hide the card (the "no card in view" case). */
  noCard?: boolean
  /** Table colour. */
  table: Rgb
  /** Pixel noise, standard deviation in 0-255 units. */
  noise: number
  /** Box-blur radius in pixels (0 = sharp). */
  blur: number
  seed: number
}

export interface Rendered {
  image: RgbaImage
  /** Table mm to image px. */
  toImage: Homography
  /** True longest width (clot) or stained share (pad). */
  truth: { longestMm?: number; share?: number; padMm2?: number; stainMm2?: number }
}

const PAPER: Rgb = [247, 245, 241]
const INK: Rgb = [59, 35, 64]
const RED: Rgb = [214, 57, 47]
const CLOT_CORE: Rgb = [92, 8, 18]
const CLOT_EDGE: Rgb = [150, 22, 30]
const STAIN: Rgb = [158, 30, 36]
const PAD_WHITE: Rgb = [250, 249, 246]

export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

/** Smooth value noise in 0..1. */
export function valueNoise(seed: number) {
  const hash = (x: number, y: number) => {
    let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32
  }
  return (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const fx = x - xi
    const fy = y - yi
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * sx
    const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * sx
    return a + (b - a) * sy
  }
}

/** A closed blob: radius as a function of angle. */
export function blob(seed: number, squash: number) {
  const r = rng(seed)
  const waves = [2, 3, 4, 5, 7].map((k) => ({ k, a: (r() * 0.09) / Math.sqrt(k), p: r() * Math.PI * 2 }))
  return (theta: number) => {
    let f = 1
    for (const wv of waves) f += wv.a * Math.sin(wv.k * theta + wv.p)
    const ellipse = 1 / Math.sqrt(Math.cos(theta) ** 2 + (Math.sin(theta) / squash) ** 2)
    return f * ellipse
  }
}

/** Plane-to-image map for a pinhole camera looking at `aim` from above, tilted and turned. */
export function cameraMap(cam: Camera, width: number, height: number, aim: Point): Homography {
  const t = (cam.tilt * Math.PI) / 180
  const r = (cam.roll * Math.PI) / 180
  const f = width * 1.1
  const distance = (f * CARD_MM.width) / ((cam.cardShare ?? 0.5) * width)
  // Rotation: tilt about x, then roll about the view axis.
  const ct = Math.cos(t)
  const st = Math.sin(t)
  const cr = Math.cos(r)
  const sr = Math.sin(r)
  // R = Rz(roll) * Rx(tilt); columns 1 and 2 act on plane x and y.
  const r11 = cr
  const r21 = sr
  const r31 = 0
  const r12 = -sr * ct
  const r22 = cr * ct
  const r32 = st
  const tx = -(r11 * aim.x + r12 * aim.y)
  const ty = -(r21 * aim.x + r22 * aim.y)
  const tz = -(r31 * aim.x + r32 * aim.y) + distance
  const cx = width / 2
  const cy = height / 2
  return [
    f * r11 + cx * r31,
    f * r12 + cx * r32,
    f * tx + cx * tz,
    f * r21 + cy * r31,
    f * r22 + cy * r32,
    f * ty + cy * tz,
    r31,
    r32,
    tz,
  ]
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** Card artwork with the four scan marks and ink that could be mistaken for them. */
function cardColour(x: number, y: number): Rgb | null {
  if (x < 0 || y < 0 || x > CARD_MM.width || y > CARD_MM.height) return null
  for (const c of SCAN_MARK.centres) {
    const dx = Math.abs(x - c.x)
    const dy = Math.abs(y - c.y)
    if (dx <= SCAN_MARK.outer / 2 && dy <= SCAN_MARK.outer / 2) {
      if (dx <= SCAN_MARK.centre / 2 && dy <= SCAN_MARK.centre / 2) return INK
      if (dx <= SCAN_MARK.white / 2 && dy <= SCAN_MARK.white / 2) return PAPER
      return INK
    }
  }
  // 911 lane: a solid ink panel with white text bars.
  if (x >= 83.5 && x <= 139 && y >= 77.4 && y <= 99.6) {
    const textRow = [83, 88.6, 93, 97.4].some((b) => y > b - 2.4 && y < b) && x > 94 && x < 128
    return textRow && Math.sin(x * 2.2) > -0.2 ? PAPER : INK
  }
  // Contact lane: a red border, a red badge ring holding an ink handset, text bars.
  if (x >= 9 && x <= 81.5 && y >= 77.4 && y <= 99.6) {
    if (x < 9.6 || x > 80.9 || y < 78 || y > 99) return RED
    const br = Math.hypot(x - 13.9, y - 81.65)
    if (br > 2.85 && br < 3.55) return RED
    if (br < 1.9 && Math.abs(x - 13.9 + (y - 81.65) * 0.6) < 0.9) return INK
    if ([83, 88.6, 93, 97.4].some((b) => y > b - 2.4 && y < b) && x > 26 && x < 70 && Math.sin(x * 2.5) > -0.1) return INK
    return PAPER
  }
  // Real-size outlines: pea, grape, loonie, egg.
  const ring = (cx: number, cy: number, rx: number, ry: number, sw: number) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
    return Math.abs(d - 1) * Math.min(rx, ry) < sw / 2
  }
  if (ring(13.5, 56.5, 4.8, 4.8, 0.6) || ring(36, 49, 10.3, 12.3, 0.6) || ring(65.5, 47.75, 13.55, 13.55, 0.6) || ring(113.9, 39, 29.1, 22.6, 1.2))
    return INK
  // Title, ruler and small text.
  if (y > 7.5 && y < 11.2 && x > 17 && x < 40 && Math.sin(x * 3) > 0) return INK
  if (Math.abs(y - 6) < 0.13 && x > 84 && x < 134) return INK
  if (y > 6 && y < 8.4 && x > 84 && x < 134 && Math.abs(x - Math.round(x)) < 0.13) return INK
  if (y > 67.8 && y < 75 && x > 12 && x < 52 && Math.sin(x * 2.7) > 0.2 && (y < 70.5 || y > 72)) return INK
  return PAPER
}

interface ObjectPaint {
  colour: (x: number, y: number) => Rgb | null
  truth: { longestMm?: number; share?: number; padMm2?: number; stainMm2?: number }
}

function clotPaint(o: ClotObject): ObjectPaint {
  const shape = blob(o.seed, o.squash)
  const pts: Point[] = []
  for (let k = 0; k < 720; k++) {
    const th = (k / 720) * Math.PI * 2
    pts.push({ x: Math.cos(th) * shape(th), y: Math.sin(th) * shape(th) })
  }
  const unit = diameter(pts).length
  const scale = o.longestMm / unit
  const hl = { x: -0.25, y: -0.3 }
  return {
    truth: { longestMm: o.longestMm },
    colour: (x, y) => {
      const dx = (x - o.at.x) / scale
      const dy = (y - o.at.y) / scale
      const rr = Math.hypot(dx, dy)
      const edge = shape(Math.atan2(dy, dx))
      if (rr > edge) return null
      const depth = rr / edge
      let c = mix(CLOT_CORE, CLOT_EDGE, depth ** 2)
      const spec = Math.hypot(dx - hl.x * edge, dy - hl.y * edge) / (0.16 * edge)
      if (spec < 1) c = mix(c, [235, 205, 210], (1 - spec) * 0.85)
      return c
    },
  }
}

/** A pad: a rounded, slightly waisted strip, with an irregular stain held inside it. */
function padPaint(o: PadObject): ObjectPaint {
  const turn = (o.turn * Math.PI) / 180
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  const local = (x: number, y: number) => {
    const dx = x - o.at.x
    const dy = y - o.at.y
    return { u: dx * cos + dy * sin, v: -dx * sin + dy * cos }
  }
  const halfL = o.length / 2
  const halfW = o.width / 2
  const inPad = (u: number, v: number) => {
    if (Math.abs(v) > halfL) return false
    const waist = 1 - 0.12 * Math.cos((Math.PI * v) / halfL) ** 2
    const endTaper = Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(v) - (halfL - halfW)) / halfW) ** 2))
    return Math.abs(u) <= halfW * waist * endTaper
  }
  const shape = blob(o.seed, 2.6)
  // Find the stain scale that gives the target share, by counting on a grid.
  const grid = 1.2
  const padCells: Point[] = []
  for (let v = -halfL; v <= halfL; v += grid) for (let u = -halfW; u <= halfW; u += grid) if (inPad(u, v)) padCells.push({ x: u, y: v })
  const stainAt = (u: number, v: number, s: number) => {
    const du = u / s
    const dv = v / s
    return Math.hypot(du, dv) <= shape(Math.atan2(dv, du) + Math.PI / 2)
  }
  const shareFor = (s: number) => padCells.filter((p) => stainAt(p.x, p.y, s)).length / padCells.length
  let lo = 0.5
  let hi = o.length
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2
    if (shareFor(mid) < o.share) lo = mid
    else hi = mid
  }
  const s = (lo + hi) / 2
  // Truth on a finer grid.
  let pad = 0
  let stained = 0
  for (let v = -halfL; v <= halfL; v += 0.4)
    for (let u = -halfW; u <= halfW; u += 0.4) {
      if (!inPad(u, v)) continue
      pad++
      if (stainAt(u, v, s)) stained++
    }
  const quilt = (u: number, v: number) => (Math.abs(((u + v) % 9) + 9) % 9 < 0.35 || Math.abs((((u - v) % 9) + 9) % 9) < 0.35 ? 0.93 : 1)
  return {
    truth: { share: stained / pad, padMm2: pad * 0.16, stainMm2: stained * 0.16 },
    colour: (x, y) => {
      const { u, v } = local(x, y)
      if (!inPad(u, v)) return null
      const q = quilt(u, v)
      const white: Rgb = [PAD_WHITE[0] * q, PAD_WHITE[1] * q, PAD_WHITE[2] * q]
      const core = Math.hypot(u, v / 2.6) / (s * 0.9)
      const stain = mix([118, 16, 24], STAIN, Math.min(1, core))
      const f = o.feather ?? 0
      if (f > 0) {
        // Distance past the true edge, mm (negative inside), along the radius.
        const du = u / s
        const dv = v / s
        const edge = shape(Math.atan2(dv, du) + Math.PI / 2)
        const past = (Math.hypot(du, dv) - edge) * s
        if (past < -f / 2) return stain
        if (past > f / 2) return white
        return mix(stain, white, (past + f / 2) / f)
      }
      return stainAt(u, v, s) ? stain : white
    },
  }
}

export function renderScene(scene: Scene): Rendered {
  const { width: W, height: H } = scene
  const obj = scene.object ? (scene.object.kind === 'clot' ? clotPaint(scene.object) : padPaint(scene.object)) : null
  const aim = scene.camera.aim ?? (scene.object ? { x: (CARD_MM.width / 2 + scene.object.at.x) / 2, y: (CARD_MM.height / 2 + scene.object.at.y) / 2 } : { x: 74, y: 52 })
  const toImage = scene.camera.cardShare === undefined ? framed(scene, aim) : cameraMap(scene.camera, W, H, aim)
  const toPlane = invertHomography(toImage)!
  const tex = valueNoise(scene.seed)
  const grain = valueNoise(scene.seed + 7)
  const rand = rng(scene.seed + 13)
  const out = new Float32Array(W * H * 3)
  const sub = [0.25, 0.75]
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      let r = 0
      let g = 0
      let b = 0
      for (const sy of sub)
        for (const sx of sub) {
          const p = applyHomography(toPlane, { x: px + sx, y: py + sy })
          let c: Rgb | null = null
          if (obj) c = obj.colour(p.x, p.y)
          if (!c && !scene.noCard) c = cardColour(p.x, p.y)
          if (!c) {
            const t = 0.85 + 0.15 * tex(p.x / 40, p.y / 40) + 0.08 * (grain(p.x / 1.5, p.y / 1.5) - 0.5)
            c = [scene.table[0] * t, scene.table[1] * t, scene.table[2] * t]
          }
          r += c[0]
          g += c[1]
          b += c[2]
        }
      const o = (py * W + px) * 3
      out[o] = r / 4
      out[o + 1] = g / 4
      out[o + 2] = b / 4
    }
  }
  const blurred = scene.blur > 0 ? boxBlur(out, W, H, scene.blur) : out
  const { level, tint, gradient, angle } = scene.light
  const ga = (angle * Math.PI) / 180
  const data = new Uint8ClampedArray(W * H * 4)
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const along = ((px - W / 2) * Math.cos(ga) + (py - H / 2) * Math.sin(ga)) / Math.max(W, H)
      const light = level * (1 + gradient * along * 2)
      const i = py * W + px
      for (let ch = 0; ch < 3; ch++) {
        const n = (rand() + rand() + rand() - 1.5) * 2 * scene.noise
        data[i * 4 + ch] = blurred[i * 3 + ch]! * light * tint[ch]! + n
      }
      data[i * 4 + 3] = 255
    }
  }
  return { image: { width: W, height: H, data }, toImage, truth: obj?.truth ?? {} }
}

/** The camera map, scaled and shifted in the image so the card and the object fill the frame. */
function framed(scene: Scene, aim: Point): Homography {
  const { width: W, height: H } = scene
  const h = cameraMap(scene.camera, W, H, aim)
  const keys: Point[] = [
    { x: 0, y: 0 },
    { x: CARD_MM.width, y: 0 },
    { x: CARD_MM.width, y: CARD_MM.height },
    { x: 0, y: CARD_MM.height },
  ]
  const o = scene.object
  if (o?.kind === 'clot') {
    const r = o.longestMm * 0.6
    keys.push({ x: o.at.x - r, y: o.at.y - r }, { x: o.at.x + r, y: o.at.y + r }, { x: o.at.x - r, y: o.at.y + r }, { x: o.at.x + r, y: o.at.y - r })
  } else if (o?.kind === 'pad') {
    const t = (o.turn * Math.PI) / 180
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const du = (u * o.width) / 2
      const dv = (v * o.length) / 2
      keys.push({ x: o.at.x + du * Math.cos(t) - dv * Math.sin(t), y: o.at.y + du * Math.sin(t) + dv * Math.cos(t) })
    }
  }
  const pts = keys.map((p) => applyHomography(h, p))
  const x0 = Math.min(...pts.map((p) => p.x))
  const x1 = Math.max(...pts.map((p) => p.x))
  const y0 = Math.min(...pts.map((p) => p.y))
  const y1 = Math.max(...pts.map((p) => p.y))
  const fill = scene.camera.fill ?? 0.88
  const s = Math.min((W * fill) / (x1 - x0), (H * fill) / (y1 - y0))
  const tx = W / 2 - s * (x0 + x1) / 2
  const ty = H / 2 - s * (y0 + y1) / 2
  // [s 0 tx; 0 s ty; 0 0 1] * h
  return [
    s * h[0] + tx * h[6],
    s * h[1] + tx * h[7],
    s * h[2] + tx * h[8],
    s * h[3] + ty * h[6],
    s * h[4] + ty * h[7],
    s * h[5] + ty * h[8],
    h[6],
    h[7],
    h[8],
  ]
}

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  const n = 2 * r + 1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let ch = 0; ch < 3; ch++) {
        let s = 0
        for (let k = -r; k <= r; k++) s += src[(y * w + Math.min(w - 1, Math.max(0, x + k))) * 3 + ch]!
        tmp[(y * w + x) * 3 + ch] = s / n
      }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let ch = 0; ch < 3; ch++) {
        let s = 0
        for (let k = -r; k <= r; k++) s += tmp[(Math.min(h - 1, Math.max(0, y + k)) * w + x) * 3 + ch]!
        out[(y * w + x) * 3 + ch] = s / n
      }
  return out
}
