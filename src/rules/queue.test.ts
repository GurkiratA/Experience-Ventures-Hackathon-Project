import type { CheckIn, Mother, Report } from '@/domain'
import { evaluateBleeding } from './bleeding'
import { evaluateHeadache } from './headache'
import { evaluateDailyCheckIn } from './dailyCheckIn'
import { buildNurseQueue } from './queue'

const today = '2026-11-28'
const mother = (id: string, name: string): Mother => ({
  id,
  name,
  birthDate: '2026-11-19',
  birthType: 'vaginal',
  dischargeDate: '2026-11-21',
  nurseId: 'n1',
})
const checkIn = (motherId: string, date: string, status: CheckIn['status']): CheckIn => ({
  id: `${motherId}-${date}`,
  motherId,
  date,
  status,
  ...(status === 'missed' ? {} : { answeredAt: `${date}T12:00:00.000Z` }),
})

describe('nurse queue order', () => {
  const mothers = [mother('a', 'Ana'), mother('b', 'Bea'), mother('c', 'Cleo'), mother('d', 'Dee'), mother('e', 'Eve')]
  const bleeding: Report = {
    id: 'r1',
    motherId: 'c',
    kind: 'bleeding',
    submittedAt: `${today}T20:00:00.000Z`,
    answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' },
    result: evaluateBleeding({ clot: 'egg-or-bigger', pad: null, rightNow: 'neither' }),
  }
  const headacheNotSure: Report = {
    id: 'r2',
    motherId: 'd',
    kind: 'headache',
    submittedAt: `${today}T19:00:00.000Z`,
    answers: { worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' },
    result: evaluateHeadache({ worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' }),
  }
  const checkIns = [
    checkIn('a', today, 'fine'),
    checkIn('b', '2026-11-26', 'fine'),
    checkIn('b', '2026-11-27', 'missed'),
    checkIn('b', today, 'missed'),
    checkIn('c', today, 'fine'),
    checkIn('d', today, 'not-sure'),
    checkIn('e', '2026-11-26', 'not-fine'),
    checkIn('e', '2026-11-27', 'not-sure'),
    checkIn('e', today, 'not-fine'),
  ]

  it('puts an open contact-now report first, then a low run, then not-sure report, then quiet, then fine', () => {
    const q = buildNurseQueue({ mothers, checkIns, reports: [bleeding, headacheNotSure], nurseActions: [], today })
    expect(q.map((e) => e.mother.name)).toEqual(['Cleo', 'Eve', 'Dee', 'Bea', 'Ana'])
    expect(q[0]?.tone).toBe('urgent')
    expect(q[1]?.flags).toContain('low-run')
    expect(q[3]?.tone).toBe('missed')
    expect(q[4]?.tone).toBe('okay')
  })

  it('a report the nurse acted on no longer holds the top spot', () => {
    const q = buildNurseQueue({
      mothers,
      checkIns,
      reports: [bleeding],
      nurseActions: [{ id: 'x', motherId: 'c', nurseId: 'n1', kind: 'called', at: `${today}T20:10:00.000Z`, reportId: 'r1' }],
      today,
    })
    expect(q[0]?.mother.name).toBe('Eve')
    expect(q.find((e) => e.mother.id === 'c')?.openReport).toBeUndefined()
  })

  it('a mother with no check-in today shows a hollow missed dot', () => {
    const q = buildNurseQueue({ mothers: [mother('z', 'Zoe')], checkIns: [], reports: [], nurseActions: [], today })
    expect(q[0]?.tone).toBe('missed')
    expect(q[0]?.reasons).toEqual(['noCheckInToday'])
  })
})

describe('nurse list dot', () => {
  it('shows the more severe of her open report and today\'s check-in', () => {
    const notSureReport: Report = {
      id: 'r9',
      motherId: 'a',
      kind: 'headache',
      submittedAt: `${today}T09:00:00.000Z`,
      answers: { worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' },
      result: evaluateHeadache({ worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' }),
    }
    const q = buildNurseQueue({
      mothers: [mother('a', 'Ana')],
      checkIns: [checkIn('a', today, 'not-fine')],
      reports: [notSureReport],
      nurseActions: [],
      today,
    })
    expect(q[0]?.tone).toBe('not-okay')
  })
})

describe('nurse queue: a check-in whose answers met contact-now or 911', () => {
  const mothers = [mother('a', 'Ana'), mother('b', 'Bea')]
  const fever: CheckIn = {
    ...checkIn('b', today, 'not-fine'),
    answers: { feeling: 'good', fever: '38-or-higher' },
    result: evaluateDailyCheckIn({ feeling: 'good', fever: '38-or-higher' }),
  }

  it('ranks like a contact-now report, with the urgent dot', () => {
    const [first] = buildNurseQueue({ mothers, checkIns: [checkIn('a', today, 'not-fine'), fever], reports: [], nurseActions: [], today })
    expect(first?.mother.id).toBe('b')
    expect(first?.reasons[0]).toBe('contactCareTeam')
    expect(first?.tone).toBe('urgent')
  })

  it('drops back once the nurse acts after it', () => {
    const acted = { id: 'x', motherId: 'b', nurseId: 'n1', kind: 'called' as const, at: `${today}T13:00:00.000Z` }
    const entry = buildNurseQueue({ mothers, checkIns: [fever], reports: [], nurseActions: [acted], today }).find((e) => e.mother.id === 'b')
    expect(entry?.reasons).not.toContain('contactCareTeam')
    expect(entry?.reasons[0]).toBe('notFineToday')
  })
})
