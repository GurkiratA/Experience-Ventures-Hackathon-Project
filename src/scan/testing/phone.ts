import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CARD_MM } from '../cardGeometry'
import type { Point } from '../homography'
import { type RgbaImage, diameter } from '../vision'
import { readPng } from './png'
import { blob, rng, valueNoise } from './synth'

/**
 * Generated phone photos of the printed bleeding card, for testing the measuring
 * against what a real photo does to it. Test-only.
 *
 * Unlike synth.ts (a drawn card), the card here is the print file itself:
 * card-front.png and card-back.png are card/bleeding-card-letter.pdf rasterised at
 * 10 px/mm and cut on the crop marks (scripts/scan-samples/phone-photos.mjs makes
 * them). The card lies on a surface (wood, bedsheet, tile, a patterned towel) and is
 * seen by a phone-like pinhole camera held at an angle, under a coloured light with
 * an optional soft shadow and glossy highlight, possibly with a finger over an edge
 * or one edge curled up. Then the camera's own damage: lens blur, sensor noise,
 * exposure gain, gamma, JPEG with 4:2:0 chroma. Lengths on the table are millimetres,
 * the card's top left at 0,0, x right, y down, z up towards the camera.
 */

type Rgb = [number, number, number]

export type Surface = 'wood' | 'darkWood' | 'bedsheet' | 'tile' | 'towel' | 'redTowel' | 'carpet' | 'whiteCounter' | 'slate'

export interface PhoneCamera {
  /** Degrees the phone leans away from straight down. */
  tilt: number
  /** Direction the phone leans from, degrees on the table (0 = from the card's right, 90 = from below it). */
  from: number
  /** Degrees the picture is turned about the view axis (180 = card upside down). */
  roll: number
  /** Card width as a share of the image width (sets the distance). Leave out to frame everything at `fill`. */
  cardShare?: number
  /** Share of the frame the card and the object fill when framed automatically. */
  fill?: number
  /** Where the phone points, mm on the table. Defaults to the middle of the card and the object. */
  aim?: Point
  portrait?: boolean
  /** Radial lens distortion (negative = barrel); phones correct most of it. */
  k1?: number
}

export interface PhoneLight {
  /** Brightness, 1 = a bright room. Below about 0.4 the camera's gain lifts the noise. */
  level: number
  /** What is left of the light's colour after the phone's white balance. */
  tint: Rgb
  /** Brightness change across 150 mm of table, along `angle` (degrees). */
  gradient: number
  angle: number
  /** A soft shadow across the table: the side of the line through `at` facing `angle` is shaded. */
  shadow?: { at: Point; angle: number; depth: number; softMm: number }
  /** A glossy highlight, at a point on the table, radius in mm, strength 0 to 1 (1 clips to white). */
  gloss?: { at: Point; radiusMm: number; strength: number }
}

export type PhoneObject =
  | {
      kind: 'clot'
      at: Point
      longestMm: number
      squash: number
      turn: number
      seed: number
      /** Width of the translucent edge, mm. */
      rim?: number
      /** Number of small wet glints. */
      glints?: number
      /** Blood (default), ketchup (orange-red) or jam (dark berry red): the demo's stand-ins. */
      look?: 'blood' | 'ketchup' | 'jam'
    }
  | { kind: 'disc'; at: Point; /** Long and short diameters, mm. */ w: number; h: number; turn: number; colour: Rgb }
  | {
      kind: 'pad'
      at: Point
      length: number
      width: number
      turn: number
      share: number
      seed: number
      /** Width of the stain's fade into the pad, mm. */
      feather?: number
      /** Stain colour at its edge (the core is darker). Overrides `look`. */
      stain?: Rgb
      /** What the stain is: blood (default), ketchup (orange-red with a thin see-through tail) or dried blood (dark brown). */
      look?: 'blood' | 'ketchup' | 'dried'
      /** The stain's shape: one blob (default), a thick line, a zigzag, three separate patches, or a blob running to the pad's edge. */
      shape?: 'blob' | 'line' | 'zigzag' | 'patches' | 'edge'
      /** Wet and glossy: small white highlights on the stain. */
      gloss?: boolean
      /** Wings spread out at the middle, with a crease where they fold. */
      wings?: boolean
      /** Top sheet: white (default), off-white, or white with pale blue dots printed on the core. */
      top?: 'white' | 'cream' | 'printed'
      /** Embossed channels: an oval round the core and two lines along it, in shadow. */
      channels?: boolean
      /** The opened wrapper lying under the pad, its colour. */
      wrapper?: Rgb
    }

export interface PhoneShot {
  id: string
  /** What the case checks, in a few words. */
  note: string
  face: 'front' | 'back'
  surface: Surface
  object: PhoneObject | null
  camera: PhoneCamera
  light: PhoneLight
  /** Leave the card out (the "no card" case). */
  noCard?: boolean
  /** Printed on a black-and-white printer: the plum ink comes out grey. */
  greyscale?: boolean
  /** A finger lying over the card's edge: the tip's position and the direction the finger comes from. */
  finger?: { tip: Point; from: number; tone: 'light' | 'dark' }
  /** A plate on the table under the object: its centre and radius in mm, and its colour. */
  plate?: { at: Point; radiusMm: number; colour: Rgb }
  /** Scraps of paper on the card, rectangles in card mm (to cover a mark). */
  covers?: { x: number; y: number; w: number; h: number }[]
  /** The card's right edge lifts off the table, bending round a cylinder of this radius from `startMm` across. */
  curl?: { startMm: number; radiusMm: number }
  /** Lens and focus blur, Gaussian sigma in pixels at full size. */
  blur: number
  /** Sensor noise after the phone's own noise reduction, standard deviation in 0-255 levels. */
  noise: number
  /** JPEG quality, 1 to 100. */
  jpeg: number
  seed: number
}

export interface PhonePhoto {
  image: RgbaImage
  truth: { longestMm?: number; share?: number }
}

/** The photo's longest side, standing in for a phone's 4032 px (the measuring shrinks it anyway). */
export const PHONE_SIDE = 2600

// ---------------------------------------------------------------------------
// Colour

