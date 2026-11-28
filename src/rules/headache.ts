import type { HeadacheAnswers, RuleResult } from '@/domain'
import { type RuleDefinition, toResult } from './outcome'
import { SOURCES } from './sources'

/**
 * Headache: three taps, each one a line from the PCMCH patient sheet (March 2026).
 * No threshold is invented here. The sheet lists the headache and the sudden
 * vision change as warning signs: "contact your healthcare provider as soon as
 * possible". It lists "not improve with over-the-counter pain medicines like
 * Tylenol or Advil" as one way that headache shows up.
 *
 * The sheet gives no 911 line for headache alone; its general advice ("If your
 * symptoms feel severe or you feel unsafe, call 911") is quoted on the
 * contact-now screen instead (PCMCH_QUOTES.whatToDo).
 *
 * "Not sure" answers cannot be measured by her, so a nurse looks (team routing).
 */
export const HEADACHE_RULES = {
  worseThanUsual: {
    ruleId: 'headache.contact.sudden-or-very-bad',
    outcome: 'contact-care-team',
    text: 'A sudden or very bad headache that is worse than usual or feels different from her usual headaches.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  visionChanged: {
    ruleId: 'headache.contact.vision-changed',
    outcome: 'contact-care-team',
    text: 'Vision changed suddenly: blurred vision, spots, flashing lights or losing part of her vision.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  painReliefDidNotHelp: {
    ruleId: 'headache.contact.not-helped-by-pain-medicine',
    outcome: 'contact-care-team',
    text: 'Headache not improving with over-the-counter pain medicines like Tylenol or Advil.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  notSure: {
    ruleId: 'headache.not-sure.unsure-answer',
    outcome: 'not-sure',
    text: 'She was not sure how to answer, for a nurse to look at.',
    sourceId: SOURCES.teamNurseReview.id,
  },
} as const satisfies Record<string, RuleDefinition>

/** Measure headache answers against the published rule. Returns an outcome and the rules met; never a diagnosis. */
export function evaluateHeadache(answers: HeadacheAnswers): RuleResult {
  const r = HEADACHE_RULES
  const matched: RuleDefinition[] = []
  if (answers.worseThanUsual === 'yes') matched.push(r.worseThanUsual)
  if (answers.visionChanged === 'yes') matched.push(r.visionChanged)
  if (answers.painRelief === 'did-not-help') matched.push(r.painReliefDidNotHelp)
  if (answers.worseThanUsual === 'not-sure' || answers.visionChanged === 'not-sure') matched.push(r.notSure)
  return toResult(matched)
}
