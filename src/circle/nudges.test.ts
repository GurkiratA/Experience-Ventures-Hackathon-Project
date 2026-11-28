import type { CheckIn, CheckInStatus, CircleConsent, CircleMember, CircleMessage, Mother } from '@/domain'
import { addDays } from '@/lib/dates'
import { CHECK_IN_ROUTING, checkInPattern } from '@/rules'
import { NUDGE_SETTINGS, moodRecipients, nudgeText, planNudges, quietRecipients, type NudgeInput } from './nudges'

const TODAY = '2026-11-28'
const mother: Mother = {
  id: 'm1',
  name: 'Maya R.',
  birthDate: '2026-11-19',
  birthType: 'c-section',
  dischargeDate: '2026-11-22',
  nurseId: 'n1',
}

const PRIVATE: CircleConsent = { nudgeIfQuiet: false, seesCheckInStatus: false, shareMood: false, canBeAskedToHelp: false }
function member(id: string, consent: Partial<CircleConsent>, motherId = mother.id): CircleMember {
  return { id, motherId, name: id[0]!.toUpperCase() + id.slice(1), relationship: 'partner', phone: '555-0100', consent: { ...PRIVATE, ...consent } }
}
const sam = member('sam', { nudgeIfQuiet: true, shareMood: true })
const nadia = member('nadia', { canBeAskedToHelp: true })

/** Statuses oldest first, ending today. */
function history(statuses: CheckInStatus[]): CheckIn[] {
  return statuses.map((status, i) => ({
    id: `c${i}`,
    motherId: mother.id,
    date: addDays(TODAY, i - (statuses.length - 1)),
    status,
  }))
}

function sentOn(date: string, memberId: string, reason: CircleMessage['reason']): CircleMessage {
  return { id: `s-${date}-${memberId}`, motherId: mother.id, memberId, at: `${date}T12:00:00`, reason, text: '' }
}

function input(statuses: CheckInStatus[], extra: Partial<NudgeInput> = {}): NudgeInput {
  return { mother, history: history(statuses), members: [sam, nadia], sent: [], ...extra }
}

describe('nudge settings', () => {
  it('are pilot assumptions shared with the nurse flags, so both fire on the same day', () => {
    expect(NUDGE_SETTINGS.missedCheckInsBeforeText).toBe(CHECK_IN_ROUTING.missedInARowToNudge)
    expect(NUDGE_SETTINGS.lowCheckInsBeforeNote).toBe(CHECK_IN_ROUTING.lowInARowToNote)
  })

  it('count runs exactly like the shared check-in pattern', () => {
    const cases: CheckInStatus[][] = [
      [],
      ['fine'],
      ['missed'],
      ['fine', 'missed', 'missed'],
      ['not-fine', 'missed', 'not-sure', 'missed'],
      ['fine', 'not-sure', 'not-fine', 'not-fine'],
      ['not-fine', 'fine', 'not-sure'],
      ['missed', 'missed', 'missed', 'fine'],
    ]
    for (const statuses of cases) {
      const shared = checkInPattern(history(statuses))
      const plan = planNudges(input(statuses))
      expect({ missed: plan.missedRun, low: plan.lowRun }).toEqual({ missed: shared.missedRun, low: shared.lowRun })
    }
  })

  it('are settings: a longer run length holds the text back', () => {
    const plan = planNudges(input(['fine', 'missed', 'missed']), { ...NUDGE_SETTINGS, missedCheckInsBeforeText: 3 })
    expect(plan.texts).toEqual([])
    expect(plan.nurseFlags).toEqual([])
  })
})