const toLinear = new Float32Array(256).map((_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})
const lin1 = (v: number) => toLinear[v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v)]!
const lin = (c: Rgb): Rgb => [lin1(c[0]), lin1(c[1]), lin1(c[2])]
const srgbOf = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055)
/** Linear 0..2 to sRGB levels, by table (4096 steps per unit is finer than a level). */
const SRGB = Float32Array.from({ length: 8193 }, (_, i) => srgbOf(i / 4096))
const toSrgb = (v: number) => (v <= 0 ? 0 : v >= 2 ? srgbOf(v) : SRGB[Math.round(v * 4096)]!)

// ---------------------------------------------------------------------------
// The printed card, from the rasterised print file

interface Texture {
  levels: { w: number; h: number; rgb: Float32Array }[]
  /** Texture pixels per mm at level 0. */
  pxPerMm: number
}

const textures = new Map<string, Texture>()

function cardTexture(face: 'front' | 'back', greyscale: boolean): Texture {
  const key = `${face}${greyscale ? '-grey' : ''}`
  const cached = textures.get(key)
  if (cached) return cached
  const png = readPng(join(dirname(fileURLToPath(import.meta.url)), `card-${face}.png`))
  const paper = lin([243, 241, 236])
  // Ink never prints as dark as the screen colour: lift it a little towards the paper.
  const inkStrength = 0.9
  let rgb = new Float32Array(png.width * png.height * 3)
  for (let i = 0; i < png.width * png.height; i++) {
    let c: Rgb = [png.data[i * 4]!, png.data[i * 4 + 1]!, png.data[i * 4 + 2]!]
    if (greyscale) {
      const g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
      c = [g, g, g]
    }
    const l = lin(c)
    for (let ch = 0; ch < 3; ch++) rgb[i * 3 + ch] = paper[ch]! * (1 - inkStrength * (1 - l[ch]!))
  }
  const levels = [{ w: png.width, h: png.height, rgb }]
  let { width: w, height: h } = png
  while (w > 64) {
    const nw = Math.floor(w / 2)
    const nh = Math.floor(h / 2)
    const next = new Float32Array(nw * nh * 3)
    for (let y = 0; y < nh; y++)
      for (let x = 0; x < nw; x++)
        for (let ch = 0; ch < 3; ch++) {
          const at = (xx: number, yy: number) => rgb[(yy * w + xx) * 3 + ch]!
          next[(y * nw + x) * 3 + ch] = (at(2 * x, 2 * y) + at(2 * x + 1, 2 * y) + at(2 * x, 2 * y + 1) + at(2 * x + 1, 2 * y + 1)) / 4
        }
    levels.push({ w: nw, h: nh, rgb: next })
    rgb = next
    w = nw
    h = nh
  }
  const tex = { levels, pxPerMm: png.width / CARD_MM.width }
  textures.set(key, tex)
  return tex
}

/** Card colour (linear) at card mm, filtered for a footprint of `mmPerPx`. */
function sampleCard(tex: Texture, x: number, y: number, mmPerPx: number, out: Float32Array) {
  const level = Math.max(0, Math.min(tex.levels.length - 1, Math.round(Math.log2(Math.max(1, mmPerPx * tex.pxPerMm)))))
  const L = tex.levels[level]!
  const s = tex.pxPerMm / 2 ** level
  const fx = Math.max(0, Math.min(L.w - 1.001, x * s - 0.5))
  const fy = Math.max(0, Math.min(L.h - 1.001, y * s - 0.5))
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const ax = fx - x0
  const ay = fy - y0
  for (let ch = 0; ch < 3; ch++) {
    const p = (xx: number, yy: number) => L.rgb[(yy * L.w + xx) * 3 + ch]!
    const top = p(x0, y0) + (p(x0 + 1, y0) - p(x0, y0)) * ax
    const bot = p(x0, y0 + 1) + (p(x0 + 1, y0 + 1) - p(x0, y0 + 1)) * ax
    out[ch] = top + (bot - top) * ay
  }
}

// ---------------------------------------------------------------------------
// Surfaces the card lies on (sRGB albedo)

