import type { CheckIn, CheckInStatus, CircleMember, CircleMessage, CircleMessageReason, IsoDate, Mother } from '@/domain'
import { CIRCLE_MESSAGE_TEMPLATES } from '@/data'
import { toIsoDate } from '@/lib/dates'
import { CHECK_IN_ROUTING, type NurseFlag } from '@/rules'
import type { OutgoingText } from './sender'

/**
 * When her circle hears from Vela.
 *
 * PILOT ASSUMPTIONS, NOT CLINICAL THRESHOLDS. These counts are team product choices
 * taken from the demo story ("she misses two check-ins and her partner gets a text";
 * "a run of low-mood check-ins produces a gentle note"). They decide who is told,
 * never whether she is unwell, and are meant to be tuned with nurses in a pilot.
 *
 * Her nurse's "quiet" and "low run" flags (CHECK_IN_ROUTING in src/rules/checkInPattern.ts)
 * use the same counts, so the nurse sees the flag on the day her circle is texted.
 * nudges.test.ts fails if the two drift apart.
 */
export const NUDGE_SETTINGS = {
  /** Missed check-ins in a row before the people she chose get a text. */
  missedCheckInsBeforeText: 2,
  /** Low check-ins in a row ("not sure" or "not fine"; missed days skipped) before a gentle note. */
  lowCheckInsBeforeNote: 3,
} as const

export interface NudgeSettings {
  readonly missedCheckInsBeforeText: number
  readonly lowCheckInsBeforeNote: number
}

export type NudgeReason = Extract<CircleMessageReason, 'missed-check-ins' | 'low-mood-run'>

export interface NudgeInput {
  mother: Mother
  /** Her check-ins, any order. */
  history: readonly CheckIn[]
  /** The people in her circle. */
  members: readonly CircleMember[]
  /** Texts already sent to her circle, so each run is texted only once. */
  sent: readonly CircleMessage[]
}

export interface NudgePlan {
  /** Texts to send now. Empty when nothing is due or she has not allowed it. */
  texts: OutgoingText[]
  /** What her nurse sees, whatever she shares with her circle. */
  nurseFlags: NurseFlag[]
  /** Missed check-ins in a row, ending with the latest day on record. */
  missedRun: number
  /** Low answers in a row among answered days, ending with the latest answer. */
  lowRun: number
}

/**
 * The nudge rules, pure. Given her check-ins, her circle and what has already been sent:
 * - missed run reached: a text to each person she marked "text if I go quiet";
 * - low run reached: a gentle note only to people she lets hear about hard days;
 * - either way, a flag for her nurse.
 * Each run is texted once per person; a new run (after she answers again) can text again.
 */
export function planNudges(input: NudgeInput, settings: NudgeSettings = NUDGE_SETTINGS): NudgePlan {
  const runs = currentRuns(input.history)
  const quiet = runs.missedRun >= settings.missedCheckInsBeforeText
  const low = runs.lowRun >= settings.lowCheckInsBeforeNote
  const texts: OutgoingText[] = []

  for (const member of input.members) {
    if (member.motherId !== input.mother.id) continue
    if (quiet && member.consent.nudgeIfQuiet && !alreadySent(input.sent, member.id, 'missed-check-ins', runs.missedSince)) {
      texts.push(nudgeText(input.mother, member, 'missed-check-ins', runs.missedRun))
    }
    if (low && member.consent.shareMood && !alreadySent(input.sent, member.id, 'low-mood-run', runs.lowSince)) {
      texts.push(nudgeText(input.mother, member, 'low-mood-run', runs.lowRun))
    }
  }

  const nurseFlags: NurseFlag[] = []
  if (low) nurseFlags.push('low-run')
  if (quiet) nurseFlags.push('quiet')

  return { texts, nurseFlags, missedRun: runs.missedRun, lowRun: runs.lowRun }
}

/** The text one person gets for a nudge. Wording lives in CIRCLE_MESSAGE_TEMPLATES. */
export function nudgeText(mother: Mother, member: CircleMember, reason: NudgeReason, days?: number): OutgoingText {
  const text =
    reason === 'missed-check-ins'
      ? CIRCLE_MESSAGE_TEMPLATES['missed-check-ins']({ mother, member, days })
      : CIRCLE_MESSAGE_TEMPLATES['low-mood-run']({ mother, member })
  return { motherId: mother.id, memberId: member.id, reason, text }
}

/** People who get a text when she goes quiet. */
export function quietRecipients(members: readonly CircleMember[]): CircleMember[] {
  return members.filter((m) => m.consent.nudgeIfQuiet)
}

/** People who get a gentle note after hard days. Nobody else hears about mood. */
export function moodRecipients(members: readonly CircleMember[]): CircleMember[] {
  return members.filter((m) => m.consent.shareMood)
}

interface Runs {
  missedRun: number
  missedSince?: IsoDate
  lowRun: number
  lowSince?: IsoDate
}

const LOW: readonly CheckInStatus[] = CHECK_IN_ROUTING.lowAnswers

/** The current missed run and low run, with the first day of each (to text once per run). */
function currentRuns(history: readonly CheckIn[]): Runs {
  const latestFirst = [...history].sort((a, b) => b.date.localeCompare(a.date))
  const runs: Runs = { missedRun: 0, lowRun: 0 }
  for (const c of latestFirst) {
    if (c.status !== 'missed') break
    runs.missedRun++
    runs.missedSince = c.date
  }
  for (const c of latestFirst) {
    if (c.status === 'missed') continue
    if (!LOW.includes(c.status)) break
    runs.lowRun++
    runs.lowSince = c.date
  }
  return runs
}

function alreadySent(sent: readonly CircleMessage[], memberId: string, reason: NudgeReason, since?: IsoDate): boolean {
  return sent.some(
    (s) => s.memberId === memberId && s.reason === reason && (since === undefined || toIsoDate(new Date(s.at)) >= since),
  )
}
