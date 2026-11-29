import { CARD_MM } from '../cardGeometry'
import { measureAtPhotoSize } from '../measure'
import { clotStepFor, padFillFor } from '../steps'
import type { RgbaImage } from '../vision'
import { type PhoneLight, type PhoneShot, renderPhone, resizeArea } from './phone'

/**
 * The phone-photo cases: each one thing a real first photo of the printed card
 * could do, with what the measuring must do about it. Rendered by phone.ts from
 * the print file itself. scripts/scan-samples/phone-photos.mjs runs them all and
 * prints the table; phonePhotos.test.ts holds the outcomes as tests.
 */

export type Expect =
  /** Must measure (or say it is too close to a step edge to call); never a wrong step. */
  | 'measure'
  /** Must refuse: the card cannot be trusted in this photo. */
  | 'refuse'
  /** Either is fine, but never a wrong answer shown as sure. */
  | 'either'

export interface PhoneCase {
  shot: PhoneShot
  expect: Expect
}

/** The cases by id, for tests. */
export function phoneCase(id: string): PhoneCase {
  const c = PHONE_CASES.find((p) => p.shot.id === id)
  if (!c) throw new Error(`phoneCases: no case "${id}"`)
  return c
}

const LIGHT = {
  daylight: { level: 1, tint: [1, 1, 1], gradient: 0.15, angle: 30 },
  /** A warm bulb, after the phone's white balance has taken out most of it. */
  yellow: { level: 0.8, tint: [1, 0.84, 0.6], gradient: 0.25, angle: 140 },
  /** A dim bedroom at night: the phone's gain lifts it and its noise. */
  dim: { level: 0.28, tint: [1, 0.9, 0.74], gradient: 0.3, angle: 220 },
} satisfies Record<string, PhoneLight>

/** A clot this wide, this far to the right of the card. */
const clotRight = (longestMm: number, seed: number, gap = 22) =>
  ({ kind: 'clot', at: { x: CARD_MM.width + gap + longestMm / 2, y: 55 }, longestMm, squash: 0.72, turn: seed * 37, seed }) as const
const clotBelow = (longestMm: number, seed: number, gap = 20) =>
  ({ kind: 'clot', at: { x: 74, y: CARD_MM.height + gap + longestMm / 2 }, longestMm, squash: 0.75, turn: seed * 23, seed }) as const
/** A 230 x 72 mm pad standing upright to the right of the card. */
const padRight = (share: number, seed: number) =>
  ({ kind: 'pad', at: { x: CARD_MM.width + 22 + 36, y: 52 }, length: 230, width: 72, turn: 4, share, seed, feather: 1.2 }) as const

type PadObject = Extract<PhoneShot['object'], { kind: 'pad' }>
/**
 * A pad as it really looks: opened flat with its wings out, embossed channels,
 * standing upright to the right of the card with a clear gap (wider with a wrapper under it).
 */
const realPad = (share: number, seed: number, more: Partial<PadObject> = {}): PadObject => {
  const wings = more.wings ?? true
  const reach = 36 + (wings ? 36 : 0) + (more.wrapper ? 25 : 0)
  return { kind: 'pad', at: { x: CARD_MM.width + 24 + reach, y: 52 }, length: 230, width: 72, turn: 4, share, seed, feather: 0.8, wings, channels: true, ...more }
}
/** A clot (or the demo's ketchup or jam) on a plate to the right of the card. */
const onPlate = (longestMm: number, seed: number, look: 'blood' | 'ketchup' | 'jam', colour: [number, number, number]) => ({
  object: { kind: 'clot', at: { x: CARD_MM.width + 82, y: 55 }, longestMm, squash: 0.78, turn: seed * 29, seed, look, glints: 4 } as const,
  plate: { at: { x: CARD_MM.width + 82, y: 55 }, radiusMm: 72, colour },
})
const DARK_PLATE: [number, number, number] = [46, 46, 52]
const WHITE_PLATE: [number, number, number] = [246, 246, 243]

function shot(id: string, note: string, over: Partial<PhoneShot>, seed: number): PhoneShot {
  return {
    id,
    note,
    face: 'front',
    surface: 'wood',
    object: clotRight(31, seed),
    camera: { tilt: 15, from: 60, roll: 0 },
    light: LIGHT.daylight,
    blur: 0.9,
    noise: 2,
    jpeg: 88,
    seed,
    ...over,
  }
}