function surfacePaint(kind: Surface, seed: number): (x: number, y: number) => Rgb {
  const n1 = valueNoise(seed)
  const n2 = valueNoise(seed + 1)
  const n3 = valueNoise(seed + 2)
  switch (kind) {
    case 'wood':
    case 'darkWood': {
      const [light, dark]: [Rgb, Rgb] = kind === 'wood' ? [[184, 140, 96], [146, 102, 64]] : [[104, 68, 46], [70, 44, 30]]
      return (x, y) => {
        // Grain runs along x, wavy; planks every 90 mm.
        const warp = 6 * n1(x / 80, y / 25) + 2 * n2(x / 12, y / 6)
        const ring = 0.5 + 0.5 * Math.sin(((y + warp) * 2 * Math.PI) / 3.2)
        const t = 0.55 * ring ** 3 + 0.25 * n3(x / 3, y / 0.8)
        const plank = Math.abs((((y + 1000) % 90) + 90) % 90) < 0.6 ? 0.55 : 1
        const shade = (0.92 + 0.12 * n2(Math.floor((y + 1000) / 90) * 7.3, 0.5)) * plank
        return [(light[0] + (dark[0] - light[0]) * t) * shade, (light[1] + (dark[1] - light[1]) * t) * shade, (light[2] + (dark[2] - light[2]) * t) * shade]
      }
    }
    case 'bedsheet':
      return (x, y) => {
        // Pale blue-grey cotton with soft folds and a fine weave.
        const fold = 0.86 + 0.14 * n1(x / 70, y / 40) - 0.08 * Math.abs(Math.sin((x * 0.6 + y + 40 * n2(x / 90, y / 90)) / 22))
        const weave = 0.97 + 0.03 * Math.sin(x * 9) * Math.sin(y * 9)
        const t = fold * weave
        return [214 * t, 222 * t, 232 * t]
      }
    case 'tile': {
      return (x, y) => {
        // White glazed 100 mm tiles, 3 mm grey grout.
        const gx = (((x + 1000) % 100) + 100) % 100
        const gy = (((y + 1000) % 100) + 100) % 100
        if (gx < 3 || gy < 3) {
          const t = 0.9 + 0.1 * n1(x / 2, y / 2)
          return [158 * t, 156 * t, 150 * t]
        }
        const t = 0.94 + 0.04 * n1(x / 60, y / 60) + 0.02 * n2(Math.floor((x + 1000) / 100), Math.floor((y + 1000) / 100))
        return [238 * t, 238 * t, 234 * t]
      }
    }
    case 'carpet':
      return (x, y) => {
        // Grey loop carpet flecked with beige, like a hotel or office floor.
        const fleck = n1(x / 1.3, y / 1.3)
        const tuft = 0.85 + 0.3 * n2(x / 0.5, y / 0.5)
        const patch = 0.9 + 0.2 * n3(x / 120, y / 120)
        const c: Rgb = fleck > 0.62 ? [196, 184, 166] : fleck < 0.3 ? [58, 56, 56] : [112, 108, 104]
        return [c[0] * tuft * patch, c[1] * tuft * patch, c[2] * tuft * patch]
      }
    case 'whiteCounter':
      return (x, y) => {
        // Smooth white laminate: barely any texture.
        const t = 0.97 + 0.03 * n1(x / 90, y / 90)
        return [240 * t, 240 * t, 237 * t]
      }
    case 'slate':
      return (x, y) => {
        // A dark grey stoneware plate or slate board.
        const t = 0.9 + 0.1 * n1(x / 20, y / 20) + 0.04 * (n2(x / 0.6, y / 0.6) - 0.5)
        return [50 * t, 50 * t, 56 * t]
      }
    case 'towel':
    case 'redTowel': {
      // Terry towel in wide stripes, with loop texture.
      const stripes: Rgb[] =
        kind === 'towel'
          ? [[44, 62, 98], [222, 214, 190], [200, 152, 52], [44, 62, 98], [70, 128, 130]]
          : [[222, 214, 190], [168, 36, 44], [222, 214, 190], [44, 62, 98]]
      return (x, y) => {
        const s = Math.floor(((y + 2 * n1(x / 30, y / 30) + 1000) / 18) % stripes.length)
        const c = stripes[s]!
        const loops = 0.8 + 0.2 * n2(x / 0.9, y / 0.9) + 0.06 * (n3(x / 0.35, y / 0.35) - 0.5)
        return [c[0] * loops, c[1] * loops, c[2] * loops]
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Objects beside the card

interface ObjectPaint {
  /** sRGB colour and coverage 0 to 1 at a table point, or null outside. */
  at: (x: number, y: number) => { c: Rgb; a: number } | null
  /** Distance from the object to a table point beyond which it casts no shadow, and a shadow test. */
  shadow?: (x: number, y: number) => number
  truth: { longestMm?: number; share?: number }
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function clotPaint(o: Extract<PhoneObject, { kind: 'clot' }>): ObjectPaint {
  const shape = blob(o.seed, o.squash)
  const pts: Point[] = []
  for (let k = 0; k < 1440; k++) {
    const th = (k / 1440) * Math.PI * 2
    pts.push({ x: Math.cos(th) * shape(th), y: Math.sin(th) * shape(th) })
  }
  const scale = o.longestMm / diameter(pts).length
  const turn = (o.turn * Math.PI) / 180
  const r = rng(o.seed + 5)
  const glints = Array.from({ length: o.glints ?? 3 }, () => ({ u: (r() - 0.5) * 1.1, v: (r() - 0.5) * 1.1, s: 0.04 + r() * 0.06 }))
  const rim = o.rim ?? 0.4
  const look: [Rgb, Rgb] =
    o.look === 'ketchup' ? [[170, 34, 18], [212, 74, 32]] : o.look === 'jam' ? [[96, 8, 26], [150, 18, 40]] : [[84, 6, 16], [146, 20, 30]]
  return {
    truth: { longestMm: o.longestMm },
    at: (x, y) => {
      const dx = x - o.at.x
      const dy = y - o.at.y
      const u = (dx * Math.cos(turn) + dy * Math.sin(turn)) / scale
      const v = (-dx * Math.sin(turn) + dy * Math.cos(turn)) / scale
      const rr = Math.hypot(u, v)
      const edge = shape(Math.atan2(v, u))
      if (rr > edge) return null
      const depth = rr / edge
      // Dark core, redder edge, a translucent rim the last `rim` mm.
      let c = mix(look[0], look[1], depth ** 2)
      for (const g of glints) {
        const d = Math.hypot(u - g.u * edge, v - g.v * edge) / g.s
        if (d < 1) c = mix(c, [240, 214, 216], (1 - d) ** 1.5)
      }
      const inMm = (edge - rr) * scale
      return { c, a: rim > 0 ? Math.min(1, 0.45 + (0.55 * inMm) / rim) : 1 }
    },
  }
}

function discPaint(o: Extract<PhoneObject, { kind: 'disc' }>): ObjectPaint {
  const turn = (o.turn * Math.PI) / 180
  return {
    truth: { longestMm: Math.max(o.w, o.h) },
    at: (x, y) => {
      const dx = x - o.at.x
      const dy = y - o.at.y
      const u = (dx * Math.cos(turn) + dy * Math.sin(turn)) / (o.w / 2)
      const v = (-dx * Math.sin(turn) + dy * Math.cos(turn)) / (o.h / 2)
      const rr = Math.hypot(u, v)
      if (rr > 1) return null
      // A plastic cap or a lid: slightly darker towards its rim.
      return { c: mix(o.colour, [o.colour[0] * 0.7, o.colour[1] * 0.7, o.colour[2] * 0.7], rr ** 6), a: 1 }
    },
  }
}

function padPaint(o: Extract<PhoneObject, { kind: 'pad' }>): ObjectPaint {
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
  const coreHalfWidth = (v: number) => {
    if (Math.abs(v) > halfL) return -1
    const waist = 1 - 0.12 * Math.cos((Math.PI * v) / halfL) ** 2
    const endTaper = Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(v) - (halfL - halfW)) / halfW) ** 2))
    return halfW * waist * endTaper
  }
  // Wings: flaps over the middle third, reaching out half the pad's width on each side, rounded.
  const wingHalf = o.length * 0.17
  const wingOut = o.width * 0.5
  const wingHalfWidth = (v: number) => {
    const t = Math.abs(v) / wingHalf
    return o.wings && t < 1 ? halfW * 0.9 + wingOut * Math.sqrt(1 - t * t) : -1
  }
  const halfWidth = (v: number) => Math.max(coreHalfWidth(v), wingHalfWidth(v))
  const inPad = (u: number, v: number) => Math.abs(u) <= halfWidth(v)

  // The stain as a signed distance in mm (negative inside), at scale `s`.
  const long = blob(o.seed, 2.6)
  const round = blob(o.seed + 3, 1.4)
  const blobSd = (u: number, v: number, cu: number, cv: number, s: number, shape = long, spin = 0) => {
    const du = (u - cu) / s
    const dv = (v - cv) / s
    // The blob's long axis runs along the pad, as a real stain spreads.
    return (Math.hypot(du, dv) - shape(Math.atan2(dv, du) + spin)) * s
  }
  const segment = (u: number, v: number, a: Point, b: Point) => {
    const ex = b.x - a.x
    const ey = b.y - a.y
    const t = Math.max(0, Math.min(1, ((u - a.x) * ex + (v - a.y) * ey) / (ex * ex + ey * ey)))
    return Math.hypot(u - a.x - t * ex, v - a.y - t * ey)
  }
  const along = (s: number) => Math.min(halfL * 0.85, 2 * s)
  const stainSd = (u: number, v: number, s: number): number => {
    switch (o.shape ?? 'blob') {
      case 'blob':
        return blobSd(u, v, 0, 0, s)
      case 'edge':
        return blobSd(u, v, halfW * 0.6, 0, s)
      case 'patches':
        return Math.min(
          blobSd(u, v, 0, -halfL * 0.55, s * 0.45, round, 1),
          blobSd(u, v, halfW * 0.15, 0, s * 0.5, round, 2),
          blobSd(u, v, -halfW * 0.1, halfL * 0.55, s * 0.4, round, 3),
        )
      case 'line': {
        // A thick line of it squeezed along the pad, slightly askew.
        const l = along(s)
        return segment(u, v, { x: -l * 0.12, y: -l }, { x: l * 0.12, y: l }) - s * 0.2
      }
      case 'zigzag': {
        const l = along(s)
        const a = halfW * 0.35
        const pts: Point[] = [-1, -0.5, 0, 0.5, 1].map((k, i) => ({ x: i % 2 ? a : -a, y: k * l }))
        let d = Infinity
        for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segment(u, v, pts[i]!, pts[i + 1]!))
        return d - s * 0.14
      }
    }
  }
  // Ketchup: a thinner, see-through tail smeared off to one side.
  const tailSd = (u: number, v: number, s: number) =>
    o.look === 'ketchup' ? segment(u, v, { x: 0, y: -s * 0.2 }, { x: halfW * 0.85, y: -s * 0.75 }) - s * 0.17 : Infinity

  const cells: Point[] = []
  for (let v = -halfL; v <= halfL; v += 0.5) for (let u = -halfW - wingOut; u <= halfW + wingOut; u += 0.5) if (inPad(u, v)) cells.push({ x: u, y: v })
  const shareFor = (s: number) => cells.filter((p) => stainSd(p.x, p.y, s) <= 0 || tailSd(p.x, p.y, s) <= 0).length / cells.length
  let lo = 0.5
  let hi = o.length
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2
    if (shareFor(mid) < o.share) lo = mid
    else hi = mid
  }
  const s = (lo + hi) / 2

  const looks: Record<'blood' | 'ketchup' | 'dried', Rgb> = { blood: [158, 30, 36], ketchup: [214, 78, 34], dried: [104, 40, 30] }
  const stainEdge: Rgb = o.stain ?? looks[o.look ?? 'blood']
  const stainCore: Rgb = [stainEdge[0] * 0.72, stainEdge[1] * 0.55, stainEdge[2] * 0.66]
  const tailColour: Rgb = [228, 150, 104]
  const f = o.feather ?? 0
  // Wet gloss: a few small highlights well inside the stain.
  const r = rng(o.seed + 11)
  const glints: { u: number; v: number; rad: number }[] = []
  for (let tries = 0; o.gloss && glints.length < 9 && tries < 2000; tries++) {
    const u = (r() - 0.5) * 2 * halfW
    const v = (r() - 0.5) * 2 * halfL
    if (stainSd(u, v, s) < -2) glints.push({ u, v, rad: 0.7 + r() * 1.2 })
  }
  const fibre = valueNoise(o.seed + 23)
  const tops: Record<'white' | 'cream' | 'printed', Rgb> = { white: [250, 249, 246], cream: [241, 234, 220], printed: [250, 249, 246] }
  const top = tops[o.top ?? 'white']
  const wrapHalfW = halfW + (o.wings ? wingOut : 0) + 25
  const wrapHalfL = halfL + 25

  const shadowAt = (x: number, y: number) => {
    const { u, v } = local(x - 1.2, y - 1.2)
    const hw = halfWidth(Math.max(-halfL, Math.min(halfL, v)))
    const out = Math.max(Math.abs(u) - Math.max(0, hw), Math.abs(v) - halfL)
    return out <= 0 ? 0.72 : out < 3 ? 0.72 + (0.28 * out) / 3 : 1
  }

  return {
    truth: { share: shareFor(s) },
    at: (x, y) => {
      const { u, v } = local(x, y)
      if (!inPad(u, v)) {
        if (!o.wrapper || Math.abs(u) > wrapHalfW || Math.abs(v) > wrapHalfL) return null
        // The opened plastic wrapper: folds every 60 mm, the pad's shadow on it.
        const fold = 0.92 + 0.1 * Math.cos((v * Math.PI) / 30) ** 8
        const k = fold * shadowAt(x, y)
        return { c: [o.wrapper[0] * k, o.wrapper[1] * k, o.wrapper[2] * k], a: 1 }
      }
      const core = coreHalfWidth(v)
      const onWing = Math.abs(u) > core
      let q = Math.abs((((u + v) % 9) + 9) % 9) < 0.35 || Math.abs((((u - v) % 9) + 9) % 9) < 0.35 ? 0.93 : 1
      if (o.channels && !onWing) {
        const e = Math.hypot(u / (halfW * 0.62), v / (halfL * 0.6))
        if (Math.abs(e - 1) * halfW * 0.62 < 0.6) q *= 0.76
        if (Math.abs(Math.abs(u) - core * 0.82) < 0.5 && Math.abs(v) < halfL * 0.8) q *= 0.84
      }
      if (onWing) q *= Math.abs(u) - core < 0.8 ? 0.8 : 0.95
      // Nonwoven fibres: a fine uneven texture (a real pad measured about 0.01 roughness, see measure.ts).
      q *= 1 + 0.07 * (fibre(u / 0.35, v / 0.35) - 0.5) + 0.04 * (fibre(u / 0.9 + 50, v / 0.9) - 0.5)
      // The pad's raised edge catches less light.
      q *= 0.86 + 0.14 * Math.min(1, (halfWidth(v) - Math.abs(u)) / 3)
      let white: Rgb = [top[0] * q, top[1] * q, top[2] * q]
      if (o.top === 'printed' && !onWing && Math.hypot(u / (halfW * 0.55), v / (halfL * 0.5)) < 1) {
        const gu = ((u % 4) + 4) % 4
        const gv = ((v % 4) + 4) % 4
        if (Math.hypot(gu - 2, gv - 2) < 0.9) white = [186 * q, 204 * q, 240 * q]
      }
      const sd = stainSd(u, v, s)
      const inside = Math.min(1, Math.max(0, -sd / 4))
      let stain = mix(stainEdge, stainCore, inside)
      for (const g of glints) {
        const d = Math.hypot(u - g.u, v - g.v) / g.rad
        if (d < 1) stain = mix(stain, [252, 246, 242], (1 - d) ** 1.2)
      }
      if (sd > 0 && tailSd(u, v, s) <= 0) return { c: mix(white, tailColour, 0.85), a: 1 }
      if (f > 0) {
        if (sd < -f / 2) return { c: stain, a: 1 }
        if (sd > f / 2) return { c: white, a: 1 }
        return { c: mix(stain, white, (sd + f / 2) / f), a: 1 }
      }
      return { c: sd <= 0 ? stain : white, a: 1 }
    },
    // A pad is a few mm thick: a soft shadow just outside its edge.
    shadow: shadowAt,
  }
}

