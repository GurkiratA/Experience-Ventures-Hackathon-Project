import type { BleedingAnswers, ClotSize, PadFill, RightNow, RuleResult, TimeOnPad } from '@/domain'
import { type RuleDefinition, toResult } from './outcome'
import { SOURCES } from './sources'

/**
 * Bleeding thresholds as data, each beside its source.
 *
 * PCMCH (March 2026): "soaking a maxi pad within an hour or passing blood clots
 * larger than an egg" means contact your care team now. The card's largest clot
 * outline is the egg; it cannot tell an egg-sized clot from a larger one, so the
 * "egg or bigger" answer meets the line (it errs towards calling).
 *
 * PROJECT_CONTEXT.md: fainting or a racing heart *with heavy bleeding* means call
 * 911. "Heavy bleeding" is the PCMCH bleeding sign above, nothing looser.
 *
 * PCMCH also lists fainting, nearly fainting or a racing heart as a warning sign
 * on its own, so without heavy bleeding it is "contact your care team now".
 */
export const BLEEDING_THRESHOLDS = {
  /** PCMCH: "soaking a maxi pad within an hour". */
  heavyPad: { fill: 'soaked', timesOnPad: ['under-1-hour'] } satisfies {
    fill: PadFill
    timesOnPad: readonly TimeOnPad[]
  },
  /** PCMCH: "passing blood clots larger than an egg". */
  heavyClots: ['egg-or-bigger'] satisfies readonly ClotSize[],
  /** PCMCH: "fainted, felt close to fainting or noticed your heart racing". */
  faintOrRacing: ['fainted-or-nearly', 'heart-racing'] satisfies readonly RightNow[],
  /**
   * Team draft (bleeding card concept): goes to a nurse to look at, never urgent.
   * Not a published threshold; needs clinical sign-off.
   */
  nurseReview: {
    clots: ['loonie'] satisfies readonly ClotSize[],
    pads: [
      { fill: 'soaked', timesOnPad: ['1-to-2-hours'] },
      { fill: 'medium', timesOnPad: ['under-1-hour'] },
    ] satisfies readonly { fill: PadFill; timesOnPad: readonly TimeOnPad[] }[],
  },
} as const

export const BLEEDING_RULES = {
  faintOrRacingWithHeavyBleeding: {
    ruleId: 'bleeding.call-911.faint-or-racing-with-heavy-bleeding',
    outcome: 'call-911',
    text: 'Fainted, nearly fainted or heart racing, with heavy bleeding: call 911.',
    sourceId: SOURCES.team911Rule.id,
  },
  padSoakedWithinAnHour: {
    ruleId: 'bleeding.contact.pad-soaked-within-an-hour',
    outcome: 'contact-care-team',
    text: 'Soaking a maxi pad within an hour.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  clotLargerThanEgg: {
    ruleId: 'bleeding.contact.clot-larger-than-egg',
    outcome: 'contact-care-team',
    text: 'Passing blood clots larger than an egg.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  faintOrRacing: {
    ruleId: 'bleeding.contact.faint-or-racing',
    outcome: 'contact-care-team',
    text: 'Fainted, felt close to fainting or noticed her heart racing.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  clotForNurseReview: {
    ruleId: 'bleeding.not-sure.clot-loonie',
    outcome: 'not-sure',
    text: 'Clot about the size of a loonie: below the egg line, for a nurse to look at.',
    sourceId: SOURCES.teamNurseReview.id,
  },
  padForNurseReview: {
    ruleId: 'bleeding.not-sure.pad-filling-fast',
    outcome: 'not-sure',
    text: 'Pad filling quickly but below the one-hour line, for a nurse to look at.',
    sourceId: SOURCES.teamNurseReview.id,
  },
} as const satisfies Record<string, RuleDefinition>

type BleedingRule = (typeof BLEEDING_RULES)[keyof typeof BLEEDING_RULES]

function padMatches(
  pad: BleedingAnswers['pad'],
  threshold: { fill: PadFill; timesOnPad: readonly TimeOnPad[] },
): boolean {
  return pad !== null && pad.fill === threshold.fill && threshold.timesOnPad.includes(pad.timeOnPad)
}

/** The PCMCH bleeding sign: a pad soaked within an hour, or a clot larger than an egg. */
export function meetsHeavyBleeding(answers: BleedingAnswers): boolean {
  const t = BLEEDING_THRESHOLDS
  return padMatches(answers.pad, t.heavyPad) || (t.heavyClots as readonly ClotSize[]).includes(answers.clot)
}

/** Measure bleeding answers against the published rule. Returns an outcome and the rules met; never a diagnosis. */
export function evaluateBleeding(answers: BleedingAnswers): RuleResult {
  const t = BLEEDING_THRESHOLDS
  const r = BLEEDING_RULES
  const matched: BleedingRule[] = []
  const faintOrRacing = (t.faintOrRacing as readonly RightNow[]).includes(answers.rightNow)
  const heavy = meetsHeavyBleeding(answers)

  if (faintOrRacing && heavy) matched.push(r.faintOrRacingWithHeavyBleeding)
  if (padMatches(answers.pad, t.heavyPad)) matched.push(r.padSoakedWithinAnHour)
  if ((t.heavyClots as readonly ClotSize[]).includes(answers.clot)) matched.push(r.clotLargerThanEgg)
  if (faintOrRacing && !heavy) matched.push(r.faintOrRacing)
  if ((t.nurseReview.clots as readonly ClotSize[]).includes(answers.clot)) matched.push(r.clotForNurseReview)
  if (t.nurseReview.pads.some((p) => padMatches(answers.pad, p))) matched.push(r.padForNurseReview)

  return toResult(matched)
}
