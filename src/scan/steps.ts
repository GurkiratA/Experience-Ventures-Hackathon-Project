import type { PadFill } from '@/domain'
import { CLOT_OUTLINES_MM, CLOT_STEPS, type ClotStep } from './cardGeometry'

/**
 * Measured values onto the card's own steps. The clot steps come from the card's
 * real sizes (cardGeometry.ts); no new outcome threshold is added here. The step
 * goes through the same published rules as a step she picks by hand.
 */

/**
 * Where one clot step ends and the next begins, in mm of longest width: halfway
 * between neighbouring outlines. This answers the by-hand question "which outline
 * is the biggest clot closest to?" by measurement: pea | grape | loonie | egg.
 */
export const CLOT_STEP_EDGES_MM: readonly number[] = CLOT_STEPS.slice(1).map(
  (step, i) => (CLOT_OUTLINES_MM[CLOT_STEPS[i]!].long + CLOT_OUTLINES_MM[step].long) / 2,
)

/** The card step closest to a clot's longest width. */
export function clotStepFor(longestMm: number): ClotStep {
  const at = CLOT_STEP_EDGES_MM.findIndex((edge) => longestMm < edge)
  return CLOT_STEPS[at === -1 ? CLOT_STEPS.length - 1 : at]!
}

/** Longer than the card's egg outline: shown to her as "bigger than an egg". */
export function biggerThanEgg(longestMm: number): boolean {
  return longestMm > CLOT_OUTLINES_MM['egg-or-bigger'].long
}

/**
 * TEAM DRAFT, not a published or clinically approved threshold: the share of the
 * pad that is stained, cut into the card's three pad pictures. The card's pictures
 * are stained about 8% (light), 33% (medium) and 100% (soaked) of the pad; each
 * cut-off sits about halfway between neighbouring pictures. Needs clinical sign-off.
 */
export const PAD_SHARE_CUTOFFS = { medium: 0.2, soaked: 0.65 } as const

export function padFillFor(share: number): PadFill {
  if (share >= PAD_SHARE_CUTOFFS.soaked) return 'soaked'
  if (share >= PAD_SHARE_CUTOFFS.medium) return 'medium'
  return 'light'
}

/**
 * How far either side of a step edge a measurement is too close to call. Inside
 * this band she is shown the higher step, with the lower one named under it
 * (clotStepNearEdge, padStepNearEdge). Set from
 * the error measured on generated photos (see measure.accuracy.test.ts) with room
 * to spare, because real photos are not yet proven.
 */
export const CLOT_MARGIN_MM = (longestMm: number) => 1 + 0.05 * longestMm
export const PAD_MARGIN = 0.07

export function clotNearEdge(longestMm: number): boolean {
  return clotStepNearEdge(longestMm) !== undefined
}

export function padNearEdge(share: number): boolean {
  return padStepNearEdge(share) !== undefined
}

/** A measurement too close to a step edge: the step she is shown, and the step on the other side of the edge. */
export interface NearEdge<Step> {
  shown: Step
  closeTo: Step
}

/**
 * TEAM DRAFT, not a published or clinically approved rule: a measurement too close
 * to a step edge is shown as the higher of the two steps either side (the more
 * cautious one), and the lower step is named under it so she knows why "Change" is
 * there. Needs clinical sign-off, like the cut-offs themselves.
 */
export function clotStepNearEdge(longestMm: number): NearEdge<ClotStep> | undefined {
  const at = CLOT_STEP_EDGES_MM.findIndex((edge) => Math.abs(longestMm - edge) < CLOT_MARGIN_MM(edge))
  return at === -1 ? undefined : { shown: CLOT_STEPS[at + 1]!, closeTo: CLOT_STEPS[at]! }
}

/** The pad's steps either side of each cut-off, lower then higher. TEAM DRAFT, as clotStepNearEdge. */
const PAD_EDGES: readonly { at: number; lower: PadFill; higher: PadFill }[] = [
  { at: PAD_SHARE_CUTOFFS.medium, lower: 'light', higher: 'medium' },
  { at: PAD_SHARE_CUTOFFS.soaked, lower: 'medium', higher: 'soaked' },
]

export function padStepNearEdge(share: number): NearEdge<PadFill> | undefined {
  const edge = PAD_EDGES.find((e) => Math.abs(share - e.at) < PAD_MARGIN)
  return edge && { shown: edge.higher, closeTo: edge.lower }
}
