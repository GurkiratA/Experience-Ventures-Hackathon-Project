import type { CheckInStatus, RuleOutcome, RuleReason, RuleResult, StatusTone } from '@/domain'
import { RULE_OUTCOMES } from '@/domain'

/** A rule as data: its id, the outcome it gives, the plain wording it measures against, and its source. */
export interface RuleDefinition extends RuleReason {
  outcome: RuleOutcome
}

/** Outcomes from least to most urgent. */
export function urgencyIndex(outcome: RuleOutcome): number {
  return RULE_OUTCOMES.indexOf(outcome)
}

/** The most urgent of several outcomes; okay when there are none. */
export function mostUrgent(outcomes: readonly RuleOutcome[]): RuleOutcome {
  return outcomes.reduce<RuleOutcome>((worst, o) => (urgencyIndex(o) > urgencyIndex(worst) ? o : worst), 'okay')
}

/** Turn the rules that matched into a result: overall outcome plus reasons, most urgent first. */
export function toResult(matched: readonly RuleDefinition[]): RuleResult {
  const reasons = [...matched]
    .sort((a, b) => urgencyIndex(b.outcome) - urgencyIndex(a.outcome))
    .map(({ ruleId, text, sourceId }) => ({ ruleId, text, sourceId }))
  return { outcome: mostUrgent(matched.map((m) => m.outcome)), reasons }
}

/** Whether an outcome takes over her screen (red is reserved for these two). */
export function isUrgent(outcome: RuleOutcome): outcome is 'contact-care-team' | 'call-911' {
  return outcome === 'contact-care-team' || outcome === 'call-911'
}

/** Status dot tone for a rule outcome. */
export function toneForOutcome(outcome: RuleOutcome): StatusTone {
  switch (outcome) {
    case 'okay':
      return 'okay'
    case 'not-sure':
      return 'not-sure'
    case 'contact-care-team':
    case 'call-911':
      return 'urgent'
  }
}

/** Status dot tone for a daily check-in. */
export function toneForCheckIn(status: CheckInStatus): StatusTone {
  switch (status) {
    case 'fine':
      return 'okay'
    case 'not-sure':
      return 'not-sure'
    case 'not-fine':
      return 'not-okay'
    case 'missed':
      return 'missed'
  }
}

/** Status tones from calmest to most severe. */
const TONE_SEVERITY: readonly StatusTone[] = ['okay', 'missed', 'not-sure', 'not-okay', 'urgent']

/** The most severe of several tones (one dot per row on the nurse list). */
export function worstTone(tones: readonly StatusTone[]): StatusTone {
  return tones.reduce<StatusTone>((worst, t) => (TONE_SEVERITY.indexOf(t) > TONE_SEVERITY.indexOf(worst) ? t : worst), 'okay')
}
