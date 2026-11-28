import type { ClotSize, PadFill } from '@/domain'

/**
 * The printed bleeding card's geometry, in millimetres on the card (origin top-left,
 * x right, y down). One source for the card (card/bleeding-card.html), the screen
 * pictures (src/mother/cardArt.tsx) and the photo measuring (src/scan/). A test
 * (cardGeometry.test.ts) reads the card's HTML and fails if the two drift apart.
 */

/** The card: A6 landscape, both faces. */
export const CARD_MM = { width: 148, height: 105 } as const

/**
 * Four scan marks, one in each corner, identical on both faces. Each is a 6 mm ink
 * square with a 4 mm white square inside and a 2 mm ink square at its centre, so a
 * photo can find the card's corners and its true scale. Listed clockwise from the
 * top left, as their centres.
 */
export const SCAN_MARK = {
  outer: 6,
  white: 4,
  centre: 2,
  centres: [
    { x: 4.5, y: 4.5 },
    { x: 143.5, y: 4.5 },
    { x: 143.5, y: 100.5 },
    { x: 4.5, y: 100.5 },
  ],
} as const

/** A clot outline's inside size. `long` is its longest width, the measure a photo compares against. */
export interface OutlineSize {
  /** Width across, lying as on the card. */
  w: number
  /** Height, lying as on the card. */
  h: number
  long: number
}

function outline(w: number, h: number): OutlineSize {
  return { w, h, long: Math.max(w, h) }
}

/**
 * Real-size clot outlines, measured to the inside edge of the printed line
 * (card/README.md "Sizes used, and why"). The egg is the published line.
 */
export const CLOT_OUTLINES_MM = {
  pea: outline(9, 9),
  grape: outline(20, 24),
  loonie: outline(26.5, 26.5),
  'egg-or-bigger': outline(57, 44),
} as const satisfies Record<Exclude<ClotSize, 'none'>, OutlineSize>

/** The clot steps that have an outline, smallest first. */
export const CLOT_STEPS = ['pea', 'grape', 'loonie', 'egg-or-bigger'] as const satisfies readonly ClotSize[]
export type ClotStep = (typeof CLOT_STEPS)[number]

/**
 * The card's pad pictures (not real size): a 15 x 40 mm pad with a small hatched
 * stain, a larger one, or hatched edge to edge. Stains are ellipses centred on the pad.
 */
export const PAD_PICTURE_MM = {
  /** Centre line of the pad's outline, centred on 0,0 (card: #pad). */
  path: 'M0 -20C1.85 -20 4.3 -19.4 5.55 -18C6.8 -16.6 7.38 -14.6 7.5 -11.6C7.62 -8.6 6.25 -3.87 6.25 0C6.25 3.87 7.62 8.6 7.5 11.6C7.38 14.6 6.8 16.6 5.55 18C4.3 19.4 1.85 20 0 20C-1.85 20 -4.3 19.4 -5.55 18C-6.8 16.6 -7.38 14.6 -7.5 11.6C-7.62 8.6 -6.25 3.87 -6.25 0C-6.25 -3.87 -7.62 -8.6 -7.5 -11.6C-7.38 -14.6 -6.8 -16.6 -5.55 -18C-4.3 -19.4 -1.85 -20 0 -20Z',
  stains: {
    light: { rx: 2.6, ry: 5 },
    medium: { rx: 4.5, ry: 11.5 },
    soaked: 'edge-to-edge',
  },
} as const satisfies { path: string; stains: Record<PadFill, unknown> }
