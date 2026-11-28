import type { CheckIn, CircleMember, CircleMessage, Mother, NurseAction, Report } from '@/domain'
import { DEMO_IDS, createLocalStore } from '@/data'
import { addDays, toIsoDate } from '@/lib/dates'
import { evaluateBleeding, evaluateHeadache } from '@/rules'
import {
  announcementFor,
  bleedingMarks,
  changedRows,
  circleRows,
  groupActions,
  headacheMarks,
  healthWordsIn,
  helpersOf,
  historyCellLabel,
  historyOf,
  historySinceBirth,
  lastSevenDays,
  longWhen,
  lowRunCheckIns,
  openReportsOf,
  reportsToShow,
  rowSignature,
  rowStates,
  rowSummary,
  shortWhen,
  splitQueue,
  toneWord,
  visitSlots,
} from './nurseView'
import { nurseStrings } from './strings'
import { queueFor } from './useNurseQueue'

const realNow = () => new Date(2026, 10, 28, 20, 0)
const TODAY = '2026-11-28'
const makeStore = () => createLocalStore({ storage: null, channel: null, realNow, newId: (() => { let i = 0; return () => `id-${++i}` })() })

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

describe('nurse list: order and grouping', () => {
  it('lists who needs her in queue order and counts the fine mothers', () => {
    const store = makeStore()
    const queue = queueFor(store.getSnapshot(), TODAY)
    const split = splitQueue(queue)
    const listed = split.groups.flatMap((g) => g.entries.map((e) => e.mother.name))
    expect(listed).toEqual(['Rosa D.', 'Tamar G.', 'Lena M.', 'Aisha K.', 'Maya R.'])
    expect(split.groups.map((g) => g.group)).toEqual(['notFine', 'quiet', 'notSure', 'waiting'])
    expect(split.fine.map((e) => e.mother.name).sort()).toEqual(['Fatima B.', 'Grace O.', 'Jo T.', 'Mei L.', 'Sofia N.'])
    expect(split.listedCount).toBe(5)
  })

  it("puts a report that crossed a published line first, under its own heading", async () => {
    const store = makeStore()
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' } })
    const split = splitQueue(queueFor(store.getSnapshot(), TODAY))
    expect(split.groups[0]?.group).toBe('line')
    expect(split.groups[0]?.entries.map((e) => e.mother.name)).toEqual(['Maya R.'])
  })
})

