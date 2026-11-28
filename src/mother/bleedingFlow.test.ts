import { CLOT_SIZES, PAD_FILLS, TIMES_ON_PAD } from '@/domain'
import { evaluateBleeding } from '@/rules'
import {
  bleedingAlreadyMet,
  bleedingSteps,
  canShowBleedingStep,
  choosePath,
  firstOpenBleedingStep,
  nextBleedingStep,
  toBleedingAnswers,
} from './bleedingFlow'

describe('bleeding check steps', () => {
  it('asks right now last on both paths', () => {
    expect(bleedingSteps('clot')).toEqual(['what', 'clot', 'now'])
    expect(bleedingSteps('pad')).toEqual(['what', 'pad', 'time', 'now'])
    expect(bleedingSteps(undefined)).toEqual(['what', 'clot', 'now'])
  })

  it('finds the first unanswered step', () => {
    expect(firstOpenBleedingStep({})).toBe('what')
    expect(firstOpenBleedingStep({ path: 'clot' })).toBe('clot')
    expect(firstOpenBleedingStep({ path: 'clot', clot: 'grape' })).toBe('now')
    expect(firstOpenBleedingStep({ path: 'pad' })).toBe('pad')
    expect(firstOpenBleedingStep({ path: 'pad', padFill: 'soaked' })).toBe('time')
    expect(firstOpenBleedingStep({ path: 'pad', padFill: 'soaked', timeOnPad: 'longer' })).toBe('now')
  })

  it('never shows a step before its earlier answers exist, or a step off her path', () => {
    expect(canShowBleedingStep('what', {})).toBe(true)
    expect(canShowBleedingStep('clot', {})).toBe(false)
    expect(canShowBleedingStep('now', { path: 'pad', padFill: 'light' })).toBe(false)
    expect(canShowBleedingStep('time', { path: 'pad', padFill: 'light' })).toBe(true)
    expect(canShowBleedingStep('pad', { path: 'clot', clot: 'pea' })).toBe(false)
    // Going back to an earlier step keeps it reachable.
    expect(canShowBleedingStep('clot', { path: 'clot', clot: 'pea' })).toBe(true)
  })

  it('moves to the next step on her path and stops at right now', () => {
    expect(nextBleedingStep('what', { path: 'pad' })).toBe('pad')
    expect(nextBleedingStep('what', { path: 'clot' })).toBe('clot')
    expect(nextBleedingStep('pad', { path: 'pad' })).toBe('time')
    expect(nextBleedingStep('now', { path: 'pad' })).toBeUndefined()
  })

  it('switching path drops answers from the other path', () => {
    expect(choosePath({ path: 'clot', clot: 'egg-or-bigger' }, 'pad')).toEqual({ path: 'pad' })
    const same = { path: 'pad' as const, padFill: 'soaked' as const }
    expect(choosePath(same, 'pad')).toBe(same)
  })

  it('builds the store answers for each path', () => {
    expect(toBleedingAnswers({ path: 'clot', clot: 'loonie' }, 'neither')).toEqual({ clot: 'loonie', pad: null, rightNow: 'neither' })
    expect(toBleedingAnswers({ path: 'pad', padFill: 'soaked', timeOnPad: 'under-1-hour' }, 'heart-racing')).toEqual({
      clot: 'none',
      pad: { fill: 'soaked', timeOnPad: 'under-1-hour' },
      rightNow: 'heart-racing',
    })
    expect(toBleedingAnswers({ path: 'pad', padFill: 'soaked' }, 'neither')).toBeNull()
    expect(toBleedingAnswers({}, 'neither')).toBeNull()
  })
})

describe('bleedingAlreadyMet: the urgent banner before the last tap', () => {
  it('is met by a pad soaked in under an hour or a clot the size of the egg', () => {
    expect(bleedingAlreadyMet({ path: 'pad', padFill: 'soaked', timeOnPad: 'under-1-hour' })).toBe(true)
    expect(bleedingAlreadyMet({ path: 'clot', clot: 'egg-or-bigger' })).toBe(true)
  })

  it('is not met below the published line or before the card answers are in', () => {
    expect(bleedingAlreadyMet({ path: 'pad', padFill: 'medium', timeOnPad: 'under-1-hour' })).toBe(false)
    expect(bleedingAlreadyMet({ path: 'pad', padFill: 'soaked', timeOnPad: '1-to-2-hours' })).toBe(false)
    expect(bleedingAlreadyMet({ path: 'clot', clot: 'loonie' })).toBe(false)
    expect(bleedingAlreadyMet({ path: 'pad', padFill: 'soaked' })).toBe(false)
  })

  it('agrees with the shared rule for every card answer: met means the outcome is at least contact now', () => {
    const drafts = [
      ...CLOT_SIZES.map((clot) => ({ path: 'clot' as const, clot })),
      ...PAD_FILLS.flatMap((padFill) => TIMES_ON_PAD.map((timeOnPad) => ({ path: 'pad' as const, padFill, timeOnPad }))),
    ]
    for (const d of drafts) {
      const outcome = evaluateBleeding(toBleedingAnswers(d, 'neither')!).outcome
      expect(bleedingAlreadyMet(d)).toBe(outcome === 'contact-care-team')
    }
  })
})
