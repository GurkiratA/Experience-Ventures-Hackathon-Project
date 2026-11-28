import type { IncisionAnswers, YesNoNotSure } from '@/domain'
import { evaluateIncision } from '@/rules'

/** The incision check: three questions (wording in ./strings.ts, rule in src/rules/incision.ts). */
export type IncisionStep = 'red' | 'leaking' | 'pain'
export const INCISION_STEPS: readonly IncisionStep[] = ['red', 'leaking', 'pain']

export const INCISION_STEP_SEGMENT: Record<IncisionStep, string> = { red: '', leaking: 'leaking', pain: 'pain' }

export interface IncisionDraft {
  redSwollenOrWarm?: YesNoNotSure
  leakingOrOpening?: YesNoNotSure
}

export function firstOpenIncisionStep(d: IncisionDraft): IncisionStep {
  if (!d.redSwollenOrWarm) return 'red'
  if (!d.leakingOrOpening) return 'leaking'
  return 'pain'
}

export function canShowIncisionStep(step: IncisionStep, d: IncisionDraft): boolean {
  return INCISION_STEPS.indexOf(step) <= INCISION_STEPS.indexOf(firstOpenIncisionStep(d))
}

export function toIncisionAnswers(d: IncisionDraft, painWorse: YesNoNotSure): IncisionAnswers | null {
  if (!d.redSwollenOrWarm || !d.leakingOrOpening) return null
  return { redSwollenOrWarm: d.redSwollenOrWarm, leakingOrOpening: d.leakingOrOpening, painWorse }
}

/** Whether the answers so far already meet "contact your care team now". The shared rule decides. */
export function incisionAlreadyMet(d: IncisionDraft): boolean {
  return (
    evaluateIncision({
      redSwollenOrWarm: d.redSwollenOrWarm === 'yes' ? 'yes' : 'no',
      leakingOrOpening: d.leakingOrOpening === 'yes' ? 'yes' : 'no',
      painWorse: 'no',
    }).outcome === 'contact-care-team'
  )
}
