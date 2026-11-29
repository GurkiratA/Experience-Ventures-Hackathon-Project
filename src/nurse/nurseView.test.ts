import type { CheckIn, CircleMember, CircleMessage, Mother, Report } from '@/domain'
import { DEMO_IDS, createLocalStore, type DemoStore } from '@/data'
import { addDays, toIsoDate } from '@/lib/dates'
import { BLEEDING_RULES, CHECK_IN_RULES, HEADACHE_RULES, evaluateBleeding, evaluateHeadache } from '@/rules'
import {
  actionWords,
  announcementFor,
  areasFor,
  bleedingMarks,
  bleedingRows,
  checkInReason,
  changedRows,
  daysStrip,
  headacheMarks,
  historyCellLabel,
  lastPage,
  longWhen,
  lowRunCheckIns,
  nextStepFor,
  nudgeStatus,
  pageOf,
  quietRunNudges,
  recentReportsOf,
  reportKindLabel,
  reportReason,
  rowStates,
  shortWhen,
  visitSlots,
  whatHappened,
  type NurseRow,
} from './nurseView'
import { nurseStrings } from './strings'
import { allRows, listsFor } from './useNurseQueue'

const realNow = () => new Date(2026, 10, 28, 20, 0)
const TODAY = '2026-11-28'
const makeStore = () =>
  createLocalStore({
    storage: null,
    channel: null,
    realNow,
    newId: (() => {
      let i = 0
      return () => `id-${++i}`
    })(),
  })
const lists = (store: DemoStore) => listsFor(store.getSnapshot(), toIsoDate(store.now()))
const names = (rows: readonly NurseRow[]) => rows.map((r) => r.entry.mother.name)
const rowOf = (store: DemoStore, id: string) => allRows(lists(store)).find((r) => r.entry.mother.id === id)!

const mother: Mother = {
  id: 'm1',
  name: 'Test M.',
  birthDate: addDays(TODAY, -9),
  birthType: 'c-section',
  dischargeDate: addDays(TODAY, -6),
  nurseId: DEMO_IDS.priya,
}
const at = (day: string, h: number, m = 0) => new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).toISOString()
const checkIn = (daysAgo: number, status: CheckIn['status']): CheckIn => {
  const date = addDays(TODAY, -daysAgo)
  return { id: `c-${date}`, motherId: mother.id, date, status, ...(status === 'missed' ? {} : { answeredAt: at(date, 8, 30) }) }
}
const bleeding = (id: string, when: string, answers: Extract<Report, { kind: 'bleeding' }>['answers']): Report => ({
  id,
  motherId: mother.id,
  kind: 'bleeding',
  submittedAt: when,
  answers,
  result: evaluateBleeding(answers),
})
const SOAKED = { clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' } as const

describe('nurse list: three groups', () => {
  it('nobody needs her now at the start; who to look at today is in queue order; fine mothers are counted', () => {
    const l = lists(makeStore())
    expect(l.now).toEqual([])
    expect(names(l.today)).toEqual(['Rosa D.', 'Tamar G.', 'Lena M.', 'Aisha K.', 'Jo T.'])
    expect(l.today.map((r) => `${r.word} · ${r.reason}`)).toEqual([
      'Not fine · Low mood 3 days',
      "Not fine · Today's check-in",
      'Missed · No check-in for 3 days',
      "Not sure · Today's check-in",
      'Fine · Asked you a question',
    ])
    expect(l.fine).toHaveLength(5)
    expect(l.fine.find((r) => r.entry.mother.id === DEMO_IDS.maya)).toMatchObject({ word: 'Not yet', reason: 'Last: Fine' })
  })

  it('a report that met a "contact now" line goes to "Needs you now", with the line in six words or fewer', async () => {
    const store = makeStore()
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: SOAKED })
    const [maya] = lists(store).now
    expect(maya).toMatchObject({ word: 'Contact now', reason: 'Pad soaked within an hour', when: '8 p.m.' })
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { ...SOAKED, rightNow: 'fainted-or-nearly' } })
    expect(lists(store).now[0]).toMatchObject({ word: 'Call 911', reason: 'Heavy bleeding, feeling faint' })
  })

  it('after the nurse acts, she moves to the end of "Look today" until she sends something new', async () => {
    const store = makeStore()
    const report = await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: SOAKED })
    await store.addNurseAction({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, kind: 'called', reportId: report.id })
    let l = lists(store)
    expect(l.now).toEqual([])
    expect(l.today.at(-1)).toMatchObject({ entry: { mother: { id: DEMO_IDS.maya } }, reason: 'Called her' })
    expect(l.today.at(-1)?.done?.kind).toBe('called')
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'mother', text: 'Still bleeding a lot.' })
    l = lists(store)
    const maya = l.today.find((r) => r.entry.mother.id === DEMO_IDS.maya)
    expect(maya?.reason).toBe('Asked you a question')
    expect(maya?.done).toBeUndefined()
  })

  it('a message from her puts a fine mother in "Look today"; her nurse replying moves her back', async () => {
    const store = makeStore()
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'fine' })
    expect(rowOf(store, DEMO_IDS.maya).group).toBe('fine')
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'mother', text: 'Is this normal?' })
    expect(rowOf(store, DEMO_IDS.maya)).toMatchObject({ group: 'today', reason: 'Asked you a question' })
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'nurse', nurseId: DEMO_IDS.priya, text: 'Yes.' })
    expect(rowOf(store, DEMO_IDS.maya).group).toBe('fine')
  })

  it('a mother set up today is on the list at once, as new', async () => {
    const store = makeStore()
    const ana = await store.addMother({ name: 'Ana P.', birthDate: addDays(TODAY, -2), birthType: 'vaginal', nurseId: DEMO_IDS.priya })
    expect(rowOf(store, ana.id)).toMatchObject({ group: 'fine', word: 'Not yet', reason: 'Set up today' })
  })

  it('every rule reason is six words or fewer; a report kind added later still reads plainly', () => {
    for (const rule of [...Object.values(BLEEDING_RULES), ...Object.values(HEADACHE_RULES)]) {
      const report = { ...bleeding('r', at(TODAY, 9), SOAKED), result: { outcome: rule.outcome, reasons: [rule] } } as Report
      expect(reportReason(report).split(/\s+/).length).toBeLessThanOrEqual(6)
    }
    const incision = { id: 'i', motherId: 'm', kind: 'incision', submittedAt: at(TODAY, 9), result: { outcome: 'contact-care-team', reasons: [{ ruleId: 'incision.x', text: 'Red and hot.', sourceId: 's' }] } }
    expect(reportReason(incision as unknown as Report)).toBe('Incision check: contact now')
    expect(reportKindLabel('wound-care')).toBe('Wound care check')
    expect(reportKindLabel('headache')).toBe('Headache check')
  })
})