describe('missed check-ins', () => {
  it('one missed day sends nothing and flags nothing', () => {
    const plan = planNudges(input(['fine', 'fine', 'missed']))
    expect(plan.texts).toEqual([])
    expect(plan.nurseFlags).toEqual([])
  })

  it('two missed days text only the people she chose, and flag her nurse', () => {
    const plan = planNudges(input(['fine', 'missed', 'missed']))
    expect(plan.texts.map((t) => [t.memberId, t.reason])).toEqual([['sam', 'missed-check-ins']])
    expect(plan.nurseFlags).toEqual(['quiet'])
  })

  it('nobody is texted when she chose nobody, but her nurse still sees she is quiet', () => {
    const plan = planNudges(input(['missed', 'missed'], { members: [nadia] }))
    expect(plan.texts).toEqual([])
    expect(plan.nurseFlags).toEqual(['quiet'])
  })

  it('texts once per quiet run, and again for a new run', () => {
    const firstRun = input(['fine', 'missed', 'missed', 'missed'], { sent: [sentOn(addDays(TODAY, -1), 'sam', 'missed-check-ins')] })
    expect(planNudges(firstRun).texts).toEqual([])

    const newRun = input(['missed', 'missed', 'fine', 'missed', 'missed'], { sent: [sentOn(addDays(TODAY, -3), 'sam', 'missed-check-ins')] })
    expect(planNudges(newRun).texts.map((t) => t.memberId)).toEqual(['sam'])
  })

  it('ignores people from another mother’s circle', () => {
    const stranger = member('lee', { nudgeIfQuiet: true, shareMood: true }, 'm2')
    expect(planNudges(input(['missed', 'missed'], { members: [stranger] })).texts).toEqual([])
  })
})

describe('a run of low check-ins', () => {
  it('sends a gentle note only to people she lets hear about hard days, and flags her nurse', () => {
    const plan = planNudges(input(['fine', 'not-sure', 'not-fine', 'not-fine']))
    expect(plan.texts.map((t) => [t.memberId, t.reason])).toEqual([['sam', 'low-mood-run']])
    expect(plan.nurseFlags).toEqual(['low-run'])
  })

  it('shares nothing about mood when she allows nobody, but her nurse sees the run either way', () => {
    const plan = planNudges(input(['not-fine', 'not-fine', 'not-fine'], { members: [member('sam', { nudgeIfQuiet: true }), nadia] }))
    expect(plan.texts).toEqual([])
    expect(plan.nurseFlags).toEqual(['low-run'])
  })

  it('missed days neither count towards nor break a low run', () => {
    expect(planNudges(input(['not-fine', 'missed', 'not-sure', 'not-fine'])).lowRun).toBe(3)
    expect(planNudges(input(['not-fine', 'missed', 'not-sure'])).texts).toEqual([])
  })

  it('a fine day ends the run', () => {
    expect(planNudges(input(['not-fine', 'not-fine', 'fine', 'not-fine'])).nurseFlags).toEqual([])
  })

  it('sends the note once per run', () => {
    const plan = planNudges(input(['not-fine', 'not-fine', 'not-fine', 'not-sure'], { sent: [sentOn(addDays(TODAY, -1), 'sam', 'low-mood-run')] }))
    expect(plan.texts).toEqual([])
    expect(plan.nurseFlags).toEqual(['low-run'])
  })
})

describe('the wording', () => {
  const quiet = nudgeText(mother, sam, 'missed-check-ins', 2).text
  const low = nudgeText(mother, sam, 'low-mood-run').text

  it('is short and says what to do', () => {
    for (const text of [quiet, low]) {
      expect(text.length).toBeLessThan(200)
      expect(text).toMatch(/^Hi Sam, Maya /)
      expect(text).toMatch(/Could you/)
    }
    expect(quiet).toContain("hasn't checked in for 2 days")
  })

  it('carries no health details, no answers and no diagnosis words', () => {
    for (const text of [quiet, low]) {
      expect(text).not.toMatch(/bleed|blood|clot|pad|headache|vision|pain|mood|depress|anxi|diagnos|disorder|risk|detect|symptom|not fine|not sure/i)
    }
  })
})

describe('who hears what', () => {
  it('lists the people texted when she goes quiet and the people told about hard days', () => {
    expect(quietRecipients([sam, nadia]).map((m) => m.id)).toEqual(['sam'])
    expect(moodRecipients([sam, nadia]).map((m) => m.id)).toEqual(['sam'])
    expect(moodRecipients([nadia])).toEqual([])
  })
})