export const PHONE_CASES: PhoneCase[] = [
  // Clots and red objects of known size, on everyday surfaces.
  { expect: 'measure', shot: shot('wood-loonie', 'clot 31 mm on a wooden table, daylight', {}, 1) },
  { expect: 'either', shot: shot('sheet-pea', 'clot 11 mm on a pale bedsheet, phone turned', { surface: 'bedsheet', object: clotRight(11, 2), camera: { tilt: 25, from: 120, roll: 25 } }, 2) },
  { expect: 'either', shot: shot('tile-grape-yellow', 'clot 21 mm on white bathroom tile, warm bulb', { surface: 'tile', object: clotRight(21, 3), light: LIGHT.yellow }, 3) },
  { expect: 'measure', shot: shot('towel-loonie-dim', 'clot 33 mm on a striped towel, dim room', { surface: 'towel', object: clotRight(33, 4), light: LIGHT.dim, noise: 4 }, 4) },
  { expect: 'measure', shot: shot('darkwood-grape-yellow', 'clot 22 mm on dark wood, warm bulb', { surface: 'darkWood', object: clotRight(22, 5), light: LIGHT.yellow }, 5) },
  { expect: 'measure', shot: shot('wood-egg-far', 'clot 50 mm, card a quarter of the frame width', { object: clotRight(50, 6), camera: { tilt: 20, from: 80, roll: -10, cardShare: 0.25 } }, 6) },
  {
    expect: 'measure',
    shot: shot('portrait-close-big', 'clot 66 mm below the card, portrait, card fills the width', { object: clotBelow(66, 7), camera: { tilt: 12, from: 90, roll: 0, portrait: true, cardShare: 0.82 } }, 7),
  },
  { expect: 'measure', shot: shot('upside-down', 'clot 46 mm, phone upside down', { object: clotRight(46, 8), camera: { tilt: 18, from: 200, roll: 180 } }, 8) },
  { expect: 'measure', shot: shot('portrait-turned', 'clot 13 mm on a towel, portrait, turned 90 degrees', { surface: 'towel', object: clotRight(13, 9), camera: { tilt: 20, from: 30, roll: 90, portrait: true } }, 9) },
  {
    expect: 'measure',
    shot: shot('soft-shadow', 'clot 30 mm, a soft shadow across the card', { object: clotRight(30, 10), light: { ...LIGHT.daylight, shadow: { at: { x: 74, y: 52 }, angle: 20, depth: 0.55, softMm: 30 } } }, 10),
  },
  { expect: 'measure', shot: shot('blurry', 'clot 19 mm, slightly out of focus', { object: clotRight(19, 11), blur: 2.6 }, 11) },
  { expect: 'measure', shot: shot('jpeg-heavy', 'clot 48 mm on a towel, heavy JPEG and noise', { surface: 'towel', object: clotRight(48, 12), jpeg: 30, noise: 4 }, 12) },
  {
    expect: 'measure',
    shot: shot('gloss-middle', 'clot 34 mm, a lamp glare in the middle of the card', { object: clotRight(34, 13), light: { ...LIGHT.yellow, gloss: { at: { x: 80, y: 50 }, radiusMm: 20, strength: 0.9 } } }, 13),
  },
  { expect: 'measure', shot: shot('finger-light', 'clot 30 mm, a light finger over the bottom edge', { object: clotRight(30, 14), finger: { tip: { x: 60, y: 98 }, from: 95, tone: 'light' } }, 14) },
  {
    expect: 'measure',
    shot: shot('finger-dark', 'clot 14 mm below the card, a dark finger over the right edge', { object: clotBelow(14, 15), finger: { tip: { x: 138, y: 52 }, from: 5, tone: 'dark' } }, 15),
  },
  { expect: 'measure', shot: shot('curl-gentle', 'clot 30 mm, right edge lifted about 4 mm', { object: clotRight(30, 16), curl: { startMm: 118, radiusMm: 120 } }, 16) },
  { expect: 'either', shot: shot('curl-medium', 'clot 30 mm, right edge lifted about 6 mm', { object: clotRight(30, 17), curl: { startMm: 118, radiusMm: 80 } }, 17) },
  {
    expect: 'measure',
    shot: shot('red-cap', 'bright red cap 30 mm on wood', { object: { kind: 'disc', at: { x: 190, y: 50 }, w: 30, h: 30, turn: 0, colour: [204, 30, 34] } }, 18),
  },
  {
    expect: 'measure',
    shot: shot('dark-red-lid', 'dark red lid 45 mm on wood, warm bulb', { light: LIGHT.yellow, object: { kind: 'disc', at: { x: 200, y: 58 }, w: 45, h: 45, turn: 0, colour: [112, 14, 26] } }, 19),
  },
  {
    expect: 'either',
    shot: shot('red-oval-tile', 'dark red oval 20 x 14 mm on white tile', { surface: 'tile', object: { kind: 'disc', at: { x: 180, y: 40 }, w: 20, h: 14, turn: 30, colour: [130, 18, 28] } }, 20),
  },
  { expect: 'measure', shot: shot('back-face', 'clot 30 mm beside the back of the card', { face: 'back', object: clotRight(30, 21) }, 21) },
  { expect: 'measure', shot: shot('greyscale-print', 'clot 30 mm, card printed in black and white, warm bulb', { greyscale: true, object: clotRight(30, 22), light: LIGHT.yellow }, 22) },
  { expect: 'measure', shot: shot('lens-barrel', 'clot 52 mm, card near the frame corner, lens distortion', { object: clotRight(52, 23), camera: { tilt: 10, from: 0, roll: 5, k1: -0.04, aim: { x: 190, y: 90 }, cardShare: 0.4 } }, 23) },
  { expect: 'measure', shot: shot('steep-angle', 'clot 52 mm, phone at 45 degrees', { object: clotRight(52, 24), camera: { tilt: 45, from: 100, roll: 0 } }, 24) },
  { expect: 'measure', shot: shot('close-small', 'clot 10 mm, card 60% of the frame', { object: clotRight(10, 25, 15), camera: { tilt: 12, from: 60, roll: 0, cardShare: 0.6 } }, 25) },

  // Pads with a known stained share.
  { expect: 'measure', shot: shot('pad-light-wood', 'pad 10% stained on wood', { object: padRight(0.1, 31), camera: { tilt: 15, from: 70, roll: 0 } }, 31) },
  { expect: 'measure', shot: shot('pad-medium-towel', 'pad 42% stained on a towel, warm bulb', { surface: 'towel', object: padRight(0.42, 32), light: LIGHT.yellow }, 32) },
  { expect: 'measure', shot: shot('pad-soaked-dim', 'pad 85% stained, dim room', { object: padRight(0.85, 33), light: LIGHT.dim, noise: 4 }, 33) },
  { expect: 'measure', shot: shot('pad-brown', 'pad 30% stained, older brownish blood', { object: { ...padRight(0.3, 34), stain: [122, 46, 36] } }, 34) },
  { expect: 'either', shot: shot('pad-tile', 'pad 50% stained on white tile', { surface: 'tile', object: padRight(0.5, 35) }, 35) },
  { expect: 'either', shot: shot('pad-bedsheet', 'pad 30% stained on a pale bedsheet', { surface: 'bedsheet', object: padRight(0.3, 36) }, 36) },

  // Pads as they really look, with stains as they really look (ketchup is the demo's stand-in).
  { expect: 'measure', shot: shot('pad-ketchup-carpet', 'winged pad, glossy ketchup 14%, grey carpet', { surface: 'carpet', object: realPad(0.14, 61, { look: 'ketchup', gloss: true, feather: 0.3 }) }, 61) },
  { expect: 'measure', shot: shot('pad-ketchup-line', 'winged pad, a thick line of ketchup 6%, wood', { object: realPad(0.06, 62, { look: 'ketchup', shape: 'line', feather: 0.3 }) }, 62) },
  { expect: 'measure', shot: shot('pad-zigzag-towel', 'off-white pad, zigzag of blood 10%, towel', { surface: 'towel', object: realPad(0.1, 63, { shape: 'zigzag', top: 'cream' }) }, 63) },
  { expect: 'measure', shot: shot('pad-patches-darkwood', 'printed pad, three patches 30%, dark wood', { surface: 'darkWood', object: realPad(0.3, 64, { shape: 'patches', top: 'printed' }) }, 64) },
  { expect: 'measure', shot: shot('pad-wet-gloss', 'wet glossy stain 45% with highlights, warm bulb', { light: LIGHT.yellow, object: realPad(0.45, 65, { gloss: true }) }, 65) },
  { expect: 'measure', shot: shot('pad-dried', 'dark dried stain 25%, no wings', { object: realPad(0.25, 66, { look: 'dried', wings: false }) }, 66) },
  { expect: 'measure', shot: shot('pad-stain-to-edge', 'stain 30% running to the pad edge, wood', { object: realPad(0.3, 67, { shape: 'edge' }) }, 67) },
  { expect: 'measure', shot: shot('pad-wrapper-lilac', 'pad 12% on its lilac wrapper, carpet', { surface: 'carpet', object: realPad(0.12, 68, { wrapper: [176, 150, 206] }) }, 68) },
  { expect: 'measure', shot: shot('pad-wrapper-teal', 'pad, ketchup 40%, on its teal wrapper, dark wood', { surface: 'darkWood', object: realPad(0.4, 69, { look: 'ketchup', feather: 0.3, wrapper: [70, 160, 165] }), camera: { tilt: 15, from: 60, roll: 0, cardShare: 0.36 } }, 69) },
  { expect: 'measure', shot: shot('pad-printed-soaked-dim', 'printed pad soaked 85%, dim room', { object: realPad(0.85, 70, { top: 'printed' }), light: LIGHT.dim, noise: 4 }, 70) },
  { expect: 'either', shot: shot('pad-wrapper-pink', 'pad 15% on a pink wrapper', { object: realPad(0.15, 71, { wrapper: [236, 150, 186] }) }, 71) },

  // The demo's clot: a blob of ketchup or jam on a plate.
  { expect: 'measure', shot: shot('ketchup-dark-plate', 'ketchup blob 34 mm on a dark plate', onPlate(34, 72, 'ketchup', DARK_PLATE), 72) },
  { expect: 'measure', shot: shot('jam-dark-plate', 'jam blob 22 mm on a dark plate, warm bulb', { ...onPlate(22, 73, 'jam', DARK_PLATE), light: LIGHT.yellow }, 73) },

  // Light surfaces.
  { expect: 'measure', shot: shot('ketchup-white-plate', 'ketchup blob 38 mm on a white plate', onPlate(38, 74, 'ketchup', WHITE_PLATE), 74) },
  { expect: 'measure', shot: shot('clot-white-counter', 'clot 28 mm on a white counter', { surface: 'whiteCounter', object: clotRight(28, 75) }, 75) },
  { expect: 'measure', shot: shot('ketchup-white-counter', 'ketchup blob 50 mm on a white counter', { surface: 'whiteCounter', object: { ...clotRight(50, 76), look: 'ketchup' } }, 76) },
  { expect: 'either', shot: shot('pad-white-counter', 'winged pad, ketchup 15%, white counter', { surface: 'whiteCounter', object: realPad(0.15, 77, { look: 'ketchup', feather: 0.3 }) }, 77) },
  { expect: 'either', shot: shot('pad-white-counter-blood', 'pad, blood 40%, white counter', { surface: 'whiteCounter', object: realPad(0.4, 78, { wings: false }) }, 78) },

  // Things that must not give a confident wrong answer.
  { expect: 'either', shot: shot('red-towel', 'clot 30 mm on a towel with a red stripe', { surface: 'redTowel', object: clotRight(30, 41) }, 41) },
  { expect: 'either', shot: shot('gloss-on-mark', 'clot 30 mm, glare right over one corner mark', { object: clotRight(30, 42), light: { ...LIGHT.daylight, gloss: { at: { x: 143.5, y: 4.5 }, radiusMm: 7, strength: 1.4 } } }, 42) },
  { expect: 'either', shot: shot('card-tiny', 'clot 30 mm, card an eighth of the frame width', { object: clotRight(30, 43), camera: { tilt: 15, from: 60, roll: 0, cardShare: 0.12 } }, 43) },

  // Harder: where a real photo is most likely to mislead.
  { expect: 'either', shot: shot('near-grape-loonie', 'clot 25 mm, right at the grape-loonie edge: she should choose', { object: clotRight(25, 44) }, 44) },
  { expect: 'either', shot: shot('near-egg', 'clot 43 mm, right at the loonie-egg edge: she should choose', { object: clotRight(43, 45) }, 45) },
  { expect: 'either', shot: shot('curl-strong', 'clot 30 mm, right edge lifted about 10 mm (thin paper)', { object: clotRight(30, 46), curl: { startMm: 118, radiusMm: 50 } }, 46) },
  {
    expect: 'either',
    shot: shot('dim-dark-egg', 'clot 62 mm, very dark, on dark wood in a dim room', { surface: 'darkWood', object: clotRight(62, 47), light: { ...LIGHT.dim, level: 0.2 }, noise: 5 }, 47),
  },
  {
    expect: 'either',
    shot: shot('glare-on-clot', 'clot 45 mm with lamp glare across it', { object: clotRight(45, 48), light: { ...LIGHT.yellow, gloss: { at: { x: 148 + 22 + 22, y: 50 }, radiusMm: 12, strength: 1.2 } } }, 48),
  },
  {
    expect: 'measure',
    shot: shot('shadow-edge-on-clot', 'clot 36 mm with a shadow edge across it', { object: clotRight(36, 49), light: { ...LIGHT.daylight, shadow: { at: { x: 188, y: 55 }, angle: 0, depth: 0.6, softMm: 6 } } }, 49),
  },

  // Pictures that must be refused.
  { expect: 'refuse', shot: shot('no-card', 'clot 30 mm, no card in the picture', { noCard: true }, 51) },
  { expect: 'refuse', shot: shot('card-edge-out', 'clot 30 mm, the card\'s left edge just out of the frame', { object: clotRight(30, 52), camera: { tilt: 10, from: 60, roll: 0, aim: { x: 160, y: 52 }, cardShare: 0.5 } }, 52) },
  { expect: 'refuse', shot: shot('card-half-out', 'clot 30 mm, half the card out of the frame', { object: clotRight(30, 55), camera: { tilt: 10, from: 60, roll: 0, aim: { x: 222, y: 52 }, cardShare: 0.5 } }, 55) },
  { expect: 'refuse', shot: shot('finger-on-mark', 'clot 30 mm, a finger over the top-left mark', { object: clotRight(30, 53), finger: { tip: { x: 5, y: 5 }, from: 225, tone: 'light' } }, 53) },
  { expect: 'refuse', shot: shot('paper-on-mark', 'clot 30 mm, a scrap of paper over the bottom-right mark', { object: clotRight(30, 54), covers: [{ x: 136, y: 93, w: 12, h: 12 }] }, 54) },
]

