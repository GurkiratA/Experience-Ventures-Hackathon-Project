import type { HeadacheAnswers } from '@/domain'
import { PAIN_RELIEF, YES_NO_NOT_SURE } from '@/domain'
import { HEADACHE_RULES, evaluateHeadache } from './headache'
import { PCMCH_QUOTES, SOURCES } from './sources'

const calm: HeadacheAnswers = { worseThanUsual: 'no', visionChanged: 'no', painRelief: 'helped' }

describe('headache (PCMCH patient sheet wording)', () => {
  it('a usual headache that eased with pain medicine is okay', () => {
    expect(evaluateHeadache(calm)).toEqual({ outcome: 'okay', reasons: [] })
  })

  it('not having tried pain medicine is still okay', () => {
    expect(evaluateHeadache({ ...calm, painRelief: 'not-tried' }).outcome).toBe('okay')
  })

  it('sudden or very bad, worse than or different from usual, is contact your care team now', () => {
    const r = evaluateHeadache({ ...calm, worseThanUsual: 'yes' })
    expect(r.outcome).toBe('contact-care-team')
    expect(r.reasons.map((x) => x.ruleId)).toEqual([HEADACHE_RULES.worseThanUsual.ruleId])
  })

  it('a sudden vision change is contact your care team now', () => {
    expect(evaluateHeadache({ ...calm, visionChanged: 'yes' }).outcome).toBe('contact-care-team')
  })

  it('not improving with Tylenol or Advil is contact your care team now', () => {
    expect(evaluateHeadache({ ...calm, painRelief: 'did-not-help' }).outcome).toBe('contact-care-team')
  })

  it('not sure goes to a nurse to look at, never an urgent screen', () => {
    expect(evaluateHeadache({ ...calm, worseThanUsual: 'not-sure' }).outcome).toBe('not-sure')
    expect(evaluateHeadache({ ...calm, visionChanged: 'not-sure' }).outcome).toBe('not-sure')
  })

  it('a contact sign outranks a not sure answer, and both reasons reach the nurse', () => {
    const r = evaluateHeadache({ worseThanUsual: 'not-sure', visionChanged: 'yes', painRelief: 'helped' })
    expect(r.outcome).toBe('contact-care-team')
    expect(r.reasons.map((x) => x.ruleId)).toEqual([HEADACHE_RULES.visionChanged.ruleId, HEADACHE_RULES.notSure.ruleId])
  })

  it('no headache answer ever gives call 911 (the sheet has no 911 line for headache alone)', () => {
    for (const w of YES_NO_NOT_SURE)
      for (const v of YES_NO_NOT_SURE)
        for (const p of PAIN_RELIEF) {
          expect(evaluateHeadache({ worseThanUsual: w, visionChanged: v, painRelief: p }).outcome).not.toBe('call-911')
        }
  })

  it('published rules cite the PCMCH sheet and their wording appears in it', () => {
    expect(HEADACHE_RULES.worseThanUsual.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
    expect(HEADACHE_RULES.visionChanged.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
    expect(HEADACHE_RULES.painReliefDidNotHelp.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
    expect(PCMCH_QUOTES.headache).toContain('worse than usual or feels different from your usual headaches')
    expect(PCMCH_QUOTES.headache).toContain('not improve with over-the-counter pain medicines like Tylenol or Advil')
    expect(PCMCH_QUOTES.vision).toContain('blurred vision, spots, flashing lights or losing part of your vision')
    for (const rule of Object.values(HEADACHE_RULES)) expect(rule.text).not.toMatch(/detect|diagnos|migraine|preeclampsia/i)
  })
})
