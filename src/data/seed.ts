import type { CheckIn, CheckInAnswer, CheckInStatus, CircleMember, CircleMessage, Mother, Nurse, NurseAction, Report } from '@/domain'
import { addDays, toIsoDate } from '@/lib/dates'
import { evaluateHeadache } from '@/rules'
import { CIRCLE_MESSAGE_TEMPLATES } from './messageTemplates'
import type { StoreSnapshot } from './store'

/**
 * Fictional demo data. Every person here is made up.
 * Dates are relative to the moment of reset so Maya is always on day 9.
 */
export const STORE_VERSION = 1

export const DEMO_IDS = {
  maya: 'mother-maya',
  sam: 'circle-sam',
  nadia: 'circle-nadia',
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
}

const SEED_MOTHERS: SeedMother[] = [
  // Day 9 after a C-section, checked in from discharge (day 3) to yesterday; today is open for the demo.
  { id: DEMO_IDS.maya, name: 'Maya R.', day: 9, birthType: 'c-section', dischargeDay: 3, history: ['fine', 'fine', 'not-sure', 'fine', 'fine', 'fine'] },
  { id: 'mother-rosa', name: 'Rosa D.', day: 6, birthType: 'vaginal', dischargeDay: 2, history: ['fine', 'fine', 'not-sure', 'not-fine', 'not-fine'], steady: 'not-fine' },
  { id: 'mother-lena', name: 'Lena M.', day: 16, birthType: 'c-section', dischargeDay: 4, history: ['fine', 'fine', 'fine', 'fine', 'fine', 'not-sure', 'fine', 'fine', 'fine', 'fine', 'missed', 'missed', 'missed'], steady: 'fine' },
  { id: 'mother-aisha', name: 'Aisha K.', day: 4, birthType: 'vaginal', dischargeDay: 2, history: ['fine', 'fine', 'not-sure'], steady: 'fine' },
  { id: 'mother-jo', name: 'Jo T.', day: 12, birthType: 'c-section', dischargeDay: 3, history: ['fine', 'not-sure', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine'], steady: 'fine' },
  { id: 'mother-grace', name: 'Grace O.', day: 23, birthType: 'vaginal', dischargeDay: 2, history: ['fine', 'fine', 'fine', 'not-sure', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine', 'fine'], steady: 'fine' },
]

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

  const rosaHeadache = { worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' } as const
  const reports: Report[] = [
    {
      id: 'report-rosa-headache',
      motherId: 'mother-rosa',
      kind: 'headache',
      submittedAt: at(addDays(today, -1), 21, 40),
      answers: rosaHeadache,
      result: evaluateHeadache(rosaHeadache),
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
  ]

  const messages: CircleMessage[] = circle.map((member) => ({
    id: `message-welcome-${member.id}`,
    motherId: maya.id,
    memberId: member.id,
    at: at(maya.dischargeDate, 15, 0),
    reason: 'welcome',
    text: CIRCLE_MESSAGE_TEMPLATES.welcome({ mother: maya, member }),
  }))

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
    circleTasks: [],
    messages,
  }
}
