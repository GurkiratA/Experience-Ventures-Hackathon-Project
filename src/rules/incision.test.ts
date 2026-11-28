import type { IncisionAnswers } from '@/domain'
import { YES_NO_NOT_SURE } from '@/domain'
import { INCISION_RULES, evaluateIncision } from './incision'
import { SOURCES } from './sources'

const calm: IncisionAnswers = { redSwollenOrWarm: 'no', leakingOrOpening: 'no', painWorse: 'no' }

describe('incision check', () => {
  it('all no is okay', () => {
    expect(evaluateIncision(calm)).toEqual({ outcome: 'okay', reasons: [] })
  })

  it.each(['redSwollenOrWarm', 'leakingOrOpening', 'painWorse'] as const)('a yes to %s is contact your care team now', (key) => {
    expect(evaluateIncision({ ...calm, [key]: 'yes' }).outcome).toBe('contact-care-team')
  })

  it('any not sure goes to a nurse to look at', () => {
    expect(evaluateIncision({ ...calm, leakingOrOpening: 'not-sure' })).toEqual({
      outcome: 'not-sure',
      reasons: [{ ruleId: INCISION_RULES.notSure.ruleId, text: INCISION_RULES.notSure.text, sourceId: SOURCES.teamCheckInDraft.id }],
    })
  })

  it('only the worsening pain rule is from the PCMCH sheet; the rest is a team draft for sign-off', () => {
    expect(INCISION_RULES.painWorse.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
    expect(INCISION_RULES.redSwollenOrWarm.sourceId).toBe(SOURCES.teamCheckInDraft.id)
    expect(INCISION_RULES.leakingOrOpening.sourceId).toBe(SOURCES.teamCheckInDraft.id)
  })

  it('gives an outcome for all 27 answer combinations, contact winning over not sure', () => {
    for (const a of YES_NO_NOT_SURE)
      for (const b of YES_NO_NOT_SURE)
        for (const c of YES_NO_NOT_SURE) {
          const r = evaluateIncision({ redSwollenOrWarm: a, leakingOrOpening: b, painWorse: c })
          const expected = [a, b, c].includes('yes') ? 'contact-care-team' : [a, b, c].includes('not-sure') ? 'not-sure' : 'okay'
          expect(r.outcome).toBe(expected)
        }
  })
})