function objectPaint(o: PhoneObject | null): ObjectPaint | null {
  if (!o) return null
  if (o.kind === 'clot') return clotPaint(o)
  if (o.kind === 'disc') return discPaint(o)
  return padPaint(o)
}

/** Corners of a box round the object on the table, for framing. */
function objectBox(o: PhoneObject): Point[] {
  if (o.kind === 'pad' && (o.wings || o.wrapper)) {
    // The pad's own outline, turned: a pad opened flat is wide, but not as wide as it is long.
    const hu = o.width / 2 + (o.wings ? o.width / 2 : 0) + (o.wrapper ? 25 : 0) + 5
    const hv = o.length / 2 + (o.wrapper ? 25 : 0) + 5
    const t = (o.turn * Math.PI) / 180
    return [
      [-hu, -hv],
      [hu, -hv],
      [hu, hv],
      [-hu, hv],
    ].map(([u, v]) => ({ x: o.at.x + u! * Math.cos(t) - v! * Math.sin(t), y: o.at.y + u! * Math.sin(t) + v! * Math.cos(t) }))
  }
  const r = o.kind === 'clot' ? o.longestMm * 0.6 : o.kind === 'disc' ? Math.max(o.w, o.h) * 0.6 : o.length * 0.55
  return [
    { x: o.at.x - r, y: o.at.y - r },
    { x: o.at.x + r, y: o.at.y - r },
    { x: o.at.x + r, y: o.at.y + r },
    { x: o.at.x - r, y: o.at.y + r },
  ]
}

