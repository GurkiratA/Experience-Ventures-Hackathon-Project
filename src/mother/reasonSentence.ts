import type { RuleResult } from '@/domain'
import { motherStrings as t } from './strings'

/** The one sentence on an urgent screen: the most urgent rule met, in her words. Never a quoted rule or a diagnosis. */
export function reasonSentence(result: RuleResult): string {
  const lead = result.reasons[0]
  return (lead && t.outcome.reason[lead.ruleId]) ?? t.outcome.fallback
}
