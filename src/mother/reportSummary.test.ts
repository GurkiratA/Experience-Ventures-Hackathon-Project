import type { BleedingReport, HeadacheReport } from '@/domain'
import { evaluateBleeding, evaluateHeadache } from '@/rules'
import { reportHeading, reportTitle, summarizeReport } from './reportSummary'

const bleeding = (answers: BleedingReport['answers']): BleedingReport => ({
  id: 'r1',
  motherId: 'm',
  kind: 'bleeding',
  submittedAt: new Date(2026, 10, 28, 21, 42).toISOString(),
  answers,
  result: evaluateBleeding(answers),
})

describe('summarizeReport', () => {
  it('says the pad, how long it was on and how she is right now', () => {
    const r = bleeding({ clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'heart-racing' })
    expect(summarizeReport(r)).toEqual([
      { label: 'Pad', value: 'Soaked, on for less than 1 hour' },
      { label: 'Right now', value: 'Heart racing' },
    ])
    expect(reportTitle(r)).toBe('Bleeding check')
  })

  it('says the clot when she matched a clot', () => {
    const r = bleeding({ clot: 'egg-or-bigger', pad: null, rightNow: 'neither' })
    expect(summarizeReport(r)[0]).toEqual({ label: 'Biggest clot', value: 'Egg or bigger' })
  })

  it('lists the three headache answers', () => {
    const answers = { worseThanUsual: 'no', visionChanged: 'not-sure', painRelief: 'did-not-help' } as const
    const r: HeadacheReport = { id: 'h', motherId: 'm', kind: 'headache', submittedAt: '', answers, result: evaluateHeadache(answers) }
    expect(summarizeReport(r).map((l) => l.value)).toEqual(['No', 'Not sure', "Didn't help"])
    expect(reportTitle(r)).toBe('Headache check')
  })
})

describe('reportHeading', () => {
  const now = new Date(2026, 10, 28, 23, 0)
  it('calls an evening or overnight report tonight’s, a daytime one today’s, an older one the last', () => {
    expect(reportHeading(new Date(2026, 10, 28, 21, 42).toISOString(), now)).toBe('Tonight’s report')
    expect(reportHeading(new Date(2026, 10, 28, 15, 58).toISOString(), now)).toBe('Today’s report')
    expect(reportHeading(new Date(2026, 10, 26, 21, 0).toISOString(), now)).toBe('Last report')
  })
})
