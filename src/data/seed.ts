import type {
  CheckIn,
  CheckInAnswer,
  CheckInStatus,
  CircleMember,
  CircleMessage,
  Mother,
  Nurse,
  NurseAction,
  NurseMessage,
  Report,
  WatchItem,
} from '@/domain'
import { addDays, toIsoDate } from '@/lib/dates'
import { evaluateBleeding, evaluateHeadache } from '@/rules'
import { CIRCLE_MESSAGE_TEMPLATES } from './messageTemplates'
import type { StoreSnapshot } from './store'

/**
 * Fictional demo data. Every person here is made up.
 * Dates are relative to the moment of reset so Maya is always on day 9.
 */
export const STORE_VERSION = 3

export const DEMO_IDS = {
  maya: 'mother-maya',
  sam: 'circle-sam',
  nadia: 'circle-nadia',
  omar: 'circle-omar',
  priya: 'nurse-priya',
} as const

/** The mother the demo story follows. Other mothers are background for the nurse list. */
export const DEMO_LEAD_MOTHER_ID = DEMO_IDS.maya

interface SeedMother {
  id: string
  name: string
  day: number
  birthType: Mother['birthType']
  dischargeDay: number
  /** Check-ins from discharge to today, oldest first. Omit today to leave it open. */
  history: CheckInStatus[]
  /** Background mothers give this answer each day the presenter moves the clock, so the nurse list stays steady. */
  steady?: CheckInAnswer
  /** What her nurse ticked to watch at set-up. */
  watch?: WatchItem[]
  note?: string
}

