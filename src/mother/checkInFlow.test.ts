import {
  answersFrom,
  awaitingCheck,
  canShowQuestion,
  checkInPath,
  emptyDraft,
  firstOpenQuestion,
  isAnswered,
  previousQuestion,
  reportIdsFrom,
  takeReport,
  withAnswer,
} from './checkInFlow'

const base = emptyDraft('2026-11-28', '2026-11-28T10:00:00.000Z')

describe('daily check-in flow', () => {
  it('starts at the first question and walks the list for her birth type', () => {
    expect(firstOpenQuestion('c-section', base)).toBe('feeling')
    const d = withAnswer(withAnswer(base, 'feeling', 'good'), 'bleeding', 'lighter')
    expect(firstOpenQuestion('c-section', d)).toBe('pain')
    const e = withAnswer(withAnswer(d, 'pain', 'none'), 'fever', 'no')
    expect(firstOpenQuestion('vaginal', e)).toBe('rightNow')
    expect(firstOpenQuestion('c-section', e)).toBe('incision')
  })

  it('a question further on cannot be shown before the ones before it', () => {
    expect(canShowQuestion('fever', 'vaginal', base)).toBe(false)
    expect(canShowQuestion('incision', 'vaginal', base)).toBe(false)
    expect(canShowQuestion('feeling', 'vaginal', base)).toBe(true)
  })

  it('heavier bleeding is not answered until the bleeding check sends back a report', () => {
    const d = withAnswer(withAnswer(base, 'feeling', 'good'), 'bleeding', 'heavier')
    expect(isAnswered('bleeding', d)).toBe(false)
    expect(firstOpenQuestion('vaginal', d)).toBe('bleeding')
  })

  it('takes back the report of the check it sent her to, and goes on with the next question', () => {
    const sent = awaitingCheck(withAnswer(withAnswer(base, 'feeling', 'good'), 'bleeding', 'heavier'), 'bleeding', '2026-11-28T21:00:00.000Z')
    const back = takeReport(sent, { id: 'r1', kind: 'bleeding', submittedAt: '2026-11-28T21:02:00.000Z' }, 'c-section')
    expect(back?.next).toBe('pain')
    expect(back?.draft.reports).toEqual({ bleeding: 'r1' })
    expect(back?.draft.awaiting).toBeUndefined()
    expect(reportIdsFrom(back!.draft)).toEqual(['r1'])
  })

  it('ignores a report of another kind, or one saved before she was sent', () => {
    const sent = awaitingCheck(base, 'headache', '2026-11-28T21:00:00.000Z')
    expect(takeReport(sent, { id: 'r1', kind: 'bleeding', submittedAt: '2026-11-28T21:02:00.000Z' }, 'vaginal')).toBeNull()
    expect(takeReport(sent, { id: 'r2', kind: 'headache', submittedAt: '2026-11-28T20:59:00.000Z' }, 'vaginal')).toBeNull()
    expect(takeReport(base, { id: 'r3', kind: 'headache', submittedAt: '2026-11-28T21:02:00.000Z' }, 'vaginal')).toBeNull()
  })

  it('changing an answer drops the single check it had sent her to', () => {
    const linked = { ...withAnswer(base, 'pain', 'headache'), reports: { headache: 'r9' } }
    expect(withAnswer(linked, 'pain', 'none').reports).toEqual({})
    expect(withAnswer(linked, 'pain', 'headache').reports).toEqual({ headache: 'r9' })
  })

  it('builds the answers for the store from the draft, only once the first question is answered', () => {
    expect(answersFrom(base)).toBeNull()
    expect(answersFrom(withAnswer(withAnswer(base, 'feeling', 'low-or-worried'), 'fever', 'not-sure'))).toEqual({
      feeling: 'low-or-worried',
      fever: 'not-sure',
    })
  })

  it('Back goes to the question before; paths sit under /mother/checkin', () => {
    expect(previousQuestion('fever', 'c-section')).toBe('incision')
    expect(previousQuestion('fever', 'vaginal')).toBe('pain')
    expect(previousQuestion('feeling', 'vaginal')).toBeUndefined()
    expect(checkInPath('feeling')).toBe('/mother/checkin')
    expect(checkInPath('rightNow')).toBe('/mother/checkin/now')
  })
})
