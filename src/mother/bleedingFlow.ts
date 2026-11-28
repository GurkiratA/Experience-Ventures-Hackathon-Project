import type { AnswerOrigin, BleedingAnswers, BleedingMeasurement, ClotSize, PadFill, RightNow, TimeOnPad } from '@/domain'
import { meetsHeavyBleeding } from '@/rules'
import type { PhotoScan } from '@/scan/scanPhoto'

/**
 * The bleeding check as steps. She takes a photo of a clot or her pad beside the
 * printed card and confirms what was measured, or she answers by hand by matching
 * it to the card. Then only what a photo cannot answer: the time on the pad, and
 * how she is right now. "Right now" is always last because it is the answer that
 * decides between "contact your care team now" and "call 911"; the outcome shows
 * on that tap, with no review or send step.
 */
export type BleedingPath = 'clot' | 'pad'
/** photo: measured from a photo beside the card. hand: matched to the card by hand. */
export type BleedingMode = 'photo' | 'hand'
export type BleedingStep = 'photo' | 'measured' | 'what' | 'clot' | 'pad' | 'time' | 'now'

/** Answers so far, and the photo's measure. Kept for the session so Back and reload never lose them. */
export interface BleedingDraft {
  /** Absent until she answers; the photo path is the default. */
  mode?: BleedingMode
  path?: BleedingPath
  clot?: ClotSize
  padFill?: PadFill
  timeOnPad?: TimeOnPad
  /** The last photo's measure (photo path only). */
  scan?: PhotoScan
  /** "Send with photo". Chosen fresh for each photo; never kept past this check. */
  sendPhoto?: boolean
}

/** URL segment under /mother/bleeding for each step ('' is the first step). */
export const BLEEDING_STEP_SEGMENT: Record<BleedingStep, string> = {
  photo: '',
  measured: 'measured',
  what: 'hand',
  clot: 'clot',
  pad: 'pad',
  time: 'time',
  now: 'now',
}

const isHand = (d: BleedingDraft) => d.mode === 'hand'

/**
 * The steps on her path, for the progress count. Before a photo or a path, the
 * shorter clot path is shown as the count. On the photo path the clot or pad
 * tiles stand in for the measured step (see countedAs).
 */
export function bleedingSteps(d: BleedingDraft): BleedingStep[] {
  if (isHand(d)) return d.path === 'pad' ? ['what', 'pad', 'time', 'now'] : ['what', 'clot', 'now']
  return d.path === 'pad' ? ['photo', 'measured', 'time', 'now'] : ['photo', 'measured', 'now']
}

/** On the photo path the clot and pad tiles ("Change", or a photo too close to call) count as the measured step. */
export function countedAs(step: BleedingStep, d: BleedingDraft): BleedingStep {
  return !isHand(d) && (step === 'clot' || step === 'pad') ? 'measured' : step
}

/** The card answer she has given for her path, if any. */
function cardAnswer(d: BleedingDraft): ClotSize | PadFill | undefined {
  return d.path === 'pad' ? d.padFill : d.path === 'clot' ? d.clot : undefined
}

/** The first step that still needs an answer. */
export function firstOpenBleedingStep(d: BleedingDraft): BleedingStep {
  if (isHand(d)) {
    if (!d.path) return 'what'
    if (d.path === 'clot') return d.clot ? 'now' : 'clot'
    if (!d.padFill) return 'pad'
    if (!d.timeOnPad) return 'time'
    return 'now'
  }
  if (!d.scan) return 'photo'
  if (!d.path || !cardAnswer(d)) return d.scan.status === 'unsure' && d.path ? d.path : 'measured'
  if (d.path === 'pad' && !d.timeOnPad) return 'time'
  return 'now'
}

/** A step can be shown when it is on her path and every step before it has an answer. */
export function canShowBleedingStep(step: BleedingStep, d: BleedingDraft): boolean {
  // The photo screen and the by-hand start are always open: either can begin the check again.
  if (step === 'photo' || step === 'what') return true
  if (!isHand(d) && (step === 'clot' || step === 'pad')) {
    return d.path === step && d.scan !== undefined && d.scan.status !== 'failed'
  }
  const steps = bleedingSteps(d)
  const at = steps.indexOf(step)
  return at !== -1 && at <= steps.indexOf(countedAs(firstOpenBleedingStep(d), d))
}