const SEED_MOTHERS: SeedMother[] = [
  // Day 9 after a C-section, checked in from discharge (day 3) to yesterday; today is open for the demo.
  { id: DEMO_IDS.maya, name: 'Maya R.', day: 9, birthType: 'c-section', dischargeDay: 3, history: ['fine', 'fine', 'not-sure', 'fine', 'fine', 'fine'], watch: ['blood-pressure'], note: 'First baby' },
  { id: 'mother-rosa', name: 'Rosa D.', day: 6, birthType: 'vaginal', dischargeDay: 2, history: ['fine', 'fine', 'not-sure', 'not-fine', 'not-fine'], steady: 'not-fine', watch: ['mood'] },
  { id: 'mother-lena', name: 'Lena M.', day: 16, birthType: 'c-section', dischargeDay: 4, history: ['fine', 'fine', 'fine', 'fine', 'fine', 'not-sure', 'fine', 'fine', 'fine', 'fine', 'missed', 'missed', 'missed'], steady: 'fine', watch: ['wound'] },
  { id: 'mother-aisha', name: 'Aisha K.', day: 4, birthType: 'vaginal', dischargeDay: 2, history: ['fine', 'fine', 'not-sure'], steady: 'fine' },
  { id: 'mother-jo', name: 'Jo T.', day: 12, birthType: 'c-section', dischargeDay: 3, history: ['fine', 'not-sure', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine'], steady: 'fine' },
  { id: 'mother-grace', name: 'Grace O.', day: 23, birthType: 'vaginal', dischargeDay: 2, history: ['fine', 'fine', 'fine', 'not-sure', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine'], steady: 'fine' },
  // More background so the nurse list reads like a real caseload. Each is fine again the next demo day,
  // so after Maya's two quiet days only Rosa still sits above her.
  { id: 'mother-tamar', name: 'Tamar G.', day: 11, birthType: 'c-section', dischargeDay: 4, history: ['fine', 'fine', 'fine', 'not-sure', 'fine', 'fine', 'fine', 'not-fine'], steady: 'fine' },
  // Her day 4 bleeding report met the published line; the nurse acted on it the same evening (see FATIMA below).
  { id: 'mother-fatima', name: 'Fatima B.', day: 10, birthType: 'vaginal', dischargeDay: 2, history: ['fine', 'not-sure', 'not-fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine'], steady: 'fine' },
  { id: 'mother-mei', name: 'Mei L.', day: 19, birthType: 'c-section', dischargeDay: 4, history: ['fine', 'fine', 'fine', 'fine', 'fine', 'not-sure', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine'], steady: 'fine' },
  { id: 'mother-sofia', name: 'Sofia N.', day: 31, birthType: 'vaginal', dischargeDay: 2, history: [...Array<CheckInStatus>(12).fill('fine'), 'missed', ...Array<CheckInStatus>(7).fill('fine'), 'not-sure', ...Array<CheckInStatus>(9).fill('fine')], steady: 'fine' },
]

/** Fatima's day 4 bleeding report: a soaked pad in under an hour, so she was shown "contact your care team now". */
const FATIMA = { id: 'mother-fatima', reportDay: 4 } as const

/** The answer a background mother gives on each new demo day (fine if unset). */
export function steadyAnswerFor(motherId: string): CheckInAnswer {
  return SEED_MOTHERS.find((m) => m.id === motherId)?.steady ?? 'fine'
}

export function createSeed(realNow: Date = new Date()): StoreSnapshot {
  const today = toIsoDate(realNow)
  const at = (day: string, hour: number, minute = 0) => {
    const d = new Date(`${day}T00:00:00`)
    d.setHours(hour, minute, 0, 0)
    return d.toISOString()
  }

  const nurses: Nurse[] = [{ id: DEMO_IDS.priya, name: 'Priya', readsBy: '09:00' }]

  const mothers: Mother[] = SEED_MOTHERS.map((m) => ({
    id: m.id,
    name: m.name,
    birthDate: addDays(today, -m.day),
    birthType: m.birthType,
    dischargeDate: addDays(today, -(m.day - m.dischargeDay)),
    nurseId: DEMO_IDS.priya,
    ...(m.watch ? { watch: m.watch } : {}),
    ...(m.note ? { note: m.note } : {}),
  }))

  const checkIns: CheckIn[] = SEED_MOTHERS.flatMap((m) => {
    const first = addDays(today, -(m.day - m.dischargeDay))
    return m.history.map((status, i) => {
      const date = addDays(first, i)
      return {
        id: `${m.id}-checkin-${date}`,
        motherId: m.id,
        date,
        status,
        ...(status === 'missed' ? {} : { answeredAt: at(date, 8 + (i % 3), 10 + ((i * 7) % 40)) }),
      }
    })
  })

  const maya = mothers[0]!
  const circle: CircleMember[] = [
    {
      id: DEMO_IDS.sam,
      motherId: maya.id,
      name: 'Sam',
      relationship: 'partner',
      phone: '555-0142',
      consent: { nudgeIfQuiet: true, seesCheckInStatus: true, shareMood: true, canBeAskedToHelp: true },
    },
    {
      id: DEMO_IDS.nadia,
      motherId: maya.id,
      name: 'Nadia',
      relationship: 'parent',
      phone: '555-0177',
      consent: { nudgeIfQuiet: false, seesCheckInStatus: false, shareMood: false, canBeAskedToHelp: true },
    },
  ]

  // Lena has gone quiet: her partner Omar was texted automatically yesterday; her nurse can nudge him again.
  const lena = mothers.find((m) => m.id === 'mother-lena')!
  const omar: CircleMember = {
    id: DEMO_IDS.omar,
    motherId: lena.id,
    name: 'Omar',
    relationship: 'partner',
    phone: '555-0164',
    consent: { nudgeIfQuiet: true, seesCheckInStatus: true, shareMood: false, canBeAskedToHelp: true },
  }
  circle.push(omar)

  const rosaHeadache = { worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' } as const
  const fatima = mothers.find((m) => m.id === FATIMA.id)!
  const fatimaReportDay = addDays(fatima.birthDate, FATIMA.reportDay)
  const fatimaBleeding = { clot: 'grape', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' } as const
  const reports: Report[] = [
    {
      id: 'report-rosa-headache',
      motherId: 'mother-rosa',
      kind: 'headache',
      submittedAt: at(addDays(today, -1), 21, 40),
      answers: rosaHeadache,
      result: evaluateHeadache(rosaHeadache),
    },
    {
      id: 'report-fatima-bleeding',
      motherId: fatima.id,
      kind: 'bleeding',
      submittedAt: at(fatimaReportDay, 20, 12),
      answers: fatimaBleeding,
      result: evaluateBleeding(fatimaBleeding),
      callTappedAt: at(fatimaReportDay, 20, 13),
    },
  ]

  const nurseActions: NurseAction[] = [
    {
      id: 'action-maya-day5',
      motherId: maya.id,
      nurseId: DEMO_IDS.priya,
      kind: 'called',
      at: at(addDays(today, -4), 10, 15),
      note: 'Day 5 check-in was "not sure": tired, sore at the incision. Talked it through.',
      noteToMother: 'Priya called you on day 5.',
    },
    {
      id: 'action-fatima-called',
      motherId: fatima.id,
      nurseId: DEMO_IDS.priya,
      kind: 'called',
      at: at(fatimaReportDay, 20, 21),
      reportId: 'report-fatima-bleeding',
      note: 'Reached her. Still soaking pads; partner home to drive.',
      noteToMother: 'Nurse Priya called you.',
    },
    {
      id: 'action-fatima-sent-in',
      motherId: fatima.id,
      nurseId: DEMO_IDS.priya,
      kind: 'sent-in',
      at: at(fatimaReportDay, 20, 24),
      reportId: 'report-fatima-bleeding',
      noteToMother: 'Nurse Priya asks you to go to obstetrical triage now. Show them Recent birth in Vela.',
    },
  ]

  const messages: CircleMessage[] = [
    ...circle.map((member) => {
      const mother = mothers.find((m) => m.id === member.motherId)!
      return {
        id: `message-welcome-${member.id}`,
        motherId: mother.id,
        memberId: member.id,
        at: at(mother.dischargeDate, 15, 0),
        reason: 'welcome' as const,
        text: CIRCLE_MESSAGE_TEMPLATES.welcome({ mother, member }),
      }
    }),
    {
      id: 'message-omar-quiet',
      motherId: lena.id,
      memberId: omar.id,
      at: at(addDays(today, -1), 0, 5),
      reason: 'missed-check-ins',
      text: CIRCLE_MESSAGE_TEMPLATES['missed-check-ins']({ mother: lena, member: omar }),
    },
  ]

  // "Ask your nurse": a past exchange with Maya, and a question from Jo still waiting for an answer.
  const nurseMessages: NurseMessage[] = [
    { id: 'message-maya-1', motherId: maya.id, from: 'mother', text: 'Thanks for the call the other day. Feeling better.', at: at(addDays(today, -2), 19, 5) },
    { id: 'message-maya-2', motherId: maya.id, from: 'nurse', nurseId: DEMO_IDS.priya, text: 'Glad to hear it, Maya. Message me any time.', at: at(addDays(today, -1), 8, 40), readAt: at(addDays(today, -1), 9, 15) },
    { id: 'message-jo-1', motherId: 'mother-jo', from: 'mother', text: 'Is it okay to drive yet?', at: at(addDays(today, -1), 21, 30) },
  ]

  return {
    version: STORE_VERSION,
    seededAt: realNow.toISOString(),
    clock: { dayOffset: 0 },
    mothers,
    nurses,
    circle,
    checkIns,
    reports,
    nurseActions,
    messages,
    nurseMessages,
  }
}
