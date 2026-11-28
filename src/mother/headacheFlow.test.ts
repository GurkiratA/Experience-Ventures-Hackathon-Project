import { PAIN_RELIEF, YES_NO_NOT_SURE } from '@/domain'
import { evaluateHeadache } from '@/rules'
import { canShowHeadacheStep, firstOpenHeadacheStep, headacheAlreadyMet, toHeadacheAnswers } from './headacheFlow'

describe('headache check steps', () => {
  it('takes three taps in order', () => {
    expect(firstOpenHeadacheStep({})).toBe('worse')
    expect(firstOpenHeadacheStep({ worseThanUsual: 'no' })).toBe('vision')
    expect(firstOpenHeadacheStep({ worseThanUsual: 'no', visionChanged: 'no' })).toBe('relief')
    expect(canShowHeadacheStep('relief', { worseThanUsual: 'no' })).toBe(false)
    expect(canShowHeadacheStep('worse', { worseThanUsual: 'no', visionChanged: 'no' })).toBe(true)
  })

  it('builds the store answers only when the first two are in', () => {
    expect(toHeadacheAnswers({ worseThanUsual: 'yes' }, 'helped')).toBeNull()
    expect(toHeadacheAnswers({ worseThanUsual: 'no', visionChanged: 'not-sure' }, 'not-tried')).toEqual({
      worseThanUsual: 'no',
      visionChanged: 'not-sure',
      painRelief: 'not-tried',
    })
  })
})

describe('headacheAlreadyMet: the urgent banner before the last tap', () => {
  it('is met as soon as a yes meets a PCMCH headache or vision sign', () => {
    expect(headacheAlreadyMet({ worseThanUsual: 'yes' })).toBe(true)
    expect(headacheAlreadyMet({ worseThanUsual: 'no', visionChanged: 'yes' })).toBe(true)
  })

  it('is not met by no or not sure', () => {
    expect(headacheAlreadyMet({})).toBe(false)
    expect(headacheAlreadyMet({ worseThanUsual: 'not-sure' })).toBe(false)
    expect(headacheAlreadyMet({ worseThanUsual: 'no', visionChanged: 'not-sure' })).toBe(false)
  })

  it('never says met when the final outcome could still be below contact now', () => {
    for (const worseThanUsual of YES_NO_NOT_SURE) {
      for (const visionChanged of YES_NO_NOT_SURE) {
        if (!headacheAlreadyMet({ worseThanUsual, visionChanged })) continue
        for (const painRelief of PAIN_RELIEF) {
          expect(evaluateHeadache({ worseThanUsual, visionChanged, painRelief }).outcome).toBe('contact-care-team')
        }
      }
    }
  })
})