const GOOD_DAY = { feeling: 'good', bleeding: 'lighter', pain: 'none', fever: 'no', rightNow: 'none' } as const

describe('nurse list: an urgent check-in without a single check', () => {
  it('a fever, chest pain or very sad check-in ranks under "Needs you now" with a short reason, 911 first', async () => {
    const store = makeStore()
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { ...GOOD_DAY, fever: '38-or-higher' } })
    expect(lists(store).now.map((r) => [r.entry.mother.id, r.word, r.reason, r.when])).toEqual([[DEMO_IDS.maya, 'Contact now', 'Fever 38°C or higher', '8 p.m.']])
    const maya = rowOf(store, DEMO_IDS.maya)
    expect(maya.openReports).toEqual([])
    expect(maya.entry.tone).toBe('urgent')
    expect(nextStepFor(maya).primary).toBe('call')

    await store.submitCheckIn({ motherId: 'mother-grace', answers: { ...GOOD_DAY, rightNow: 'chest-pain' } })
    expect(lists(store).now.map((r) => `${r.entry.mother.name} · ${r.word} · ${r.reason}`)).toEqual([
      'Grace O. · Call 911 · Chest pain or pressure',
      'Maya R. · Contact now · Fever 38°C or higher',
    ])
  })

  it('her nurse acting after she answered moves her off "Needs you now"', async () => {
    const store = makeStore()
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { ...GOOD_DAY, feeling: 'very-sad-or-anxious' } })
    expect(rowOf(store, DEMO_IDS.maya)).toMatchObject({ group: 'now', reason: 'Very sad or anxious' })
    await store.addNurseAction({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, kind: 'called' })
    expect(rowOf(store, DEMO_IDS.maya).group).toBe('today')
  })

  it('a check-in whose urgency came from a single check ranks through that report, not twice', async () => {
    const store = makeStore()
    const report = await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: SOAKED })
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { ...GOOD_DAY, bleeding: 'heavier' }, reportIds: [report.id] })
    expect(lists(store).now.map((r) => r.reason)).toEqual(['Pad soaked within an hour'])
    await store.submitCheckIn({ motherId: 'mother-grace', answers: { ...GOOD_DAY, feeling: 'low-or-worried' } })
    expect(rowOf(store, 'mother-grace').group).not.toBe('now')
  })

  it('every check-in rule reason is six words or fewer', () => {
    for (const rule of Object.values(CHECK_IN_RULES)) {
      const c: CheckIn = { ...checkIn(0, 'not-fine'), result: { outcome: rule.outcome, reasons: [rule] } }
      expect(checkInReason(c).split(/\s+/).length).toBeLessThanOrEqual(6)
    }
  })

  it("what happened shows today's check-in first when its own answers met an urgent line", async () => {
    const store = makeStore()
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { ...GOOD_DAY, fever: 'chills-or-unwell' } })
    const s = store.getSnapshot()
    const items = whatHappened({ row: rowOf(store, DEMO_IDS.maya), checkIns: s.checkIns, messages: s.messages, circle: s.circle, today: TODAY })
    expect(items[0]).toMatchObject({ kind: 'check-in', checkIn: { answers: { fever: 'chills-or-unwell' } } })
  })
})