// ---------------------------------------------------------------------------
// The camera

interface Vec {
  x: number
  y: number
  z: number
}

interface Cam {
  c: Vec
  r: Vec
  d: Vec
  f: Vec
  focal: number
  cx: number
  cy: number
  k1: number
}

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
const norm = (a: Vec): Vec => {
  const l = Math.hypot(a.x, a.y, a.z)
  return { x: a.x / l, y: a.y / l, z: a.z / l }
}

function makeCam(cam: PhoneCamera, W: number, H: number, aim: Point, distance: number): Cam {
  const t = (cam.tilt * Math.PI) / 180
  const az = (cam.from * Math.PI) / 180
  const c = { x: aim.x + distance * Math.sin(t) * Math.cos(az), y: aim.y + distance * Math.sin(t) * Math.sin(az), z: distance * Math.cos(t) }
  const f = norm(sub({ x: aim.x, y: aim.y, z: 0 }, c))
  // Image "down" is the table's +y where possible, so roll 0 shows the card upright.
  const yref = { x: 0, y: 1, z: 0 }
  let d = norm(sub(yref, { x: f.x * dot(yref, f), y: f.y * dot(yref, f), z: f.z * dot(yref, f) }))
  let r = cross(f, d)
  const ro = (cam.roll * Math.PI) / 180
  const r2 = { x: r.x * Math.cos(ro) + d.x * Math.sin(ro), y: r.y * Math.cos(ro) + d.y * Math.sin(ro), z: r.z * Math.cos(ro) + d.z * Math.sin(ro) }
  d = { x: -r.x * Math.sin(ro) + d.x * Math.cos(ro), y: -r.y * Math.sin(ro) + d.y * Math.cos(ro), z: -r.z * Math.sin(ro) + d.z * Math.cos(ro) }
  r = r2
  // A phone's main camera: about 65 degrees across the long side.
  const focal = Math.max(W, H) * 0.785
  return { c, r, d, f, focal, cx: W / 2, cy: H / 2, k1: cam.k1 ?? 0 }
}

function project(cam: Cam, p: Vec): Point {
  const v = sub(p, cam.c)
  const z = dot(v, cam.f)
  let x = dot(v, cam.r) / z
  let y = dot(v, cam.d) / z
  // Distort: undistorted -> distorted, by inverting xu = xd (1 + k1 rd²) with a few steps.
  if (cam.k1) {
    let xd = x
    let yd = y
    for (let k = 0; k < 5; k++) {
      const s = 1 + cam.k1 * (xd * xd + yd * yd)
      xd = x / s
      yd = y / s
    }
    x = xd
    y = yd
  }
  return { x: cam.cx + cam.focal * x, y: cam.cy + cam.focal * y }
}

