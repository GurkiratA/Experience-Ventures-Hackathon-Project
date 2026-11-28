import type { IncisionAnswers, RuleResult } from '@/domain'
import { type RuleDefinition, toResult } from './outcome'
import { SOURCES } from './sources'

/**
 * Incision (C-section): three questions. The PCMCH sheet has no incision item, so
 * two of these rules are a TEAM DRAFT that needs clinician sign-off before real use:
 * redness, swelling or warmth, and leaking or opening, follow AWHONN POST-BIRTH
 * ("incision that is not healing": call your provider) and the Canada.ca postpartum
 * guide ("signs of infection in your incision"). Pain getting worse is the PCMCH
 * belly-pain sign: "strong or worsening belly pain ... gets worse when the area is
 * touched or pressed".
 *
 * "Not sure" answers cannot be measured by her, so a nurse looks (team routing, as for headache).
 */
export const INCISION_RULES = {
  redSwollenOrWarm: {
    ruleId: 'incision.contact.red-swollen-or-warm',
    outcome: 'contact-care-team',
    text: 'Incision red, swollen or warm.',
    // TEAM DRAFT: not on the PCMCH sheet. Needs clinician sign-off.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
  leakingOrOpening: {
    ruleId: 'incision.contact.leaking-or-opening',
    outcome: 'contact-care-team',
    text: 'Incision leaking or opening.',
    // TEAM DRAFT: not on the PCMCH sheet. Needs clinician sign-off.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
  painWorse: {
    ruleId: 'incision.contact.pain-getting-worse',
    outcome: 'contact-care-team',
    text: 'Strong or worsening pain that gets worse when the area is touched or pressed.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  notSure: {
    ruleId: 'incision.not-sure.unsure-answer',
    outcome: 'not-sure',
    text: 'She was not sure how to answer, for a nurse to look at.',
    // TEAM DRAFT routing. Needs clinician sign-off.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
} as const satisfies Record<string, RuleDefinition>

/** Measure incision answers. Returns an outcome and the rules met; never a diagnosis. */
export function evaluateIncision(answers: IncisionAnswers): RuleResult {
  const r = INCISION_RULES
  const matched: RuleDefinition[] = []
  if (answers.redSwollenOrWarm === 'yes') matched.push(r.redSwollenOrWarm)
  if (answers.leakingOrOpening === 'yes') matched.push(r.leakingOrOpening)
  if (answers.painWorse === 'yes') matched.push(r.painWorse)
  if (Object.values(answers).includes('not-sure')) matched.push(r.notSure)
  return toResult(matched)
}
