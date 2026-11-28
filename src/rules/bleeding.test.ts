import type { BleedingAnswers, ClotSize, PadFill, RightNow, TimeOnPad } from '@/domain'
import { CLOT_SIZES, PAD_FILLS, RIGHT_NOW, TIMES_ON_PAD } from '@/domain'
import { BLEEDING_RULES, evaluateBleeding, meetsHeavyBleeding } from './bleeding'
import { SOURCES } from './sources'

const none: BleedingAnswers = { clot: 'none', pad: null, rightNow: 'neither' }
const pad = (fill: PadFill, timeOnPad: TimeOnPad) => ({ fill, timeOnPad })
const ids = (a: BleedingAnswers) => evaluateBleeding(a).reasons.map((r) => r.ruleId)

describe('bleeding: pad soaked within an hour (PCMCH)', () => {
  it('soaked in less than 1 hour is contact your care team now', () => {
    const r = evaluateBleeding({ ...none, pad: pad('soaked', 'under-1-hour') })
    expect(r.outcome).toBe('contact-care-team')
    expect(ids({ ...none, pad: pad('soaked', 'under-1-hour') })).toEqual([BLEEDING_RULES.padSoakedWithinAnHour.ruleId])
  })

  it('boundary: soaked in 1 to 2 hours is below the line, for a nurse to look at', () => {
    expect(evaluateBleeding({ ...none, pad: pad('soaked', '1-to-2-hours') }).outcome).toBe('not-sure')
  })

  it('soaked after longer than 2 hours is okay', () => {
    expect(evaluateBleeding({ ...none, pad: pad('soaked', 'longer') }).outcome).toBe('okay')
  })

  it('boundary: medium in less than 1 hour is not the published line, for a nurse to look at', () => {
    expect(evaluateBleeding({ ...none, pad: pad('medium', 'under-1-hour') }).outcome).toBe('not-sure')
  })

  it.each([
    ['medium', '1-to-2-hours'],
    ['medium', 'longer'],
    ['light', 'under-1-hour'],
    ['light', '1-to-2-hours'],
    ['light', 'longer'],
  ] as const)('%s pad after %s is okay', (fill, time) => {
    expect(evaluateBleeding({ ...none, pad: pad(fill, time) }).outcome).toBe('okay')
  })
})

describe('bleeding: clot larger than an egg (PCMCH)', () => {
  it('egg or bigger is contact your care team now', () => {
    expect(evaluateBleeding({ ...none, clot: 'egg-or-bigger' }).outcome).toBe('contact-care-team')
    expect(ids({ ...none, clot: 'egg-or-bigger' })).toEqual([BLEEDING_RULES.clotLargerThanEgg.ruleId])
  })

  it('boundary: loonie, the outline just below the egg, is for a nurse to look at, not urgent', () => {
    expect(evaluateBleeding({ ...none, clot: 'loonie' }).outcome).toBe('not-sure')
  })

  it.each(['none', 'pea', 'grape'] as const)('%s is okay', (clot) => {
    expect(evaluateBleeding({ ...none, clot }).outcome).toBe('okay')
  })
})

describe('bleeding: fainting or racing heart', () => {
  it.each(['fainted-or-nearly', 'heart-racing'] as const)('%s with a pad soaked within an hour is call 911', (rightNow) => {
    const r = evaluateBleeding({ clot: 'none', pad: pad('soaked', 'under-1-hour'), rightNow })
    expect(r.outcome).toBe('call-911')
    expect(r.reasons[0]?.ruleId).toBe(BLEEDING_RULES.faintOrRacingWithHeavyBleeding.ruleId)
  })

  it.each(['fainted-or-nearly', 'heart-racing'] as const)('%s with a clot egg or bigger is call 911', (rightNow) => {
    expect(evaluateBleeding({ clot: 'egg-or-bigger', pad: null, rightNow }).outcome).toBe('call-911')
  })

  it.each(['fainted-or-nearly', 'heart-racing'] as const)(
    'boundary: %s with bleeding below the line is contact your care team now, not 911',
    (rightNow) => {
      const r = evaluateBleeding({ clot: 'loonie', pad: pad('soaked', '1-to-2-hours'), rightNow })
      expect(r.outcome).toBe('contact-care-team')
      expect(r.reasons[0]?.ruleId).toBe(BLEEDING_RULES.faintOrRacing.ruleId)
    },
  )

  it('fainting with no bleeding answers is still contact your care team now (PCMCH lists it on its own)', () => {
    expect(evaluateBleeding({ ...none, rightNow: 'fainted-or-nearly' }).outcome).toBe('contact-care-team')
  })

  it('neither, with heavy bleeding, is contact not 911', () => {
    expect(evaluateBleeding({ clot: 'egg-or-bigger', pad: pad('soaked', 'under-1-hour'), rightNow: 'neither' }).outcome).toBe(
      'contact-care-team',
    )
  })
})

describe('bleeding: every combination', () => {
  const combos: BleedingAnswers[] = []
  for (const clot of CLOT_SIZES as readonly ClotSize[])
    for (const rightNow of RIGHT_NOW as readonly RightNow[]) {
      combos.push({ clot, pad: null, rightNow })
      for (const fill of PAD_FILLS) for (const t of TIMES_ON_PAD) combos.push({ clot, pad: pad(fill, t), rightNow })
    }

  it('covers all 150 answer combinations', () => expect(combos).toHaveLength(150))

  it.each(combos)('matches the written rule for %j', (a) => {
    const heavy = (a.pad?.fill === 'soaked' && a.pad.timeOnPad === 'under-1-hour') || a.clot === 'egg-or-bigger'
    const faint = a.rightNow !== 'neither'
    const review =
      a.clot === 'loonie' ||
      (a.pad?.fill === 'soaked' && a.pad.timeOnPad === '1-to-2-hours') ||
      (a.pad?.fill === 'medium' && a.pad.timeOnPad === 'under-1-hour')
    const expected = faint && heavy ? 'call-911' : heavy || faint ? 'contact-care-team' : review ? 'not-sure' : 'okay'
    const result = evaluateBleeding(a)
    expect(result.outcome).toBe(expected)
    expect(meetsHeavyBleeding(a)).toBe(heavy)
    expect(result.reasons.length === 0).toBe(expected === 'okay')
  })
})

describe('bleeding rules as data', () => {
  it('every rule cites a known source and never uses diagnosis words', () => {
    const known = Object.values(SOURCES).map((s) => s.id) as string[]
    for (const rule of Object.values(BLEEDING_RULES)) {
      expect(known).toContain(rule.sourceId)
      expect(rule.text).not.toMatch(/detect|diagnos|hemorrhag|haemorrhag/i)
    }
  })

  it('published thresholds cite the PCMCH sheet', () => {
    expect(BLEEDING_RULES.padSoakedWithinAnHour.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
    expect(BLEEDING_RULES.clotLargerThanEgg.sourceId).toBe(SOURCES.pcmchPatientSheet.id)
  })
})