/** The ray through a pixel, as a direction into `out` (the camera centre is cam.c). */
function ray(cam: Cam, px: number, py: number, out: Vec) {
  let x = (px - cam.cx) / cam.focal
  let y = (py - cam.cy) / cam.focal
  if (cam.k1) {
    const s = 1 + cam.k1 * (x * x + y * y)
    x *= s
    y *= s
  }
  out.x = cam.f.x + x * cam.r.x + y * cam.d.x
  out.y = cam.f.y + x * cam.r.y + y * cam.d.y
  out.z = cam.f.z + x * cam.r.z + y * cam.d.z
}

// ---------------------------------------------------------------------------
// Rendering

export function renderPhone(shot: PhoneShot, side = PHONE_SIDE): PhonePhoto {
  const W = shot.camera.portrait ? Math.round(side * 0.75) : side
  const H = shot.camera.portrait ? side : Math.round(side * 0.75)
  const obj = objectPaint(shot.object)
  const keys: Point[] = [
    { x: 0, y: 0 },
    { x: CARD_MM.width, y: 0 },
    { x: CARD_MM.width, y: CARD_MM.height },
    { x: 0, y: CARD_MM.height },
  ]
  if (shot.object) keys.push(...objectBox(shot.object))
  const aim = shot.camera.aim ?? {
    x: keys.reduce((s, p) => s + p.x, 0) / keys.length,
    y: keys.reduce((s, p) => s + p.y, 0) / keys.length,
  }
  // Distance: from the card's share of the width, or framing everything at `fill`.
  const focal = Math.max(W, H) * 0.785
  let distance = (focal * CARD_MM.width) / ((shot.camera.cardShare ?? 0.5) * W)
  if (shot.camera.cardShare === undefined) {
    const fill = shot.camera.fill ?? 0.85
    for (let k = 0; k < 4; k++) {
      const cam = makeCam(shot.camera, W, H, aim, distance)
      const pts = keys.map((p) => project(cam, { x: p.x, y: p.y, z: 0 }))
      const spanX = Math.max(...pts.map((p) => Math.abs(p.x - W / 2))) * 2
      const spanY = Math.max(...pts.map((p) => Math.abs(p.y - H / 2))) * 2
      distance *= Math.max(spanX / (W * fill), spanY / (H * fill))
    }
  }
  const cam = makeCam(shot.camera, W, H, aim, distance)
  const tex = shot.noCard ? null : cardTexture(shot.face, shot.greyscale ?? false)
  const surface = surfacePaint(shot.surface, shot.seed)
  const L = shot.light
  const tint = L.tint
  const ga = (L.angle * Math.PI) / 180
  const shadow = L.shadow
  const sa = shadow ? (shadow.angle * Math.PI) / 180 : 0
  const finger = shot.finger
  const fa = finger ? (finger.from * Math.PI) / 180 : 0
  const skin: Rgb = finger?.tone === 'dark' ? [128, 80, 58] : [226, 176, 150]
  const curl = shot.curl
  const card = new Float32Array(3)
  const dir: Vec = { x: 0, y: 0, z: 0 }
  const out = new Float32Array(W * H * 3)

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      ray(cam, px + 0.5, py + 0.5, dir)
      // Hit the table (z = 0) first, then, for a curled card, walk onto the lifted paper.
      let t = -cam.c.z / dir.z
      let X = cam.c.x + t * dir.x
      let Y = cam.c.y + t * dir.y
      let u = X
      let onCard = false
      if (tex) {
        if (curl && X > curl.startMm && Y >= 0 && Y <= CARD_MM.height) {
          // Paper bent round a cylinder: height z(X) = R - sqrt(R² - (X - start)²).
          for (let k = 0; k < 8; k++) {
            const dx = Math.min(curl.radiusMm, X - curl.startMm)
            const z = dx > 0 ? curl.radiusMm - Math.sqrt(curl.radiusMm ** 2 - dx * dx) : 0
            t = (z - cam.c.z) / dir.z
            X = cam.c.x + t * dir.x
            Y = cam.c.y + t * dir.y
          }
          const dx = Math.max(0, Math.min(curl.radiusMm * 0.999, X - curl.startMm))
          u = curl.startMm + curl.radiusMm * Math.asin(dx / curl.radiusMm)
          if (u > CARD_MM.width || X <= curl.startMm) {
            // Past the lifted edge: the table beneath.
            t = -cam.c.z / dir.z
            X = cam.c.x + t * dir.x
            Y = cam.c.y + t * dir.y
            u = X
          }
        }
        onCard = u >= 0 && u <= CARD_MM.width && Y >= 0 && Y <= CARD_MM.height
      }
      let c: Rgb
      let lit = 1
      const fingerHit = finger && fingerAt(X, Y, finger.tip, fa)
      if (fingerHit) {
        const shade = 0.75 + 0.25 * fingerHit
        c = [skin[0] * shade, skin[1] * shade, skin[2] * shade]
        const l = lin(c)
        writeLit(out, (py * W + px) * 3, l, L, tint, ga, sa, X, Y, aim, shadow, 1)
        continue
      }
      if (onCard && tex) {
        const covered = shot.covers?.some((r) => u >= r.x && u <= r.x + r.w && Y >= r.y && Y <= r.y + r.h)
        if (covered) {
          const l = lin([236, 234, 228])
          writeLit(out, (py * W + px) * 3, l, L, tint, ga, sa, X, Y, aim, shadow, 1)
          continue
        }
        // A pixel's footprint: t / focal across the ray, stretched by the slant (close enough to pick a mip level).
        const mmPerPx = t / cam.focal / Math.sqrt(Math.max(0.1, Math.abs(dir.z) / Math.hypot(dir.x, dir.y, dir.z)))
        sampleCard(tex, u, Y, mmPerPx, card)
        writeLit(out, (py * W + px) * 3, [card[0]!, card[1]!, card[2]!], L, tint, ga, sa, X, Y, aim, shadow, 1)
        continue
      }
      let base = surface(X, Y)
      if (shot.plate) {
        // A plate: its rim a little darker, a soft shadow just outside it.
        const pl = shot.plate
        const d = Math.hypot(X - pl.at.x, Y - pl.at.y) / pl.radiusMm
        if (d <= 1) base = d > 0.82 ? mix(pl.colour, [pl.colour[0] * 0.86, pl.colour[1] * 0.86, pl.colour[2] * 0.86], (d - 0.82) / 0.18) : pl.colour
        else if (d < 1.04) lit *= 0.8 + (0.2 * (d - 1)) / 0.04
      }
      c = base
      if (obj) {
        const hit = obj.at(X, Y)
        if (hit) c = mix(base, hit.c, hit.a)
        else if (obj.shadow) lit = obj.shadow(X, Y)
      }
      // The card is a fraction of a mm thick: a hairline of shadow along its edge.
      if (tex && !onCard) {
        const ox = Math.max(-u, u - CARD_MM.width, 0)
        const oy = Math.max(-Y, Y - CARD_MM.height, 0)
        const away = Math.hypot(ox, oy)
        if (away < 0.8) lit *= 0.82 + 0.18 * (away / 0.8)
      }
      writeLit(out, (py * W + px) * 3, lin(c), L, tint, ga, sa, X, Y, aim, shadow, lit)
    }
  }

  // Glossy highlight: the lamp's reflection, added on top (it washes out the ink under it).
  if (L.gloss) {
    const g = L.gloss
    const centre = project(cam, { x: g.at.x, y: g.at.y, z: 0 })
    const edge = project(cam, { x: g.at.x + g.radiusMm, y: g.at.y, z: 0 })
    const rpx = Math.hypot(edge.x - centre.x, edge.y - centre.y)
    const x0 = Math.max(0, Math.floor(centre.x - 3 * rpx))
    const x1 = Math.min(W - 1, Math.ceil(centre.x + 3 * rpx))
    const y0 = Math.max(0, Math.floor(centre.y - 3 * rpx))
    const y1 = Math.min(H - 1, Math.ceil(centre.y + 3 * rpx))
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const d2 = ((x - centre.x) ** 2 + (y - centre.y) ** 2) / (rpx * rpx)
        const add = g.strength * L.level * Math.exp(-d2 * 1.5)
        for (let ch = 0; ch < 3; ch++) out[(y * W + x) * 3 + ch]! += add
      }
  }

  const blurred = shot.blur > 0 ? gaussianBlur(out, W, H, shot.blur) : out
  // Exposure: the phone lifts a dim scene (and its noise) towards normal brightness.
  const gain = Math.min(2.6, 0.95 / Math.max(0.2, L.level))
  const rand = rng(shot.seed * 7 + 3)
  const gauss = () => (rand() + rand() + rand() + rand() - 2) * 1.732
  const noise = shot.noise * Math.sqrt(gain)
  const data = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < W * H; i++) {
    const luma = gauss() * noise
    for (let ch = 0; ch < 3; ch++) data[i * 4 + ch] = toSrgb(blurred[i * 3 + ch]! * gain) + luma + gauss() * noise * 0.5
    data[i * 4 + 3] = 255
  }
  const image = jpegRoundTrip({ width: W, height: H, data }, shot.jpeg)
  return { image, truth: obj?.truth ?? {} }
}