describe('bleeding rows: only what she measured', () => {
  const report = (answers: Parameters<typeof bleedingRows>[0]['answers'], checked?: 'clot' | 'pad') => ({
    answers,
    ...(checked ? { measurement: { checked, origin: { rightNow: 'hand' as const } } } : {}),
  })
  it('a pad check shows no clot row; a clot check shows no pad row', () => {
    expect(bleedingRows(report(SOAKED, 'pad'))).toEqual({ showPad: true, showClot: false })
    expect(bleedingRows(report({ clot: 'loonie', pad: null, rightNow: 'neither' }, 'clot'))).toEqual({ showPad: false, showClot: true })
    expect(bleedingRows(report({ clot: 'none', pad: null, rightNow: 'neither' }, 'clot'))).toEqual({ showPad: false, showClot: true })
  })
  it('an older report without a measurement shows only rows with a real answer', () => {
    expect(bleedingRows(report(SOAKED))).toEqual({ showPad: true, showClot: false })
    expect(bleedingRows(report({ clot: 'grape', pad: null, rightNow: 'neither' }))).toEqual({ showPad: false, showClot: true })
    expect(bleedingRows(report({ clot: 'grape', pad: { fill: 'medium', timeOnPad: 'longer' }, rightNow: 'neither' }))).toEqual({ showPad: true, showClot: true })
    expect(bleedingRows(report({ clot: 'none', pad: null, rightNow: 'heart-racing' }))).toEqual({ showPad: false, showClot: false })
  })
})

describe('next step: a fixed mapping from what happened', () => {
  it('a low run (demo beat 4): Maya listed as "Low mood 4 days"; asking Sam is the step when she allows it', async () => {
    const store = makeStore()
    await store.loadScene('low-mood')
    const maya = rowOf(store, DEMO_IDS.maya)
    expect(maya.reason).toBe('Low mood 4 days')
    expect(nextStepFor(maya, false, true)).toEqual({ primary: 'nudge', secondary: ['message', 'call'] })
    expect(nextStepFor(maya, false, false)).toEqual({ primary: 'message', secondary: ['call', 'visit'] })
  })

  it('contact now → call her; gone quiet → ask her circle; anything else → message her; nothing open → none', async () => {
    const store = makeStore()
    expect(nextStepFor(rowOf(store, 'mother-lena'))).toEqual({ primary: 'nudge', secondary: ['call', 'message'] })
    expect(nextStepFor(rowOf(store, 'mother-lena'), true)).toEqual({ primary: 'call', secondary: ['nudge', 'message'] })
    expect(nextStepFor(rowOf(store, 'mother-rosa'))).toEqual({ primary: 'message', secondary: ['call', 'visit'] })
    expect(nextStepFor(rowOf(store, 'mother-rosa'), false, true)).toEqual({ primary: 'message', secondary: ['call', 'nudge'] })
    expect(nextStepFor(rowOf(store, 'mother-grace'))).toEqual({ primary: null, secondary: ['message', 'call'] })
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: SOAKED })
    expect(nextStepFor(rowOf(store, DEMO_IDS.maya))).toEqual({ primary: 'call', secondary: ['send-in', 'visit'] })
    for (const row of allRows(lists(store))) expect(nextStepFor(row).secondary.length).toBeLessThanOrEqual(2)
  })
})