describe('nurse list: what a row says', () => {
  it('names the report, what she was shown and when', async () => {
    const store = makeStore()
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' } })
    await store.submitHeadacheReport({ motherId: DEMO_IDS.maya, answers: { worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' } })
    const s = store.getSnapshot()
    const entry = queueFor(s, TODAY).find((e) => e.mother.id === DEMO_IDS.maya)!
    const open = openReportsOf(s.reports, s.nurseActions, DEMO_IDS.maya)
    const row = rowSummary(entry, historyOf(s.checkIns, DEMO_IDS.maya), open, TODAY)
    expect(row.word).toBe('Contact now')
    expect(row.what).toBe('Bleeding report, shown "Contact your care team now"')
    expect(row.when).toBe('8 p.m.')
    expect(row.also).toContain('+1 more open report')
  })

  it('says "call 911" in words when that is what she saw', () => {
    const report = bleeding('r', at(TODAY, 21), { clot: 'egg-or-bigger', pad: null, rightNow: 'heart-racing' })
    expect(toneWord({ tone: 'urgent', openReport: report, today: undefined, flags: [] })).toBe('Call 911')
  })

  it('does not call a day "missed" before it is over', () => {
    expect(toneWord({ tone: 'missed', today: undefined, flags: [] })).toBe('Not yet')
    expect(toneWord({ tone: 'missed', today: undefined, flags: ['quiet'] })).toBe('Missed')
    expect(toneWord({ tone: 'missed', today: checkIn(0, 'missed'), flags: ['quiet'] })).toBe('Missed')
  })

  it('a quiet mother says how many days and when she was last heard from', () => {
    const store = makeStore()
    const s = store.getSnapshot()
    const lena = queueFor(s, TODAY).find((e) => e.mother.name === 'Lena M.')!
    const row = rowSummary(lena, historyOf(s.checkIns, lena.mother.id), [], TODAY)
    expect(row.what).toBe('No check-in for 3 days')
    expect(row.when).toBeUndefined()
    expect(row.also[0]).toBe('Last: Fine, 3 days ago')
    expect(row.also).not.toContain('No check-in yet today')
  })

  it('a waiting mother shows her last answer', () => {
    const store = makeStore()
    const s = store.getSnapshot()
    const maya = queueFor(s, TODAY).find((e) => e.mother.id === DEMO_IDS.maya)!
    const row = rowSummary(maya, historyOf(s.checkIns, DEMO_IDS.maya), [], TODAY)
    expect(row.what).toBe('No check-in yet today')
    expect(row.when).toBeUndefined()
    expect(row.also[0]).toMatch(/^Last: Fine, yesterday, /)
  })

  it('formats when, short for the row and long for sentences', () => {
    expect(shortWhen(at(TODAY, 21, 41), TODAY)).toBe('9:41 p.m.')
    expect(shortWhen(at(addDays(TODAY, -1), 9, 5), TODAY)).toBe('Yesterday 9:05 a.m.')
    expect(shortWhen(at(addDays(TODAY, -4), 9), TODAY)).toBe('4 days ago')
    expect(longWhen(at(TODAY, 21, 41), TODAY)).toBe('today, 9:41 p.m.')
    expect(longWhen(at(addDays(TODAY, -1), 21, 40), TODAY)).toBe('yesterday, 9:40 p.m.')
  })

  it('the 7-day strip leaves hospital days and today-not-yet blank', () => {
    const history = [checkIn(6, 'fine'), checkIn(5, 'missed'), checkIn(4, 'not-sure'), checkIn(3, 'not-fine'), checkIn(1, 'fine')]
    const days = lastSevenDays(mother, history, TODAY)
    expect(days.map((d) => d.tone)).toEqual(['okay', 'missed', 'not-sure', 'not-okay', 'missed', 'okay', null])
    const early = lastSevenDays({ ...mother, dischargeDate: addDays(TODAY, -2) }, history, TODAY)
    expect(early.slice(0, 4).map((d) => d.tone)).toEqual([null, null, null, null])
  })
})

describe('nurse list: live changes', () => {
  it('reports only rows whose reasons, reports or answer changed, with their new place', async () => {
    const store = makeStore()
    const rows = (day: string) => {
      const s = store.getSnapshot()
      return queueFor(s, day).map((entry) => {
        const open = openReportsOf(s.reports, s.nurseActions, entry.mother.id)
        return { entry, signature: rowSignature(entry, open), what: rowSummary(entry, historyOf(s.checkIns, entry.mother.id), open, day).what }
      })
    }
    const before = rowStates(rows(TODAY))
    expect(changedRows(before, rows(TODAY))).toEqual([])

    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' } })
    const changes = changedRows(before, rows(TODAY))
    expect(changes).toEqual([{ motherId: DEMO_IDS.maya, name: 'Maya R.', position: 1, what: 'Bleeding report, shown "Contact your care team now"' }])
    expect(announcementFor(changes)).toBe('Maya R.: Bleeding report, shown "Contact your care team now". Now number 1 in the list.')
  })

  it('a new day does not announce mothers who were fine and stay fine', async () => {
    const store = makeStore()
    const rows = () => {
      const s = store.getSnapshot()
      const day = toIsoDate(store.now())
      return queueFor(s, day).map((entry) => {
        const open = openReportsOf(s.reports, s.nurseActions, entry.mother.id)
        return { entry, signature: rowSignature(entry, open), what: rowSummary(entry, historyOf(s.checkIns, entry.mother.id), open, day).what }
      })
    }
    const before = rowStates(rows())
    await store.advanceDay()
    const names = changedRows(before, rows()).map((c) => c.name)
    expect(names).not.toContain('Jo T.')
    expect(names).not.toContain('Grace O.')
    expect(names).toEqual(expect.arrayContaining(['Lena M.', 'Aisha K.', 'Tamar G.']))
  })

  it('announces a mother who moved to the fine count', () => {
    expect(announcementFor([{ motherId: 'x', name: 'Aisha K.', position: null, what: 'Fine today' }])).toBe('Aisha K.: fine today, moved off the list.')
  })
})

describe('her panel: flags, reports and history', () => {
  it('the low run lists exactly what she answered, skipping missed days', () => {
    const history = [checkIn(5, 'fine'), checkIn(4, 'not-sure'), checkIn(3, 'missed'), checkIn(2, 'not-fine'), checkIn(1, 'not-sure')]
    expect(lowRunCheckIns(history).map((c) => c.status)).toEqual(['not-sure', 'not-fine', 'not-sure'])
    expect(lowRunCheckIns([checkIn(1, 'fine')])).toEqual([])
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
    expect(bleedingMarks({ clot: 'grape', pad: null, rightNow: 'neither' })).toEqual({ clot: null, pad: null, rightNow: null })
    expect(headacheMarks({ worseThanUsual: 'yes', visionChanged: 'not-sure', painRelief: 'did-not-help' })).toEqual({
      worseThanUsual: 'line',
      visionChanged: 'look',
      painRelief: 'line',
    })
  })

  it('keeps reports answered since yesterday in view, open ones first', () => {
    const old = bleeding('old', at(addDays(TODAY, -5), 20), { clot: 'grape', pad: null, rightNow: 'neither' })
    const answered = bleeding('answered', at(TODAY, 19), { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' })
    const open = bleeding('open', at(TODAY, 20), { clot: 'loonie', pad: null, rightNow: 'neither' })
    expect(reportsToShow([old, answered, open], [open], mother.id, TODAY).map((r) => r.id)).toEqual(['open', 'answered'])
    expect(reportsToShow([old], [], mother.id, TODAY).map((r) => r.id)).toEqual(['old'])
    expect(reportsToShow([], [], mother.id, TODAY)).toEqual([])
  })

  it('history runs from day 1 to today in weeks, with hospital days, today open and report markers', () => {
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
    const weeks = historySinceBirth(mother, TODAY, history, [report, headache])
    expect(weeks.map((w) => w.length)).toEqual([7, 2])
    const cells = weeks.flat()
    expect(cells.map((c) => c.day)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(cells.slice(0, 2).map((c) => c.state)).toEqual(['hospital', 'hospital'])
    expect(cells[8]).toMatchObject({ day: 9, state: 'open-today', isToday: true })
    expect(cells[8]?.reports.map((r) => r.id)).toEqual(['r'])
    expect(historyCellLabel(cells[4]!)).toBe('Day 5: Not sure. Headache report: Not sure')
    expect(historyCellLabel(cells[0]!)).toBe('Day 1: In hospital')
    expect(historyCellLabel(cells[8]!)).toBe('Day 9: Today, not answered yet. Bleeding report: Contact your care team now')
  })
})

describe('her circle', () => {
  const consent = { nudgeIfQuiet: false, seesCheckInStatus: false, shareMood: false, canBeAskedToHelp: false }
  const sam: CircleMember = { id: 'sam', motherId: mother.id, name: 'Sam', relationship: 'partner', phone: '555', consent: { ...consent, nudgeIfQuiet: true, canBeAskedToHelp: true } }
  const nadia: CircleMember = { id: 'nadia', motherId: mother.id, name: 'Nadia', relationship: 'parent', phone: '555', consent }
  const other: CircleMember = { ...sam, id: 'other', motherId: 'someone-else' }
  const msg = (id: string, memberId: string, reason: CircleMessage['reason'], when: string): CircleMessage => ({ id, motherId: mother.id, memberId, at: when, reason, text: 'x' })

  it('shows who is in it, what she allows each person and who was nudged', () => {
    const rows = circleRows(
      [sam, nadia, other],
      [msg('w', 'sam', 'welcome', at(TODAY, 8)), msg('q', 'sam', 'missed-check-ins', at(TODAY, 9)), msg('t', 'sam', 'task', at(TODAY, 10))],
      [],
      mother.id,
    )
    expect(rows.map((r) => r.member.name)).toEqual(['Sam', 'Nadia'])
    expect(rows[0]?.allows).toEqual(['nudgeIfQuiet', 'canBeAskedToHelp'])
    expect(rows[0]?.nudges.map((n) => n.id)).toEqual(['q'])
    expect(rows[1]?.allows).toEqual([])
    expect(rows[1]?.nudges).toEqual([])
  })

  it('only people she allowed can be handed a task', () => {
    expect(helpersOf([sam, nadia, other], mother.id).map((m) => m.name)).toEqual(['Sam'])
  })

  it('catches health words before a task reaches a helper', () => {
    expect(healthWordsIn('Drop off a meal today.')).toEqual([])
    expect(healthWordsIn('Take the baby for an hour so she can sleep.')).toEqual([])
    expect(healthWordsIn('Drive her to the hospital, her bleeding is heavy')).toEqual(['hospital', 'bleeding'])
    expect(healthWordsIn('Check her MOOD and pads')).toEqual(['mood', 'pads'])
    expect(healthWordsIn('Grab an iPad charger')).toEqual([])
  })
})

describe('actions', () => {
  it('offers stand-in visit times from the demo clock, never in the past', () => {
    const now = new Date(2026, 10, 28, 20, 0)
    const slots = visitSlots(now)
    expect(slots.map((s) => s.label)).toEqual(['Tomorrow, 10 a.m.', 'Tomorrow, 2:30 p.m.', 'Monday, 9:30 a.m.'])
    for (const s of slots) expect(s.at.getTime()).toBeGreaterThan(now.getTime())
    expect(toIsoDate(slots[0]!.at)).toBe('2026-11-29')
  })

  it('groups one decision saved against several reports back into one log line, newest first', () => {
    const base = { motherId: mother.id, nurseId: 'n', kind: 'called' as const, note: 'Spoke with her' }
    const actions: NurseAction[] = [
      { ...base, id: 'a1', at: '2026-11-28T20:00:00.000Z', reportId: 'r1', noteToMother: 'Nurse Priya spoke with you.' },
      { ...base, id: 'a2', at: '2026-11-28T20:00:00.010Z', reportId: 'r2' },
      { ...base, id: 'a3', at: '2026-11-28T21:00:00.000Z', kind: 'reviewed', note: undefined },
      { ...base, id: 'x', motherId: 'other', at: '2026-11-28T20:00:00.000Z' },
    ]
    const groups = groupActions(actions, mother.id)
    expect(groups.map((g) => g.action.id)).toEqual(['a3', 'a1'])
    expect(groups[1]?.reportIds).toEqual(['r1', 'r2'])
  })
})

describe('nurse words', () => {
  it('never say "detect", never name a diagnosis', () => {
    const call = (fn: (...args: unknown[]) => unknown) => {
      try {
        return fn('X', 'Y', 'Z')
      } catch {
        return fn({ name: 'X', day: 'Y', word: 'Z', what: 'W', also: ['A'], isNew: true })
      }
    }
    const words = JSON.stringify(nurseStrings, (_k, v: unknown) => (typeof v === 'function' ? call(v as (...args: unknown[]) => unknown) : v))
    expect(words).not.toMatch(/detect|hemorrhag|haemorrhag|depress|postpartum depression|\bPPD\b|disorder|you have/i)
  })
})