function writeLit(
  out: Float32Array,
  o: number,
  albedo: Rgb | number[],
  L: PhoneLight,
  tint: Rgb,
  ga: number,
  sa: number,
  X: number,
  Y: number,
  aim: Point,
  shadow: PhoneLight['shadow'],
  lit: number,
) {
  let e = L.level * lit * (1 + (L.gradient * ((X - aim.x) * Math.cos(ga) + (Y - aim.y) * Math.sin(ga))) / 150)
  if (shadow) {
    const d = (X - shadow.at.x) * Math.cos(sa) + (Y - shadow.at.y) * Math.sin(sa)
    const s = Math.min(1, Math.max(0, 0.5 + d / shadow.softMm))
    const smooth = s * s * (3 - 2 * s)
    e *= 1 - shadow.depth * smooth
  }
  for (let ch = 0; ch < 3; ch++) out[o + ch] = albedo[ch]! * e * tint[ch]!
}

/** 0 outside the finger, else 0..1 across it (rounder in the middle), for shading. */
function fingerAt(x: number, y: number, tip: Point, from: number): number {
  // A capsule 17 mm wide from the tip back 120 mm towards `from`.
  const ux = Math.cos(from)
  const uy = Math.sin(from)
  const dx = x - tip.x
  const dy = y - tip.y
  const along = Math.max(0, Math.min(120, dx * ux + dy * uy))
  const px = tip.x + along * ux
  const py = tip.y + along * uy
  const d = Math.hypot(x - px, y - py)
  return d <= 8.5 ? Math.sqrt(1 - (d / 8.5) ** 2) : 0
}

function gaussianBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.ceil(sigma * 3)
  const k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)))
  const ks = k.reduce((s, v) => s + v, 0)
  const kern = Float32Array.from(k, (v) => v / ks)
  const pass = (from: Float32Array, n: number, lines: number, at: (line: number, i: number) => number) => {
    const to = new Float32Array(from.length)
    const idx = new Int32Array(n + 2 * r)
    for (let line = 0; line < lines; line++) {
      for (let i = -r; i < n + r; i++) idx[i + r] = at(line, Math.min(n - 1, Math.max(0, i))) * 3
      for (let i = 0; i < n; i++) {
        let a = 0
        let b = 0
        let c = 0
        for (let j = 0; j <= 2 * r; j++) {
          const o = idx[i + j]!
          const kv = kern[j]!
          a += from[o]! * kv
          b += from[o + 1]! * kv
          c += from[o + 2]! * kv
        }
        const o = idx[i + r]!
        to[o] = a
        to[o + 1] = b
        to[o + 2] = c
      }
    }
    return to
  }
  const across = pass(src, w, h, (y, x) => y * w + x)
  return pass(across, h, w, (x, y) => y * w + x)
}

// ---------------------------------------------------------------------------
// JPEG: what the phone's encoder loses (YCbCr, 4:2:0 chroma, 8 x 8 DCT, quantised)

