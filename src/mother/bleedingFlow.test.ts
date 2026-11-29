import type { BleedingPhoto } from '@/domain'
import { CLOT_SIZES, PAD_FILLS, TIMES_ON_PAD } from '@/domain'
import { evaluateBleeding } from '@/rules'
import type { PhotoScan } from '@/scan/scanPhoto'
import {
  type BleedingDraft,
  bleedingAlreadyMet,
  bleedingSteps,
  canShowBleedingStep,
  choosePath,
  confirmMeasured,
  firstOpenBleedingStep,
  nextBleedingStep,
  previousBleedingStep,
  measuredAnswer,
  toBleedingAnswers,
  toBleedingMeasurement,
  withScan,
} from './bleedingFlow'

const photo: BleedingPhoto = { dataUrl: 'data:image/jpeg;base64,AAAA', width: 4, height: 3, outlines: [] }
const loonieScan: PhotoScan = {
  status: 'measured',
  measure: { kind: 'clot', size: 'loonie', longestMm: 27, outlineMm: [] },
  biggerThanEgg: false,
  photo,
}
const soakedScan: PhotoScan = { status: 'measured', measure: { kind: 'pad', fill: 'soaked', share: 0.9 }, biggerThanEgg: false, photo }
/** Too close to call: shown as the higher step (loonie), close to grape. */
const unsureClot: PhotoScan = { ...loonieScan, status: 'unsure', measure: { kind: 'clot', size: 'loonie', longestMm: 25, outlineMm: [], closeTo: 'grape' } }
const noCard: PhotoScan = { status: 'failed', problem: 'no-card', photo }

const hand = (d: BleedingDraft): BleedingDraft => ({ mode: 'hand', ...d })

describe('bleeding check steps by hand', () => {
  it('asks right now last on both paths', () => {
    expect(bleedingSteps(hand({ path: 'clot' }))).toEqual(['what', 'clot', 'now'])
    expect(bleedingSteps(hand({ path: 'pad' }))).toEqual(['what', 'pad', 'time', 'now'])
    expect(bleedingSteps(hand({}))).toEqual(['what', 'clot', 'now'])
  })

  it('finds the first unanswered step', () => {
    expect(firstOpenBleedingStep(hand({}))).toBe('what')
    expect(firstOpenBleedingStep(hand({ path: 'clot' }))).toBe('clot')
    expect(firstOpenBleedingStep(hand({ path: 'clot', clot: 'grape' }))).toBe('now')
    expect(firstOpenBleedingStep(hand({ path: 'pad' }))).toBe('pad')
    expect(firstOpenBleedingStep(hand({ path: 'pad', padFill: 'soaked' }))).toBe('time')
    expect(firstOpenBleedingStep(hand({ path: 'pad', padFill: 'soaked', timeOnPad: 'longer' }))).toBe('now')
  })

  it('never shows a step before its earlier answers exist, or a step off her path', () => {
    expect(canShowBleedingStep('what', {})).toBe(true)
    expect(canShowBleedingStep('clot', hand({}))).toBe(false)
    expect(canShowBleedingStep('now', hand({ path: 'pad', padFill: 'light' }))).toBe(false)
    expect(canShowBleedingStep('time', hand({ path: 'pad', padFill: 'light' }))).toBe(true)
    expect(canShowBleedingStep('pad', hand({ path: 'clot', clot: 'pea' }))).toBe(false)
    expect(canShowBleedingStep('measured', hand({ path: 'clot', clot: 'pea' }))).toBe(false)
    // Going back to an earlier step keeps it reachable.
    expect(canShowBleedingStep('clot', hand({ path: 'clot', clot: 'pea' }))).toBe(true)
  })

  it('moves to the next step on her path and stops at right now', () => {
    expect(nextBleedingStep('what', hand({ path: 'pad' }))).toBe('pad')
    expect(nextBleedingStep('what', hand({ path: 'clot' }))).toBe('clot')
    expect(nextBleedingStep('pad', hand({ path: 'pad' }))).toBe('time')
    expect(nextBleedingStep('now', hand({ path: 'pad' }))).toBeUndefined()
    expect(previousBleedingStep('what', hand({}))).toBe('photo')
  })

  it('switching path drops answers from the other path, and from a photo', () => {
    expect(choosePath(hand({ path: 'clot', clot: 'egg-or-bigger' }), 'pad')).toEqual({ mode: 'hand', path: 'pad' })
    const same = hand({ path: 'pad', padFill: 'soaked' })
    expect(choosePath(same, 'pad')).toBe(same)
    expect(choosePath(withScan(loonieScan), 'clot')).toEqual({ mode: 'hand', path: 'clot' })
  })

  it('records every answer as by hand, with no measure or photo', () => {
    expect(toBleedingMeasurement(hand({ path: 'clot', clot: 'pea' }))).toEqual({ checked: 'clot', origin: { clot: 'hand', rightNow: 'hand' } })
    expect(toBleedingMeasurement(hand({ path: 'pad', padFill: 'light', timeOnPad: 'longer' }))).toEqual({
      checked: 'pad',
      origin: { padFill: 'hand', timeOnPad: 'hand', rightNow: 'hand' },
    })
  })
})