/** The step after this one on her path ('now' has none: its tap sends the report). */
export function nextBleedingStep(step: BleedingStep, d: BleedingDraft): BleedingStep | undefined {
  const steps = bleedingSteps(d)
  return steps[steps.indexOf(countedAs(step, d)) + 1]
}

/** Where Back goes when the page was opened straight into this step. */
export function previousBleedingStep(step: BleedingStep, d: BleedingDraft): BleedingStep | undefined {
  if (step === 'what') return 'photo'
  if (!isHand(d) && (step === 'clot' || step === 'pad')) return d.scan?.status === 'unsure' ? 'photo' : 'measured'
  const steps = bleedingSteps(d)
  return steps[steps.indexOf(countedAs(step, d)) - 1]
}

/**
 * A new photo's measure starts the photo path afresh: earlier answers, and the
 * choice to send a photo, belong to the earlier photo.
 */
export function withScan(scan: PhotoScan): BleedingDraft {
  return scan.status === 'failed' ? { mode: 'photo', scan } : { mode: 'photo', path: scan.measure.kind, scan }
}

/** The screen a photo's measure opens: the measured value, or (too close to call) the tiles of that kind. */
export function stepAfterScan(scan: PhotoScan): BleedingStep {
  return scan.status === 'unsure' ? scan.measure.kind : 'measured'
}

/** The measured value she is asked to confirm, as the card's step. */
export function measuredAnswer(scan: PhotoScan | undefined): ClotSize | PadFill | undefined {
  if (scan?.status !== 'measured') return undefined
  return scan.measure.kind === 'clot' ? scan.measure.size : scan.measure.fill
}

/** "Looks right": the measured value becomes her answer. */
export function confirmMeasured(d: BleedingDraft): BleedingDraft {
  const m = d.scan?.status === 'measured' ? d.scan.measure : undefined
  if (!m) return d
  return m.kind === 'clot' ? { ...d, clot: m.size } : { ...d, padFill: m.fill }
}

/** Choosing a path by hand keeps only the by-hand answers on that path, so a switched path never carries stale answers. */
export function choosePath(d: BleedingDraft, path: BleedingPath): BleedingDraft {
  if (isHand(d) && d.path === path) return d
  return { mode: 'hand', path }
}

/** Full answers for the store, or null while a card answer is missing. */
export function toBleedingAnswers(d: BleedingDraft, rightNow: RightNow): BleedingAnswers | null {
  if (d.path === 'clot' && d.clot) return { clot: d.clot, pad: null, rightNow }
  if (d.path === 'pad' && d.padFill && d.timeOnPad) return { clot: 'none', pad: { fill: d.padFill, timeOnPad: d.timeOnPad }, rightNow }
  return null
}

/**
 * How the answers were found, for her nurse: each answer from the photo (kept or
 * changed) or by hand. The measured value travels only when a photo measured it;
 * the photo itself only when she chose "Send with photo". A photo too close to
 * call is answered by hand and sends neither.
 */
export function toBleedingMeasurement(d: BleedingDraft): BleedingMeasurement | null {
  if (!d.path || !cardAnswer(d)) return null
  const scan = !isHand(d) && d.scan?.status === 'measured' ? d.scan : undefined
  const value: AnswerOrigin = scan ? (cardAnswer(d) === measuredAnswer(scan) ? 'photo' : 'photo-changed') : 'hand'
  const origin: BleedingMeasurement['origin'] =
    d.path === 'clot' ? { clot: value, rightNow: 'hand' } : { padFill: value, timeOnPad: 'hand', rightNow: 'hand' }
  return {
    checked: d.path,
    origin,
    ...(scan && { measured: scan.measure }),
    ...(scan && d.sendPhoto && { photo: scan.photo }),
  }
}

/**
 * Whether the card answers already meet the published bleeding line before she
 * answers "right now". Measured by the shared rule, never by a copy of its thresholds.
 */
export function bleedingAlreadyMet(d: BleedingDraft): boolean {
  const answers = toBleedingAnswers(d, 'neither')
  return answers !== null && meetsHeavyBleeding(answers)
}
