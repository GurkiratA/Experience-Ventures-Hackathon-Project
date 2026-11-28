import type { CheckIn, IsoDate, Mother, NurseAction, Report, StatusTone } from '@/domain'
import { type NurseFlag, nurseFlags } from './checkInPattern'
import { isUrgent, toneForCheckIn, toneForOutcome, worstTone } from './outcome'

/**
 * Nurse list order. Lower rank is seen first. A report stays open until the
 * nurse records an action against it.
 */
export const QUEUE_RANKS = {
  call911: 0,
  contactCareTeam: 1,
  lowRun: 2,
  notFineToday: 3,
  reportNotSure: 4,
  quiet: 5,
  notSureToday: 6,
  noCheckInToday: 7,
  fine: 8,
} as const

export type QueueReason = keyof typeof QUEUE_RANKS

export interface QueueEntry {
  mother: Mother
  rank: number
  /** Why she is where she is, most urgent first. */
  reasons: QueueReason[]
  /** Status dot for the list row. */
  tone: StatusTone
  /** Most urgent open report, if any. */
  openReport?: Report
  today?: CheckIn
  flags: NurseFlag[]
  /** Latest event time, used to break ties (newest first). */
  lastActivity?: string
}

export interface QueueInput {
  mothers: readonly Mother[]
  checkIns: readonly CheckIn[]
  reports: readonly Report[]
  nurseActions: readonly NurseAction[]
  today: IsoDate
}

/** Build the nurse list, most urgent first. Pure: same input, same order. */
export function buildNurseQueue(input: QueueInput): QueueEntry[] {
  const actioned = new Set(input.nurseActions.flatMap((a) => (a.reportId ? [a.reportId] : [])))
  const entries = input.mothers.map((mother) => {
    const history = input.checkIns.filter((c) => c.motherId === mother.id)
    const today = history.find((c) => c.date === input.today)
    const open = input.reports
      .filter((r) => r.motherId === mother.id && !actioned.has(r.id) && r.result.outcome !== 'okay')
      .sort((a, b) => outcomeRank(a) - outcomeRank(b) || b.submittedAt.localeCompare(a.submittedAt))
    const openReport = open[0]
    const flags = nurseFlags(history)

    // A check-in whose answers met contact-now or 911 ranks like a report of that outcome until the nurse acts after it.
    const checkInOutcome = today?.result?.outcome
    const todayUrgent =
      checkInOutcome && isUrgent(checkInOutcome) && !input.nurseActions.some((a) => a.motherId === mother.id && a.at >= (today?.answeredAt ?? ''))
        ? checkInOutcome
        : undefined

    const reasons: QueueReason[] = []
    if (openReport?.result.outcome === 'call-911' || todayUrgent === 'call-911') reasons.push('call911')
    if (openReport?.result.outcome === 'contact-care-team' || todayUrgent === 'contact-care-team') reasons.push('contactCareTeam')
    if (flags.includes('low-run')) reasons.push('lowRun')
    if (today?.status === 'not-fine') reasons.push('notFineToday')
    if (openReport?.result.outcome === 'not-sure') reasons.push('reportNotSure')
    if (flags.includes('quiet')) reasons.push('quiet')
    if (today?.status === 'not-sure') reasons.push('notSureToday')
    if (!today || today.status === 'missed') reasons.push('noCheckInToday')
    if (reasons.length === 0) reasons.push('fine')

    const rank = Math.min(...reasons.map((r) => QUEUE_RANKS[r]))
    const tone = worstTone([
      ...(openReport ? [toneForOutcome(openReport.result.outcome)] : []),
      ...(todayUrgent ? [toneForOutcome(todayUrgent)] : []),
      today ? toneForCheckIn(today.status) : 'missed',
    ])
    const lastActivity = [
      ...history.map((c) => c.answeredAt).filter((x): x is string => !!x),
      ...input.reports.filter((r) => r.motherId === mother.id).map((r) => r.submittedAt),
    ]
      .sort()
      .at(-1)
    return { mother, rank, reasons, tone, openReport, today, flags, lastActivity } satisfies QueueEntry
  })
  return entries.sort(
    (a, b) =>
      a.rank - b.rank ||
      (b.lastActivity ?? '').localeCompare(a.lastActivity ?? '') ||
      a.mother.name.localeCompare(b.mother.name),
  )
}

function outcomeRank(r: Report): number {
  switch (r.result.outcome) {
    case 'call-911':
      return 0
    case 'contact-care-team':
      return 1
    case 'not-sure':
      return 2
    case 'okay':
      return 3
  }
}
