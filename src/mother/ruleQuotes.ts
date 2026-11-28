import type { RuleReason, RuleResult } from '@/domain'
import { BLEEDING_RULES, HEADACHE_RULES, PCMCH_QUOTES } from '@/rules'

/** Verbatim sentences of the PCMCH headache sign, so each rule quotes only the part it measured. */
const HEADACHE_ASK = PCMCH_QUOTES.headache.slice(0, PCMCH_QUOTES.headache.indexOf('?') + 1)
const HEADACHE_WAYS = PCMCH_QUOTES.headache.slice(PCMCH_QUOTES.headache.indexOf('?') + 1).trim()

/**
 * What her urgent screen quotes for each rule. The rule text in src/rules is
 * written for the nurse ("her heart racing"), so she sees the published PCMCH
 * wording, verbatim. The 911 rule is the team's rule built on PCMCH and is quoted as written.
 */
const MOTHER_QUOTES: Record<string, string> = {
  [BLEEDING_RULES.faintOrRacingWithHeavyBleeding.ruleId]: BLEEDING_RULES.faintOrRacingWithHeavyBleeding.text,
  [BLEEDING_RULES.padSoakedWithinAnHour.ruleId]: PCMCH_QUOTES.bleeding,
  [BLEEDING_RULES.clotLargerThanEgg.ruleId]: PCMCH_QUOTES.bleeding,
  [BLEEDING_RULES.faintOrRacing.ruleId]: PCMCH_QUOTES.faintOrRacing,
  [HEADACHE_RULES.worseThanUsual.ruleId]: HEADACHE_ASK,
  [HEADACHE_RULES.visionChanged.ruleId]: PCMCH_QUOTES.vision,
  [HEADACHE_RULES.painReliefDidNotHelp.ruleId]: HEADACHE_WAYS,
}

/** The published wording to quote to her for one rule. Falls back to the rule's own text. */
export function quoteForReason(reason: RuleReason): string {
  return MOTHER_QUOTES[reason.ruleId] ?? reason.text
}

/** The quote for the most urgent rule met (reasons come most urgent first). */
export function leadQuote(result: RuleResult): string | undefined {
  const lead = result.reasons[0]
  return lead ? quoteForReason(lead) : undefined
}

/** The last sentence of the PCMCH "what to do" advice, quoted verbatim. */
export const SEVERE_OR_UNSAFE_QUOTE = PCMCH_QUOTES.whatToDo.slice(PCMCH_QUOTES.whatToDo.indexOf('If your symptoms feel severe'))

/** The PCMCH advice for when she cannot reach her care team, quoted verbatim. */
export const CANNOT_REACH_QUOTE = PCMCH_QUOTES.whatToDo.slice(PCMCH_QUOTES.whatToDo.indexOf('If you cannot reach them'))