describe('what happened', () => {
  const input = (store: DemoStore, id: string) => {
    const s = store.getSnapshot()
    return { row: rowOf(store, id), checkIns: s.checkIns, messages: s.messages, circle: s.circle, today: TODAY }
  }

  it('open reports first, then her question, then the low run; nothing is cut on a busy day', async () => {
    const store = makeStore()
    await store.submitHeadacheReport({ motherId: 'mother-rosa', answers: { worseThanUsual: 'yes', visionChanged: 'no', painRelief: 'helped' } })
    await store.sendNurseMessage({ motherId: 'mother-rosa', from: 'mother', text: 'Headache again.' })
    const items = whatHappened(input(store, 'mother-rosa'))
    expect(items.map((i) => i.kind)).toEqual(['report', 'report', 'message', 'low-run'])
    expect(items[0]).toMatchObject({ kind: 'report', report: { kind: 'headache', result: { outcome: 'contact-care-team' } } })
  })

  it('gone quiet says how many days and who was texted', () => {
    const items = whatHappened(input(makeStore(), 'mother-lena'))
    expect(items).toEqual([expect.objectContaining({ kind: 'quiet', days: 3, texted: ['Omar'], checked: [] })])
  })

  it('gone quiet: once her circle is texted this run, call her; a tap on "I\'ve checked on her" shows by name', async () => {
    const store = makeStore()
    const s = store.getSnapshot()
    const lena = rowOf(store, 'mother-lena')
    const nudges = quietRunNudges(lena.entry, s.checkIns, s.messages, TODAY)
    expect(nudges.map((m) => m.id)).toEqual(['message-omar-quiet'])
    expect(nextStepFor(lena, nudges.length > 0).primary).toBe('call')
    expect(quietRunNudges(rowOf(store, 'mother-rosa').entry, s.checkIns, s.messages, TODAY)).toEqual([])
    // A text from before this quiet run does not count.
    const old = { ...nudges[0]!, id: 'old', at: at(addDays(TODAY, -5), 9) }
    expect(quietRunNudges(lena.entry, s.checkIns, [old], TODAY)).toEqual([])

    await store.acknowledgeCircleMessage({ messageId: 'message-omar-quiet' })
    expect(whatHappened(input(store, 'mother-lena'))).toEqual([expect.objectContaining({ kind: 'quiet', texted: ['Omar'], checked: ['Omar'] })])
  })

  it('a low run is one line; a fine mother has nothing going on', () => {
    const store = makeStore()
    expect(whatHappened(input(store, 'mother-rosa')).map((i) => i.kind)).toEqual(['report', 'low-run'])
    expect(whatHappened(input(store, 'mother-grace'))).toEqual([])
  })

  it('the low run lists exactly what she answered, skipping missed days', () => {
    const history = [checkIn(5, 'fine'), checkIn(4, 'not-sure'), checkIn(3, 'missed'), checkIn(2, 'not-fine'), checkIn(1, 'not-sure')]
    expect(lowRunCheckIns(history).map((c) => c.status)).toEqual(['not-sure', 'not-fine', 'not-sure'])
    expect(lowRunCheckIns([checkIn(1, 'fine')])).toEqual([])
  })

  it('lists all her reports newest first, for her days', () => {
    const old = bleeding('old', at(addDays(TODAY, -5), 20), { clot: 'grape', pad: null, rightNow: 'neither' })
    const answered = bleeding('answered', at(TODAY, 19), { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' })
    const open = bleeding('open', at(TODAY, 20), { clot: 'loonie', pad: null, rightNow: 'neither' })
    expect(recentReportsOf([old, answered, open], mother.id).map((r) => r.id)).toEqual(['open', 'answered', 'old'])
  })

  it('marks each answer against the published line or the team line', () => {
    expect(bleedingMarks({ clot: 'egg-or-bigger', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'fainted-or-nearly' })).toEqual({
      clot: 'line',
      pad: 'line',
      rightNow: 'line',
    })
    expect(bleedingMarks({ clot: 'loonie', pad: { fill: 'medium', timeOnPad: 'under-1-hour' }, rightNow: 'neither' })).toEqual({
      clot: 'look',
      pad: 'look',
      rightNow: null,
    })
    expect(headacheMarks({ worseThanUsual: 'yes', visionChanged: 'not-sure', painRelief: 'did-not-help' })).toEqual({
      worseThanUsual: 'line',
      visionChanged: 'look',
      painRelief: 'line',
    })
  })
})

describe('right now: her areas', () => {
  const report = (outcome: 'okay' | 'contact') =>
    bleeding('b', at(TODAY, 9), outcome === 'okay' ? { clot: 'none', pad: { fill: 'light', timeOnPad: 'longer' }, rightNow: 'neither' } : { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' })
  const answered = (answers: CheckIn['answers']): CheckIn => ({ ...checkIn(0, 'not-sure'), answers })
  const GOOD = { feeling: 'good', bleeding: 'lighter', pain: 'none', incision: 'fine', fever: 'no', rightNow: 'none' } as const

  it('a low mood is "watch" and the rest "okay"; a bleeding report that met the line is "needs you" (beats 4 and 5)', () => {
    const low = answered({ ...GOOD, feeling: 'low-or-worried' })
    expect(areasFor({ checkIn: low, reports: [], lowRun: true })).toEqual([
      { area: 'mood', level: 'watch' },
      { area: 'bleeding', level: 'okay' },
      { area: 'pain', level: 'okay' },
      { area: 'incision', level: 'okay' },
      { area: 'fever', level: 'okay' },
    ])
    expect(areasFor({ checkIn: low, reports: [report('contact')], lowRun: false }).find((a) => a.area === 'bleeding')).toEqual({ area: 'bleeding', level: 'needs-you' })
  })

  it('a single check decides its area over her answer; urgent answers are "needs you"; red only for contact now and 911', () => {
    const heavier = answered({ ...GOOD, bleeding: 'heavier' })
    expect(areasFor({ checkIn: heavier, reports: [], lowRun: false }).find((a) => a.area === 'bleeding')?.level).toBe('watch')
    expect(areasFor({ checkIn: heavier, reports: [report('okay')], lowRun: false }).find((a) => a.area === 'bleeding')?.level).toBe('okay')
    const store = makeStore()
    return store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { ...GOOD, fever: '38-or-higher', rightNow: 'none' } }).then((c) => {
      expect(areasFor({ checkIn: c, reports: [], lowRun: false }).find((a) => a.area === 'fever')?.level).toBe('needs-you')
    })
  })

  it('a one-tap check-in has no areas, and no check-in none', () => {
    expect(areasFor({ checkIn: checkIn(0, 'not-fine'), reports: [], lowRun: false })).toEqual([])
    expect(areasFor({ reports: [], lowRun: false })).toEqual([])
  })
})

describe('her days', () => {
  it('a week of days to today; days before she was home are "in hospital", today open until she answers', () => {
    const report = bleeding('r', at(TODAY, 20), { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' })
    const headache: Report = {
      id: 'h',
      motherId: mother.id,
      kind: 'headache',
      submittedAt: at(addDays(TODAY, -4), 21),
      answers: { worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' },
      result: evaluateHeadache({ worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' }),
    }
    const history = [checkIn(6, 'fine'), checkIn(5, 'fine'), checkIn(4, 'not-sure'), checkIn(3, 'missed'), checkIn(2, 'fine'), checkIn(1, 'fine')]
    const week = daysStrip(mother, TODAY, history, [report, headache])
    expect(week.map((c) => c.day)).toEqual([3, 4, 5, 6, 7, 8, 9])
    expect(historyCellLabel(week[0]!)).toBe('Day 3: Fine')
    expect(historyCellLabel(week[2]!)).toBe('Day 5: Not sure. Headache check: not sure')
    expect(historyCellLabel(week[6]!)).toBe('Day 9: Today, not answered yet. Bleeding check: contact now')
  })

  it('older days are one "Earlier" away; her first week starts at day 1', () => {
    expect(lastPage(mother, TODAY)).toBe(1)
    const first = daysStrip(mother, TODAY, [], [], 1)
    expect(first.map((c) => c.day)).toEqual([1, 2])
    expect(historyCellLabel(first[0]!)).toBe('Day 1: In hospital')
    expect(pageOf(addDays(TODAY, -8), TODAY)).toBe(1)
    expect(pageOf(TODAY, TODAY)).toBe(0)
  })

  it('formats when, short for rows and long for sentences', () => {
    expect(shortWhen(at(TODAY, 21, 41), TODAY)).toBe('9:41 p.m.')
    expect(shortWhen(at(addDays(TODAY, -1), 21, 40), TODAY)).toBe('Yesterday 9:40 p.m.')
    expect(longWhen(at(addDays(TODAY, -3), 9), TODAY)).toBe('3 days ago')
  })

  it('offers stand-in visit times from the demo clock, never in the past', () => {
    const now = new Date(2026, 10, 28, 20, 0)
    const slots = visitSlots(now)
    expect(slots.map((s) => s.label)).toEqual(['Tomorrow, 10 a.m.', 'Tomorrow, 2:30 p.m.', 'Monday, 9:30 a.m.'])
    for (const s of slots) expect(s.at.getTime()).toBeGreaterThan(now.getTime())
  })
})

describe('asking her circle', () => {
  const sam: CircleMember = {
    id: 'sam',
    motherId: mother.id,
    name: 'Sam',
    relationship: 'partner',
    phone: '',
    consent: { nudgeIfQuiet: true, seesCheckInStatus: false, shareMood: false, canBeAskedToHelp: true },
  }
  const text = (id: string, reason: CircleMessage['reason'], when: string, acknowledgedAt?: string): CircleMessage => ({
    id,
    motherId: mother.id,
    memberId: 'sam',
    at: when,
    reason,
    text: 'x',
    ...(acknowledgedAt ? { acknowledgedAt } : {}),
  })
  const asked = { kind: 'nudged-circle' as const, motherId: mother.id, at: at(TODAY, 9, 39), note: 'Sam' }

  it('"Texted Sam", then "Sam checked on her" once he taps it; older or automatic texts do not count', () => {
    expect(nudgeStatus(asked, [text('n', 'nurse-nudge', at(TODAY, 9, 39))], [sam])).toEqual({ texted: 'Sam', checked: [] })
    expect(
      nudgeStatus(asked, [text('auto', 'missed-check-ins', at(TODAY, 9, 40), at(TODAY, 9, 41)), text('n', 'nurse-nudge', at(TODAY, 9, 39), at(TODAY, 9, 45))], [sam]),
    ).toEqual({ texted: 'Sam', checked: [{ name: 'Sam', at: at(TODAY, 9, 45) }] })
    expect(nudgeStatus({ ...asked, kind: 'called', note: undefined }, [], [sam])).toBeUndefined()
    expect(actionWords(asked)).toBe('Texted Sam')
    expect(actionWords({ kind: 'called', note: 'No answer' })).toBe('Called her: No answer')
  })
})

describe('live changes', () => {
  it('announces a new report with her new place, and a new mother as added; fine mothers who stay fine are quiet', async () => {
    const store = makeStore()
    const before = rowStates(allRows(lists(store)))
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: SOAKED })
    await store.addMother({ name: 'Ana P.', birthDate: addDays(TODAY, -2), birthType: 'vaginal', nurseId: DEMO_IDS.priya })
    await store.advanceDay()
    const changes = changedRows(before, allRows(listsFor(store.getSnapshot(), toIsoDate(store.now()))))
    const maya = changes.find((c) => c.motherId === DEMO_IDS.maya)
    expect(maya).toMatchObject({ position: 1, added: false, what: 'Pad soaked within an hour' })
    expect(changes.find((c) => c.name === 'Ana P.')).toMatchObject({ added: true })
    expect(changes.some((c) => c.name === 'Grace O.')).toBe(false)
    expect(announcementFor(changes)).toContain('Maya R.: Pad soaked within an hour. Now number 1 in the list.')
    expect(announcementFor(changes)).toContain('Ana P. added to your list.')
  })
})

describe('nurse words', () => {
  it('never say "detect", never name a diagnosis', () => {
    const call = (fn: (...args: unknown[]) => unknown) => fn('X', 'Y', 'Z')
    const words = JSON.stringify(nurseStrings, (_k, v: unknown) => (typeof v === 'function' ? call(v as (...args: unknown[]) => unknown) : v))
    expect(words).not.toMatch(/detect|hemorrhag|haemorrhag|depress|\bPPD\b|disorder|you have/i)
  })
})
