import type { CheckIn, CheckInStatus, CircleMember, CircleMessage, CircleMessageReason } from '@/domain'
import { toIsoDate } from '@/lib/dates'
import { SOURCES } from './sources'

/**
 * When her circle and her nurse hear that she has gone quiet or keeps answering low.
 * Routing only (team product choices from the PROJECT_CONTEXT.md demo story), not clinical.
 */
export const CHECK_IN_ROUTING = {
  /** Demo story: "She then misses two check-ins and her partner gets a text." */
  missedInARowToNudge: 2,
  /** Demo story: "A run of low-mood check-ins produces a gentle note to her circle and a flag for the nurse." */
  lowInARowToNote: 3,
  /** Answers that count towards a low run. Missed days neither count nor break a run. */
  lowAnswers: ['not-sure', 'not-fine'] satisfies readonly CheckInStatus[],
  sourceId: SOURCES.teamRouting.id,
} as const

export interface CheckInPattern {
  /** Missed days in a row, ending with the most recent day on record. */
  missedRun: number
  /** Low answers in a row among answered days, ending with the most recent answer. */
  lowRun: number
  /** She has gone quiet: the missed run reached the nudge length. */
  quiet: boolean
  /** The low run reached the note length. */
  lowRunMet: boolean
}

/** Read the run of missed and low check-ins from one mother's history (any order). */
export function checkInPattern(history: readonly CheckIn[]): CheckInPattern {
  const byDateDesc = [...history].sort((a, b) => b.date.localeCompare(a.date))
  let missedRun = 0
  for (const c of byDateDesc) {
    if (c.status !== 'missed') break
    missedRun++
  }
  let lowRun = 0
  for (const c of byDateDesc) {
    if (c.status === 'missed') continue
    if (!(CHECK_IN_ROUTING.lowAnswers as readonly CheckInStatus[]).includes(c.status)) break
    lowRun++
  }
  return {
    missedRun,
    lowRun,
    quiet: missedRun >= CHECK_IN_ROUTING.missedInARowToNudge,
    lowRunMet: lowRun >= CHECK_IN_ROUTING.lowInARowToNote,
  }
}

export interface CircleNudge {
  memberId: string
  reason: Extract<CircleMessageReason, 'missed-check-ins' | 'low-mood-run'>
}

/**
 * Who in her circle should get a text now, honouring her consent choices, and not
 * repeating a nudge already sent during the same run.
 * - Quiet: people she marked "nudge if quiet".
 * - Low run: only people she allowed to share mood. Nobody else hears about mood.
 */
export function circleNudges(
  history: readonly CheckIn[],
  members: readonly CircleMember[],
  sent: readonly CircleMessage[],
): CircleNudge[] {
  const pattern = checkInPattern(history)
  const runStart = runStartDate(history, pattern)
  const nudges: CircleNudge[] = []
  for (const m of members) {
    if (pattern.quiet && m.consent.nudgeIfQuiet && !alreadySent(sent, m.id, 'missed-check-ins', runStart.missed)) {
      nudges.push({ memberId: m.id, reason: 'missed-check-ins' })
    }
    if (pattern.lowRunMet && m.consent.shareMood && !alreadySent(sent, m.id, 'low-mood-run', runStart.low)) {
      nudges.push({ memberId: m.id, reason: 'low-mood-run' })
    }
  }
  return nudges
}

export type NurseFlag = 'low-run' | 'quiet'

/** Flags for the nurse. The nurse always sees a low run, whatever she shares with her circle. */
export function nurseFlags(history: readonly CheckIn[]): NurseFlag[] {
  const p = checkInPattern(history)
  const flags: NurseFlag[] = []
  if (p.lowRunMet) flags.push('low-run')
  if (p.quiet) flags.push('quiet')
  return flags
}

/** Earliest date of the current missed run and low run, so a nudge is sent once per run. */
function runStartDate(history: readonly CheckIn[], pattern: CheckInPattern): { missed?: string; low?: string } {
  const byDateDesc = [...history].sort((a, b) => b.date.localeCompare(a.date))
  const missed = pattern.missedRun > 0 ? byDateDesc[pattern.missedRun - 1]?.date : undefined
  const answeredLow = byDateDesc.filter((c) => c.status !== 'missed').slice(0, pattern.lowRun)
  const low = answeredLow.at(-1)?.date
  return { missed, low }
}

function alreadySent(sent: readonly CircleMessage[], memberId: string, reason: CircleMessageReason, since?: string): boolean {
  return sent.some((s) => s.memberId === memberId && s.reason === reason && (since === undefined || toIsoDate(new Date(s.at)) >= since))
}
