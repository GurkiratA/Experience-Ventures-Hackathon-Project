import type { BirthType, CheckInAnswer, DailyCheckInAnswers, ReportKind, RuleOutcome, RuleReason, RuleResult } from '@/domain'
import { BLEEDING_RULES } from './bleeding'
import { HEADACHE_RULES } from './headache'
import { INCISION_RULES } from './incision'
import { type RuleDefinition, mostUrgent, urgencyIndex } from './outcome'
import { SOURCES } from './sources'

/**
 * The guided daily check-in: one question per screen, covering the warning-sign
 * areas of the PCMCH patient sheet (March 2026). Every PCMCH sign means "contact
 * your healthcare provider as soon as possible"; its only 911 line is "If your
 * symptoms feel severe or you feel unsafe, call 911."
 *
 * Rules citing SOURCES.teamCheckInDraft are a TEAM DRAFT, not published thresholds,
 * and need clinician sign-off before real use: sending chest pain, hard breathing
 * and thoughts of harm straight to 911 (the sheet lists them as contact-now signs;
 * AWHONN POST-BIRTH puts them in its 911 tier), and the "a nurse looks today"
 * answers (low or worried, not sure about a fever, a check she did not finish).
 *
 * Answers that need measuring go into a single check (bleeding, headache, incision)
 * and come back; that check's result folds into this one.
 */