const LUMA_Q = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109,
  103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
]
const CHROMA_Q = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
]
const COS = Array.from({ length: 64 }, (_, i) => {
  const x = i >> 3
  const u = i & 7
  return Math.cos(((2 * x + 1) * u * Math.PI) / 16) * (u === 0 ? Math.SQRT1_2 : 1) * 0.5
})

function quantTable(base: number[], quality: number): number[] {
  const q = Math.max(1, Math.min(100, quality))
  const s = q < 50 ? 5000 / q : 200 - 2 * q
  return base.map((b) => Math.max(1, Math.min(255, Math.floor((b * s + 50) / 100))))
}

/** Quantises one plane in 8 x 8 blocks in place (separable DCT: rows, then columns). */
function dctPlane(p: Float32Array, w: number, h: number, table: number[]) {
  const block = new Float64Array(64)
  const tmp = new Float64Array(64)
  const coef = new Float64Array(64)
  for (let by = 0; by < h; by += 8)
    for (let bx = 0; bx < w; bx += 8) {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) block[y * 8 + x] = p[Math.min(h - 1, by + y) * w + Math.min(w - 1, bx + x)]! - 128
      // Forward: along each row (x -> u), then down each column (y -> v), then quantise.
      for (let y = 0; y < 8; y++)
        for (let u = 0; u < 8; u++) {
          let s = 0
          for (let x = 0; x < 8; x++) s += block[y * 8 + x]! * COS[x * 8 + u]!
          tmp[y * 8 + u] = s
        }
      for (let v = 0; v < 8; v++)
        for (let u = 0; u < 8; u++) {
          let s = 0
          for (let y = 0; y < 8; y++) s += tmp[y * 8 + u]! * COS[y * 8 + v]!
          const q = table[v * 8 + u]!
          coef[v * 8 + u] = Math.round(s / q) * q
        }
      // Inverse: columns (v -> y), then rows (u -> x).
      for (let y = 0; y < 8; y++)
        for (let u = 0; u < 8; u++) {
          let s = 0
          for (let v = 0; v < 8; v++) s += coef[v * 8 + u]! * COS[y * 8 + v]!
          tmp[y * 8 + u] = s
        }
      for (let y = 0; y < 8; y++) {
        if (by + y >= h) break
        for (let x = 0; x < 8; x++) {
          if (bx + x >= w) break
          let s = 0
          for (let u = 0; u < 8; u++) s += tmp[y * 8 + u]! * COS[x * 8 + u]!
          p[(by + y) * w + bx + x] = s + 128
        }
      }
    }
}

export function jpegRoundTrip(img: RgbaImage, quality: number): RgbaImage {
  const { width: w, height: h, data } = img
  const Y = new Float32Array(w * h)
  const cw = Math.ceil(w / 2)
  const ch = Math.ceil(h / 2)
  const Cb = new Float32Array(cw * ch)
  const Cr = new Float32Array(cw * ch)
  const count = new Float32Array(cw * ch)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const r = data[i * 4]!
      const g = data[i * 4 + 1]!
      const b = data[i * 4 + 2]!
      Y[i] = 0.299 * r + 0.587 * g + 0.114 * b
      const j = (y >> 1) * cw + (x >> 1)
      Cb[j]! += 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
      Cr[j]! += 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
      count[j]! += 1
    }
  for (let j = 0; j < cw * ch; j++) {
    Cb[j]! /= count[j]!
    Cr[j]! /= count[j]!
  }
  dctPlane(Y, w, h, quantTable(LUMA_Q, quality))
  dctPlane(Cb, cw, ch, quantTable(CHROMA_Q, quality))
  dctPlane(Cr, cw, ch, quantTable(CHROMA_Q, quality))
  const out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      // Chroma back up with bilinear interpolation, as decoders do.
      const fx = Math.max(0, Math.min(cw - 1, (x - 0.5) / 2))
      const fy = Math.max(0, Math.min(ch - 1, (y - 0.5) / 2))
      const x0 = Math.floor(fx)
      const y0 = Math.floor(fy)
      const x1 = Math.min(cw - 1, x0 + 1)
      const y1 = Math.min(ch - 1, y0 + 1)
      const ax = fx - x0
      const ay = fy - y0
      const bil = (p: Float32Array) =>
        (p[y0 * cw + x0]! * (1 - ax) + p[y0 * cw + x1]! * ax) * (1 - ay) + (p[y1 * cw + x0]! * (1 - ax) + p[y1 * cw + x1]! * ax) * ay
      const cb = bil(Cb) - 128
      const cr = bil(Cr) - 128
      out[i * 4] = Y[i]! + 1.402 * cr
      out[i * 4 + 1] = Y[i]! - 0.344136 * cb - 0.714136 * cr
      out[i * 4 + 2] = Y[i]! + 1.772 * cb
      out[i * 4 + 3] = 255
    }
  return { width: w, height: h, data: out }
}

/** Shrinks a picture by averaging the source pixels under each output pixel (like a browser's high-quality drawImage). */
export function resizeArea(img: RgbaImage, scale: number): RgbaImage {
  if (scale >= 1) return img
  const { width: w, height: h, data } = img
  const W = Math.max(1, Math.round(w * scale))
  const H = Math.max(1, Math.round(h * scale))
  const sx = w / W
  const sy = h / H
  const out = new Uint8ClampedArray(W * H * 4)
  const acc = new Float64Array(4)
  for (let Y = 0; Y < H; Y++) {
    const y0 = Y * sy
    const y1 = y0 + sy
    for (let X = 0; X < W; X++) {
      const x0 = X * sx
      const x1 = x0 + sx
      acc.fill(0)
      let total = 0
      for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
        const wy = Math.min(y1, y + 1) - Math.max(y0, y)
        for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
          const wgt = wy * (Math.min(x1, x + 1) - Math.max(x0, x))
          const o = (y * w + x) * 4
          for (let c = 0; c < 4; c++) acc[c]! += data[o + c]! * wgt
          total += wgt
        }
      }
      for (let c = 0; c < 4; c++) out[(Y * W + X) * 4 + c] = acc[c]! / total
    }
  }
  return { width: W, height: H, data: out }
}
