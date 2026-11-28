import type { HeadacheAnswers, PainRelief, YesNoNotSure } from '@/domain'
import { evaluateHeadache } from '@/rules'

/** The headache check: three taps, one PCMCH question each (wording in ./strings.ts, rule in src/rules/headache.ts). */
export type HeadacheStep = 'worse' | 'vision' | 'relief'
export const HEADACHE_STEPS: readonly HeadacheStep[] = ['worse', 'vision', 'relief']

export const HEADACHE_STEP_SEGMENT: Record<HeadacheStep, string> = { worse: '', vision: 'vision', relief: 'relief' }

export interface HeadacheDraft {
  worseThanUsual?: YesNoNotSure
  visionChanged?: YesNoNotSure
}

export function firstOpenHeadacheStep(d: HeadacheDraft): HeadacheStep {
  if (!d.worseThanUsual) return 'worse'
  if (!d.visionChanged) return 'vision'
  return 'relief'
}

export function canShowHeadacheStep(step: HeadacheStep, d: HeadacheDraft): boolean {
  return HEADACHE_STEPS.indexOf(step) <= HEADACHE_STEPS.indexOf(firstOpenHeadacheStep(d))
}

export function toHeadacheAnswers(d: HeadacheDraft, painRelief: PainRelief): HeadacheAnswers | null {
  if (!d.worseThanUsual || !d.visionChanged) return null
  return { worseThanUsual: d.worseThanUsual, visionChanged: d.visionChanged, painRelief }
}

/**
 * Whether the answers so far already meet "contact your care team now", before the
 * last tap. Unanswered questions are filled with answers that meet no rule, and the
 * shared rule decides, so no threshold is copied here.
 */
export function headacheAlreadyMet(d: HeadacheDraft): boolean {
  const filled: HeadacheAnswers = {
    worseThanUsual: d.worseThanUsual === 'yes' ? 'yes' : 'no',
    visionChanged: d.visionChanged === 'yes' ? 'yes' : 'no',
    painRelief: 'helped',
  }
  return evaluateHeadache(filled).outcome === 'contact-care-team'
}