export type Verdict = 'right' | 'unsure' | 'refused' | 'WRONG'

export interface CaseResult {
  id: string
  note: string
  expect: Expect
  status: 'measured' | 'unsure' | 'failed'
  problem?: string
  kind?: 'clot' | 'pad'
  truth: { longestMm?: number; share?: number }
  longestMm?: number
  share?: number
  /** Measured minus true, mm (clot) or share points (pad). */
  error?: number
  /** The card step or pad picture shown, and the true one. */
  answer?: string
  truthAnswer?: string
  verdict: Verdict
  /** Whether the outcome is what the case expects. */
  pass: boolean
  ms: number
}

/** Renders one case, measures it the way the phone does, and judges the answer. */
export function runCase(c: PhoneCase, onPhoto?: (photo: RgbaImage) => void): CaseResult {
  const photo = renderPhone(c.shot)
  onPhoto?.(photo.image)
  const side = Math.max(photo.image.width, photo.image.height)
  // Time the measuring only: on the phone the resize is the browser's canvas, not this JavaScript.
  let resizing = 0
  const started = performance.now()
  const { result } = measureAtPhotoSize(side, (s) => {
    const t = performance.now()
    const img = resizeArea(photo.image, s)
    resizing += performance.now() - t
    return img
  })
  const ms = performance.now() - started - resizing
  const base = { id: c.shot.id, note: c.shot.note, expect: c.expect, truth: photo.truth, ms }
  if (result.status === 'failed') {
    return { ...base, status: 'failed', problem: result.problem, verdict: 'refused', pass: c.expect !== 'measure' }
  }
  const r = result.reading
  let answer: string
  let truthAnswer: string | undefined
  let error: number | undefined
  if (r.kind === 'clot') {
    answer = r.step
    if (photo.truth.longestMm !== undefined) {
      truthAnswer = clotStepFor(photo.truth.longestMm)
      error = r.longestMm - photo.truth.longestMm
    }
  } else {
    answer = r.fill
    if (photo.truth.share !== undefined) {
      truthAnswer = padFillFor(photo.truth.share)
      error = r.share - photo.truth.share
    }
  }
  const right = truthAnswer !== undefined && answer === truthAnswer
  const verdict: Verdict = result.status === 'unsure' ? 'unsure' : right ? 'right' : 'WRONG'
  return {
    ...base,
    status: result.status,
    kind: r.kind,
    longestMm: r.kind === 'clot' ? r.longestMm : undefined,
    share: r.kind === 'pad' ? r.share : undefined,
    error,
    answer,
    truthAnswer,
    verdict,
    pass: c.expect !== 'refuse' && verdict !== 'WRONG',
  }
}