export const CHECK_IN_RULES = {
  feelUnsafe: {
    ruleId: 'checkin.call-911.feel-unsafe',
    outcome: 'call-911',
    text: 'Feels unsafe right now.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  chestPain: {
    ruleId: 'checkin.call-911.chest-pain',
    outcome: 'call-911',
    text: 'Chest pain or pressure right now.',
    // TEAM DRAFT: PCMCH lists it as a contact-now sign; 911 routing follows AWHONN POST-BIRTH. Needs clinician sign-off.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
  hardToBreathe: {
    ruleId: 'checkin.call-911.hard-to-breathe',
    outcome: 'call-911',
    text: 'Short of breath or finding it hard to breathe right now.',
    // TEAM DRAFT: as chestPain.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
  thoughtsOfHarm: {
    ruleId: 'checkin.call-911.thoughts-of-harm',
    outcome: 'call-911',
    text: 'Thoughts about harming herself or her baby right now.',
    // TEAM DRAFT: as chestPain.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
  verySadOrAnxious: {
    ruleId: 'checkin.contact.very-sad-or-anxious',
    outcome: 'contact-care-team',
    text: 'Feeling very sad or anxious.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  strongBellyPain: {
    ruleId: 'checkin.contact.strong-belly-pain',
    outcome: 'contact-care-team',
    text: 'Strong or worsening belly pain.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  fever: {
    ruleId: 'checkin.contact.fever-38-or-higher',
    outcome: 'contact-care-team',
    text: 'A fever of 38°C (100.4°F) or higher.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  chillsOrUnwell: {
    ruleId: 'checkin.contact.chills-or-very-unwell',
    outcome: 'contact-care-team',
    text: 'Chills or feeling very unwell.',
    sourceId: SOURCES.pcmchPatientSheet.id,
  },
  lowOrWorried: {
    ruleId: 'checkin.not-sure.low-or-worried',
    outcome: 'not-sure',
    text: 'Feeling low or worried, for a nurse to look at.',
    // TEAM DRAFT routing. Needs clinician sign-off.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
  feverNotSure: {
    ruleId: 'checkin.not-sure.fever-not-sure',
    outcome: 'not-sure',
    text: 'Not sure about a fever, for a nurse to look at.',
    // TEAM DRAFT routing. Needs clinician sign-off.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
  checkNotFinished: {
    ruleId: 'checkin.not-sure.check-not-finished',
    outcome: 'not-sure',
    text: 'Reported heavier bleeding, a headache or an incision change without finishing that check, for a nurse to look at.',
    // TEAM DRAFT routing. Needs clinician sign-off.
    sourceId: SOURCES.teamCheckInDraft.id,
  },
} as const satisfies Record<string, RuleDefinition>

export type CheckInQuestion = 'feeling' | 'bleeding' | 'pain' | 'incision' | 'fever' | 'rightNow'

/** The questions she is asked, in order: six after a C-section, five after a vaginal birth. */
export function dailyCheckInQuestions(birthType: BirthType): CheckInQuestion[] {
  return birthType === 'c-section'
    ? ['feeling', 'bleeding', 'pain', 'incision', 'fever', 'rightNow']
    : ['feeling', 'bleeding', 'pain', 'fever', 'rightNow']
}

/** The single check an answer sends her into, if it needs measuring. */
export function singleCheckFor(question: CheckInQuestion, answers: Partial<DailyCheckInAnswers>): ReportKind | undefined {
  if (question === 'bleeding' && answers.bleeding === 'heavier') return 'bleeding'
  if (question === 'pain' && answers.pain === 'headache') return 'headache'
  if (question === 'incision' && answers.incision === 'off') return 'incision'
  return undefined
}

/** A single check finished during the check-in (a saved report is one). */
export interface FinishedCheck {
  kind: ReportKind
  result: RuleResult
}

const ALL_RULES: readonly RuleDefinition[] = [
  ...Object.values(CHECK_IN_RULES),
  ...Object.values(BLEEDING_RULES),
  ...Object.values(HEADACHE_RULES),
  ...Object.values(INCISION_RULES),
]
const OUTCOME_BY_RULE = new Map(ALL_RULES.map((r) => [r.ruleId, r.outcome]))

/**
 * Measure her check-in answers, folding in any single check she finished during it.
 * Returns the most urgent outcome and every rule met, most urgent first; never a diagnosis.
 */
export function evaluateDailyCheckIn(answers: DailyCheckInAnswers, checks: readonly FinishedCheck[] = []): RuleResult {
  const r = CHECK_IN_RULES
  const matched: RuleDefinition[] = []
  const finished = (kind: ReportKind) => checks.some((c) => c.kind === kind)

  if (answers.rightNow === 'feel-unsafe') matched.push(r.feelUnsafe)
  if (answers.rightNow === 'chest-pain') matched.push(r.chestPain)
  if (answers.rightNow === 'hard-to-breathe') matched.push(r.hardToBreathe)
  if (answers.rightNow === 'thoughts-of-harm') matched.push(r.thoughtsOfHarm)
  if (answers.feeling === 'very-sad-or-anxious') matched.push(r.verySadOrAnxious)
  if (answers.pain === 'belly') matched.push(r.strongBellyPain)
  if (answers.fever === '38-or-higher') matched.push(r.fever)
  if (answers.fever === 'chills-or-unwell') matched.push(r.chillsOrUnwell)
  if (answers.feeling === 'low-or-worried') matched.push(r.lowOrWorried)
  if (answers.fever === 'not-sure') matched.push(r.feverNotSure)
  const unfinished =
    (answers.bleeding === 'heavier' && !finished('bleeding')) ||
    (answers.pain === 'headache' && !finished('headache')) ||
    (answers.incision === 'off' && !finished('incision'))
  if (unfinished) matched.push(r.checkNotFinished)

  const tagged: { outcome: RuleOutcome; reason: RuleReason }[] = [
    ...matched.map(({ ruleId, text, sourceId, outcome }) => ({ outcome, reason: { ruleId, text, sourceId } })),
    ...checks.flatMap((c) => c.result.reasons.map((reason) => ({ outcome: OUTCOME_BY_RULE.get(reason.ruleId) ?? c.result.outcome, reason }))),
  ]
  const reasons = tagged
    .sort((a, b) => urgencyIndex(b.outcome) - urgencyIndex(a.outcome))
    .map((t) => t.reason)
    .filter((reason, i, all) => all.findIndex((x) => x.ruleId === reason.ruleId) === i)
  return { outcome: mostUrgent([...tagged.map((t) => t.outcome), ...checks.map((c) => c.result.outcome)]), reasons }
}

/**
 * The check-in status that summarises a result, so the nurse list and circle nudges
 * keep reading fine / not sure / not fine: okay is fine, a nurse looking is not sure,
 * contact now or 911 is not fine.
 */
export function checkInStatusFor(result: RuleResult): CheckInAnswer {
  switch (result.outcome) {
    case 'okay':
      return 'fine'
    case 'not-sure':
      return 'not-sure'
    case 'contact-care-team':
    case 'call-911':
      return 'not-fine'
  }
}
