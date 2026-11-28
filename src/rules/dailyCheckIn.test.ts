import type { DailyCheckInAnswers, RuleResult } from '@/domain'
import { EMERGENCY_SIGNS, FEELINGS, FEVER_ANSWERS } from '@/domain'
import { evaluateBleeding } from './bleeding'
import { CHECK_IN_RULES, checkInStatusFor, dailyCheckInQuestions, evaluateDailyCheckIn, singleCheckFor } from './dailyCheckIn'
import { evaluateHeadache } from './headache'
import { evaluateIncision } from './incision'
import { SOURCES } from './sources'

const calm: DailyCheckInAnswers = { feeling: 'good', bleeding: 'lighter', pain: 'none', fever: 'no', rightNow: 'none' }

describe('daily check-in questions', () => {
  it('asks five questions after a vaginal birth and six after a C-section (the incision question)', () => {
    expect(dailyCheckInQuestions('vaginal')).toEqual(['feeling', 'bleeding', 'pain', 'fever', 'rightNow'])
    expect(dailyCheckInQuestions('c-section')).toEqual(['feeling', 'bleeding', 'pain', 'incision', 'fever', 'rightNow'])
  })

  it('sends answers that need measuring into a single check, and nothing else', () => {
    expect(singleCheckFor('bleeding', { bleeding: 'heavier' })).toBe('bleeding')
    expect(singleCheckFor('bleeding', { bleeding: 'same' })).toBeUndefined()
    expect(singleCheckFor('pain', { pain: 'headache' })).toBe('headache')
    expect(singleCheckFor('pain', { pain: 'belly' })).toBeUndefined()
    expect(singleCheckFor('incision', { incision: 'off' })).toBe('incision')
    expect(singleCheckFor('fever', { fever: '38-or-higher' })).toBeUndefined()
  })
})

describe('daily check-in rules', () => {
  it('nothing of note is okay, and summarises as fine', () => {
    const r = evaluateDailyCheckIn(calm)
    expect(r).toEqual({ outcome: 'okay', reasons: [] })
    expect(checkInStatusFor(r)).toBe('fine')
  })

  it.each(EMERGENCY_SIGNS.filter((s) => s !== 'none'))('"%s" right now is call 911', (sign) => {
    const r = evaluateDailyCheckIn({ ...calm, rightNow: sign })
    expect(r.outcome).toBe('call-911')
    expect(checkInStatusFor(r)).toBe('not-fine')
  })

  it('feeling unsafe is the PCMCH 911 line; chest pain, breathing and thoughts of harm are a team draft', () => {
    expect(CHECK_IN_RULES.feelUnsafe.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
    for (const rule of [CHECK_IN_RULES.chestPain, CHECK_IN_RULES.hardToBreathe, CHECK_IN_RULES.thoughtsOfHarm]) {
      expect(rule.sourceId).toBe(SOURCES.teamCheckInDraft.id)
    }
  })

  it('PCMCH contact-now signs: very sad or anxious, strong belly pain, a fever of 38°C or chills', () => {
    for (const answers of [
      { ...calm, feeling: 'very-sad-or-anxious' },
      { ...calm, pain: 'belly' },
      { ...calm, fever: '38-or-higher' },
      { ...calm, fever: 'chills-or-unwell' },
    ] satisfies DailyCheckInAnswers[]) {
      const r = evaluateDailyCheckIn(answers)
      expect(r.outcome).toBe('contact-care-team')
      expect(r.reasons[0]?.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
    }
  })

  it('low or worried, or not sure about a fever, is for a nurse to look at (team draft), never urgent', () => {
    for (const answers of [{ ...calm, feeling: 'low-or-worried' }, { ...calm, fever: 'not-sure' }] satisfies DailyCheckInAnswers[]) {
      const r = evaluateDailyCheckIn(answers)
      expect(r.outcome).toBe('not-sure')
      expect(r.reasons.every((x) => x.sourceId === SOURCES.teamCheckInDraft.id)).toBe(true)
      expect(checkInStatusFor(r)).toBe('not-sure')
    }
  })

  it('every feeling and fever answer gives an outcome (no gaps)', () => {
    for (const feeling of FEELINGS) for (const fever of FEVER_ANSWERS) expect(evaluateDailyCheckIn({ ...calm, feeling, fever }).outcome).toBeTruthy()
  })

  it('a single check she finished folds into the result, most urgent first', () => {
    const bleeding = { kind: 'bleeding' as const, result: evaluateBleeding({ clot: 'egg-or-bigger', pad: null, rightNow: 'neither' }) }
    const r = evaluateDailyCheckIn({ ...calm, bleeding: 'heavier', feeling: 'low-or-worried' }, [bleeding])
    expect(r.outcome).toBe('contact-care-team')
    expect(r.reasons.map((x) => x.ruleId)).toEqual(['bleeding.contact.clot-larger-than-egg', CHECK_IN_RULES.lowOrWorried.ruleId])
  })

  it('a 911 bleeding result makes the whole check-in call 911', () => {
    const bleeding = { kind: 'bleeding' as const, result: evaluateBleeding({ clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'heart-racing' }) }
    expect(evaluateDailyCheckIn({ feeling: 'good', bleeding: 'heavier' }, [bleeding]).outcome).toBe('call-911')
  })

  it('a calm single check keeps a calm check-in calm', () => {
    const headache = { kind: 'headache' as const, result: evaluateHeadache({ worseThanUsual: 'no', visionChanged: 'no', painRelief: 'helped' }) }
    const incision = { kind: 'incision' as const, result: evaluateIncision({ redSwollenOrWarm: 'no', leakingOrOpening: 'no', painWorse: 'no' }) }
    expect(evaluateDailyCheckIn({ ...calm, pain: 'headache', incision: 'off' }, [headache, incision]).outcome).toBe('okay')
  })

  it('an answer that needed a check she never finished goes to a nurse to look at', () => {
    for (const answers of [{ ...calm, bleeding: 'heavier' }, { ...calm, pain: 'headache' }, { ...calm, incision: 'off' }] satisfies DailyCheckInAnswers[]) {
      expect(evaluateDailyCheckIn(answers).reasons.map((r) => r.ruleId)).toContain(CHECK_IN_RULES.checkNotFinished.ruleId)
    }
  })

  it('never repeats a reason and never words a diagnosis', () => {
    const check: { kind: 'headache'; result: RuleResult } = { kind: 'headache', result: evaluateHeadache({ worseThanUsual: 'yes', visionChanged: 'yes', painRelief: 'did-not-help' }) }
    const r = evaluateDailyCheckIn({ ...calm, pain: 'headache' }, [check, check])
    expect(new Set(r.reasons.map((x) => x.ruleId)).size).toBe(r.reasons.length)
    for (const rule of Object.values(CHECK_IN_RULES)) expect(rule.text).not.toMatch(/detect|diagnos|hemorrhage|infection|preeclampsia|depression/i)
  })

  it('maps every outcome to the check-in status the nurse list and circle nudges read', () => {
    expect(checkInStatusFor({ outcome: 'okay', reasons: [] })).toBe('fine')
    expect(checkInStatusFor({ outcome: 'not-sure', reasons: [] })).toBe('not-sure')
    expect(checkInStatusFor({ outcome: 'contact-care-team', reasons: [] })).toBe('not-fine')
    expect(checkInStatusFor({ outcome: 'call-911', reasons: [] })).toBe('not-fine')
  })
})
