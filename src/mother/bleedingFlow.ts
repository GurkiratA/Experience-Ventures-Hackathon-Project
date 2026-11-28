import type { BleedingAnswers, ClotSize, PadFill, RightNow, TimeOnPad } from '@/domain'
import { meetsHeavyBleeding } from '@/rules'

/**
 * The bleeding check as steps. She chooses a clot or her pad, matches it to the
 * printed card, then says how she is right now. "Right now" is always last
 * because it is the answer that decides between "contact your care team now"
 * and "call 911"; the outcome shows on that tap, with no review or send step.
 */
export type BleedingPath = 'clot' | 'pad'
export type BleedingStep = 'what' | 'clot' | 'pad' | 'time' | 'now'

/** Answers so far. Kept for the session so Back never loses them. */
export interface BleedingDraft {
  path?: BleedingPath
  clot?: ClotSize
  padFill?: PadFill
  timeOnPad?: TimeOnPad
}

/** URL segment under /mother/bleeding for each step ('' is the first step). */
export const BLEEDING_STEP_SEGMENT: Record<BleedingStep, string> = {
  what: '',
  clot: 'clot',
  pad: 'pad',
  time: 'time',
  now: 'now',
}

/** The steps on her path. Before she picks a path, the shorter clot path is shown as the count. */
export function bleedingSteps(path: BleedingPath | undefined): BleedingStep[] {
  return path === 'pad' ? ['what', 'pad', 'time', 'now'] : ['what', 'clot', 'now']
}

/** The first step that still needs an answer. */
export function firstOpenBleedingStep(d: BleedingDraft): BleedingStep {
  if (!d.path) return 'what'
  if (d.path === 'clot') return d.clot ? 'now' : 'clot'
  if (!d.padFill) return 'pad'
  if (!d.timeOnPad) return 'time'
  return 'now'
}

/** A step can be shown when it is on her path and every step before it has an answer. */
export function canShowBleedingStep(step: BleedingStep, d: BleedingDraft): boolean {
  const steps = bleedingSteps(d.path)
  const at = steps.indexOf(step)
  return at !== -1 && at <= steps.indexOf(firstOpenBleedingStep(d))
}

/** The step after this one on her path ('now' has none: its tap sends the report). */
export function nextBleedingStep(step: BleedingStep, d: BleedingDraft): BleedingStep | undefined {
  const steps = bleedingSteps(d.path)
  return steps[steps.indexOf(step) + 1]
}

/** Full answers for the store, or null while a card answer is missing. */
export function toBleedingAnswers(d: BleedingDraft, rightNow: RightNow): BleedingAnswers | null {
  if (d.path === 'clot' && d.clot) return { clot: d.clot, pad: null, rightNow }
  if (d.path === 'pad' && d.padFill && d.timeOnPad) return { clot: 'none', pad: { fill: d.padFill, timeOnPad: d.timeOnPad }, rightNow }
  return null
}

/**
 * Whether the card answers already meet the published bleeding line before she
 * answers "right now". Measured by the shared rule, never by a copy of its thresholds.
 */
export function bleedingAlreadyMet(d: BleedingDraft): boolean {
  const answers = toBleedingAnswers(d, 'neither')
  return answers !== null && meetsHeavyBleeding(answers)
}

/** Choosing a path keeps only the answers on that path, so a switched path never carries stale answers. */
export function choosePath(d: BleedingDraft, path: BleedingPath): BleedingDraft {
  if (d.path === path) return d
  return { path }
}
