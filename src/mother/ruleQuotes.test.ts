import { BLEEDING_RULES, HEADACHE_RULES, PCMCH_QUOTES, SOURCES } from '@/rules'
import { CANNOT_REACH_QUOTE, SEVERE_OR_UNSAFE_QUOTE, leadQuote, quoteForReason } from './ruleQuotes'
import { motherStrings } from './strings'

const pcmch = Object.values(PCMCH_QUOTES)

describe('what her urgent screen quotes', () => {
  const urgentRules = [...Object.values(BLEEDING_RULES), ...Object.values(HEADACHE_RULES)].filter(
    (r) => r.outcome === 'contact-care-team' || r.outcome === 'call-911',
  )

  it.each(urgentRules.map((r) => [r.ruleId, r] as const))('%s quotes published wording verbatim', (_id, rule) => {
    const quote = quoteForReason(rule)
    if (rule.sourceId === SOURCES.pcmchPatientSheet.id) {
      expect(pcmch.some((q) => q.includes(quote))).toBe(true)
      expect(quote).not.toBe(rule.text)
    } else {
      // The team's 911 rule is quoted as written.
      expect(quote).toBe(rule.text)
    }
  })

  it('quotes the most urgent rule first', () => {
    expect(
      leadQuote({ outcome: 'call-911', reasons: [BLEEDING_RULES.faintOrRacingWithHeavyBleeding, BLEEDING_RULES.padSoakedWithinAnHour] }),
    ).toBe(BLEEDING_RULES.faintOrRacingWithHeavyBleeding.text)
    expect(leadQuote({ outcome: 'okay', reasons: [] })).toBeUndefined()
  })

  it('takes the PCMCH what-to-do sentences verbatim', () => {
    expect(SEVERE_OR_UNSAFE_QUOTE).toBe('If your symptoms feel severe or you feel unsafe, call 911.')
    expect(CANNOT_REACH_QUOTE.startsWith('If you cannot reach them, go to an urgent care clinic')).toBe(true)
    expect(PCMCH_QUOTES.whatToDo.endsWith(CANNOT_REACH_QUOTE)).toBe(true)
  })
})

describe('mother strings', () => {
  function allText(value: unknown): string[] {
    if (typeof value === 'string') return [value]
    if (typeof value === 'function') return [String((value as (...a: string[]) => string)('X', 'Y'))]
    if (value && typeof value === 'object') return Object.values(value).flatMap(allText)
    return []
  }

  it('never use diagnosis or detection words', () => {
    for (const text of allText(motherStrings)) {
      expect(text).not.toMatch(/detect|hemorrhag|haemorrhag|diagnos|depress|preeclampsia|you have /i)
    }
  })
})