describe('bleeding check steps from a photo', () => {
  it('counts photo, measured, then what a photo cannot answer', () => {
    expect(bleedingSteps({})).toEqual(['photo', 'measured', 'now'])
    expect(bleedingSteps(withScan(loonieScan))).toEqual(['photo', 'measured', 'now'])
    expect(bleedingSteps(withScan(soakedScan))).toEqual(['photo', 'measured', 'time', 'now'])
  })

  it('opens the measured value, even when too close to call', () => {
    expect(firstOpenBleedingStep({})).toBe('photo')
    expect(firstOpenBleedingStep(withScan(loonieScan))).toBe('measured')
    expect(firstOpenBleedingStep(withScan(unsureClot))).toBe('measured')
    expect(firstOpenBleedingStep(withScan(noCard))).toBe('measured')
    expect(measuredAnswer(unsureClot)).toBe('loonie')
    expect(measuredAnswer(noCard)).toBeUndefined()
    expect(previousBleedingStep('clot', withScan(unsureClot))).toBe('measured')
  })

  it('"Looks right" then right now; the tiles count as the measured step', () => {
    const kept = confirmMeasured(withScan(loonieScan))
    expect(kept.clot).toBe('loonie')
    expect(nextBleedingStep('measured', kept)).toBe('now')
    expect(nextBleedingStep('clot', kept)).toBe('now')
    expect(canShowBleedingStep('now', kept)).toBe(true)
    expect(canShowBleedingStep('now', withScan(loonieScan))).toBe(false)
    expect(canShowBleedingStep('clot', withScan(loonieScan))).toBe(true)
    expect(canShowBleedingStep('pad', withScan(loonieScan))).toBe(false)
    expect(canShowBleedingStep('clot', withScan(noCard))).toBe(false)
    expect(previousBleedingStep('clot', kept)).toBe('measured')
    const pad = confirmMeasured(withScan(soakedScan))
    expect(nextBleedingStep('measured', pad)).toBe('time')
    expect(firstOpenBleedingStep(pad)).toBe('time')
  })

  it('a new photo starts afresh, dropping earlier answers and the photo choice', () => {
    expect(withScan(soakedScan)).toEqual({ mode: 'photo', path: 'pad', scan: soakedScan })
    expect(withScan(noCard)).toEqual({ mode: 'photo', scan: noCard })
  })

  it('records photo, photo-changed or hand, and the photo only when she chose to send it', () => {
    const kept = confirmMeasured(withScan(loonieScan))
    expect(toBleedingMeasurement(kept)).toEqual({ checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' }, measured: loonieScan.measure })
    expect(toBleedingMeasurement({ ...kept, sendPhoto: true })?.photo).toBe(photo)
    expect(toBleedingMeasurement({ ...kept, clot: 'egg-or-bigger' })?.origin.clot).toBe('photo-changed')
    // Too close to call: still from the photo, and the measure says what it was close to.
    expect(toBleedingMeasurement(confirmMeasured(withScan(unsureClot)))).toEqual({
      checked: 'clot',
      origin: { clot: 'photo', rightNow: 'hand' },
      measured: unsureClot.measure,
    })
    expect(toBleedingMeasurement({ ...withScan(unsureClot), clot: 'grape', sendPhoto: true })).toEqual({
      checked: 'clot',
      origin: { clot: 'photo-changed', rightNow: 'hand' },
      measured: { kind: 'clot', size: 'loonie', longestMm: 25, outlineMm: [], closeTo: 'grape' },
      photo,
    })
    expect(toBleedingMeasurement({ ...confirmMeasured(withScan(soakedScan)), timeOnPad: 'longer' })).toEqual({
      checked: 'pad',
      origin: { padFill: 'photo', timeOnPad: 'hand', rightNow: 'hand' },
      measured: soakedScan.measure,
    })
    expect(toBleedingMeasurement(withScan(loonieScan))).toBeNull()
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
