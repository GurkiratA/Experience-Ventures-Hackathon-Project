/**
 * Pure read helpers for the nurse screen: list groups and row words, history since
 * birth, her circle, the action log, and live-change detection. No React, no clock:
 * every "now" is passed in from the demo clock.
 */
import type {
  BleedingAnswers,
  CheckIn,
  ClotSize,
  CircleMember,
  CircleMessage,
  CircleTask,
  IsoDate,
  HeadacheAnswers,
  IsoDateTime,
  Mother,
  NurseAction,
  Report,
  RightNow,
  StatusTone,
} from '@/domain'
import { addDays, daysBetween, toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { BLEEDING_THRESHOLDS, CHECK_IN_ROUTING, QUEUE_RANKS, checkInPattern, type QueueEntry, type QueueReason } from '@/rules'
import { strings } from '@/ui'
import { type ListGroup, nurseStrings as t } from './strings'

// ---------------------------------------------------------------- list

const GROUP_OF: Record<QueueReason, ListGroup | 'fine'> = {
  call911: 'line',
  contactCareTeam: 'line',
  lowRun: 'notFine',
  notFineToday: 'notFine',
  reportNotSure: 'look',
  quiet: 'quiet',
  notSureToday: 'notSure',
  noCheckInToday: 'waiting',
  fine: 'fine',
}

/** The group a row sits in: its most urgent reason. */
export function groupOf(entry: QueueEntry): ListGroup | 'fine' {
  return GROUP_OF[entry.reasons[0] ?? 'fine']
}

export interface SplitQueue {
  /** Mothers who need her, in queue order, grouped (empty groups left out). */
  groups: { group: ListGroup; entries: QueueEntry[] }[]
  /** Mothers who are fine today: counted, not listed. */
  fine: QueueEntry[]
  listedCount: number
}

/** Split the urgency-sorted queue into listed groups and the fine count. Keeps queue order. */
export function splitQueue(queue: readonly QueueEntry[]): SplitQueue {
  const groups: SplitQueue['groups'] = []
  const fine: QueueEntry[] = []
  for (const entry of queue) {
    const group = groupOf(entry)
    if (group === 'fine' || entry.rank === QUEUE_RANKS.fine) {
      fine.push(entry)
      continue
    }
    const last = groups.at(-1)
    if (last?.group === group) last.entries.push(entry)
    else groups.push({ group, entries: [entry] })
  }
  return { groups, fine, listedCount: queue.length - fine.length }
}

/** "9:41 p.m." today, "Yesterday 9:40 p.m.", "3 days ago": the row's when column. */
export function shortWhen(iso: IsoDateTime, today: IsoDate): string {
  const ago = daysBetween(toIsoDate(new Date(iso)), today)
  const time = formatTimeOfDay(iso)
  if (ago <= 0) return t.when.shortToday(time)
  if (ago === 1) return t.when.shortYesterday(time)
  return t.when.shortDaysAgo(ago)
}

/** "today, 9:41 p.m.", "yesterday, 9:40 p.m.", "3 days ago": inside sentences. */
export function longWhen(iso: IsoDateTime, today: IsoDate): string {
  const ago = daysBetween(toIsoDate(new Date(iso)), today)
  const time = formatTimeOfDay(iso)
  if (ago <= 0) return t.when.today(time)
  if (ago === 1) return t.when.yesterday(time)
  return t.when.daysAgo(ago)
}

/** Her check-ins, oldest first. */
export function historyOf(checkIns: readonly CheckIn[], motherId: string): CheckIn[] {
  return checkIns.filter((c) => c.motherId === motherId).sort((a, b) => a.date.localeCompare(b.date))
}

/** Her open reports (no nurse action recorded against them, outcome not okay), most urgent then newest first. */
export function openReportsOf(reports: readonly Report[], actions: readonly NurseAction[], motherId: string): Report[] {
  const answered = new Set(actions.flatMap((a) => (a.motherId === motherId && a.reportId ? [a.reportId] : [])))
  const order = { 'call-911': 0, 'contact-care-team': 1, 'not-sure': 2, okay: 3 } as const
  return reports
    .filter((r) => r.motherId === motherId && r.result.outcome !== 'okay' && !answered.has(r.id))
    .sort((a, b) => order[a.result.outcome] - order[b.result.outcome] || b.submittedAt.localeCompare(a.submittedAt))
}

/**
 * Reports to show in her panel: every open one first, then any answered since
 * yesterday, so a report the nurse just acted on stays in view. With neither, her
 * latest report, if she has one.
 */
export function reportsToShow(reports: readonly Report[], open: readonly Report[], motherId: string, today: IsoDate): Report[] {
  const openIds = new Set(open.map((r) => r.id))
  const hers = reports.filter((r) => r.motherId === motherId).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  const recent = hers.filter((r) => !openIds.has(r.id) && daysBetween(toIsoDate(new Date(r.submittedAt)), today) <= 1)
  const shown = [...open, ...recent]
  return shown.length > 0 ? shown : hers.slice(0, 1)
}

/** The word beside a row's status dot. Urgent says which screen she saw; today's open check-in is not "missed" unless she has gone quiet. */
export function toneWord(entry: Pick<QueueEntry, 'tone' | 'openReport' | 'today' | 'flags'>): string {
  if (entry.tone === 'urgent') return entry.openReport?.result.outcome === 'call-911' ? strings.outcome['call-911'] : strings.tone.urgent
  if (entry.tone === 'missed' && !entry.today && !entry.flags.includes('quiet')) return t.row.toneNotYet
  return strings.tone[entry.tone]
}

export interface RowSummary {
  /** The word beside the dot. */
  word: string
  /** What was reported, in plain words. */
  what: string
  /** When the thing in `what` happened, short form. Absent when nothing has happened yet. */
  when?: string
  /** Other reasons she is on the list, plus extra open reports. */
  also: string[]
}

/** What a list row says: who is in the row, what was reported and when. */
export function rowSummary(entry: QueueEntry, history: readonly CheckIn[], openReports: readonly Report[], today: IsoDate): RowSummary {
  const primary = entry.reasons[0] ?? 'fine'
  const report = entry.openReport
  const lastAnswered = [...history].reverse().find((c) => c.answeredAt)
  let what: string
  let when: string | undefined
  switch (primary) {
    case 'call911':
    case 'contactCareTeam':
      what = t.row.reportShown(t.report.kind[report!.kind], strings.outcome[report!.result.outcome])
      when = report!.submittedAt
      break
    case 'reportNotSure':
      what = t.row.reportToLookAt(t.report.kind[report!.kind])
      when = report!.submittedAt
      break
    case 'lowRun':
      what = t.row.lowRun(checkInPattern(history).lowRun)
      when = lastAnswered?.answeredAt
      break
    case 'notFineToday':
      what = t.row.notFineToday
      when = entry.today?.answeredAt
      break
    case 'notSureToday':
      what = t.row.notSureToday
      when = entry.today?.answeredAt
      break
    case 'quiet':
      what = t.row.quiet(checkInPattern(history).missedRun)
      when = undefined
      break
    case 'noCheckInToday':
      what = t.row.noCheckInToday
      when = undefined
      break
    case 'fine':
      what = t.reasons.fine
      when = entry.today?.answeredAt
      break
  }
  const also: string[] = entry.reasons
    .slice(1)
    .filter((r) => r !== 'noCheckInToday' || primary !== 'quiet')
    .map((r) => t.reasons[r])
  if ((primary === 'noCheckInToday' || primary === 'quiet') && lastAnswered?.answeredAt) {
    also.unshift(t.row.lastHeard(strings.checkIn[lastAnswered.status], longWhen(lastAnswered.answeredAt, today)))
  }
  if (openReports.length > 1) also.push(t.row.moreReports(openReports.length - 1))
  return { word: toneWord(entry), what, when: when ? shortWhen(when, today) : undefined, also }
}

/** The last 7 days for the row's small strip: a tone per day, or null before she was home. */
export function lastSevenDays(mother: Mother, history: readonly CheckIn[], today: IsoDate): { date: IsoDate; tone: StatusTone | null }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6)
    if (date < mother.dischargeDate) return { date, tone: null }
    const c = history.find((h) => h.date === date)
    if (!c) return { date, tone: date === today ? null : 'missed' }
    return { date, tone: toneOfCheckIn(c) }
  })
}

function toneOfCheckIn(c: CheckIn): StatusTone {
  switch (c.status) {
    case 'fine':
      return 'okay'
    case 'not-sure':
      return 'not-sure'
    case 'not-fine':
      return 'not-okay'
    case 'missed':
      return 'missed'
  }
}

// ---------------------------------------------------------------- live changes

/** What about a row matters for "something changed": her reasons, open reports and today's answer. */
export function rowSignature(entry: QueueEntry, openReports: readonly Report[]): string {
  return [entry.reasons.join(','), openReports.map((r) => r.id).join(','), entry.today?.status ?? '-', entry.today?.answeredAt ?? '-'].join('|')
}

export interface RowChange {
  motherId: string
  name: string
  /** 1-based place in the list after the change; null when she moved to the fine count. */
  position: number | null
  what: string
}

export interface RowState {
  signature: string
  /** On the list (not in the fine count). */
  listed: boolean
}

export interface RowSnapshot {
  entry: QueueEntry
  signature: string
  what: string
}

/** What the change detector remembers about each row. */
export function rowStates(rows: readonly RowSnapshot[]): Map<string, RowState> {
  return new Map(rows.map((r) => [r.entry.mother.id, { signature: r.signature, listed: r.entry.rank !== QUEUE_RANKS.fine }]))
}

/**
 * Rows whose signature changed since the last snapshot. A mother who was not on the
 * screen before (first load) is not a change, and neither is a fine mother who stays fine.
 */
export function changedRows(before: ReadonlyMap<string, RowState>, after: readonly RowSnapshot[]): RowChange[] {
  const listed = after.filter((a) => a.entry.rank !== QUEUE_RANKS.fine)
  return after.flatMap(({ entry, signature, what }) => {
    const prev = before.get(entry.mother.id)
    if (prev === undefined || prev.signature === signature) return []
    const index = listed.findIndex((l) => l.entry.mother.id === entry.mother.id)
    if (index < 0 && !prev.listed) return []
    return [{ motherId: entry.mother.id, name: entry.mother.name, position: index < 0 ? null : index + 1, what }]
  })
}

/** One polite sentence per change for screen readers. */
export function announcementFor(changes: readonly RowChange[]): string {
  return changes.map((c) => (c.position === null ? t.announce.toFine(c.name) : t.announce.moved(c.name, c.what, c.position))).join(' ')
}

// ---------------------------------------------------------------- flags

/** The check-ins in her current low run, oldest first (missed days skipped, as the rule does). */
export function lowRunCheckIns(history: readonly CheckIn[]): CheckIn[] {
  const { lowRun } = checkInPattern(history)
  if (lowRun === 0) return []
  return [...history]
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((c) => c.status !== 'missed')
    .slice(-lowRun)
}

/** True when a run of low check-ins is long enough to flag. */
export function lowRunMet(history: readonly CheckIn[]): boolean {
  return checkInPattern(history).lowRun >= CHECK_IN_ROUTING.lowInARowToNote
}

// ---------------------------------------------------------------- history since birth

export type HistoryState = 'hospital' | 'check-in' | 'open-today' | 'no-record'

export interface HistoryCell {
  day: number
  date: IsoDate
  state: HistoryState
  checkIn?: CheckIn
  reports: Report[]
  isToday: boolean
}

/** Her days since birth (day 1 to today) in weeks of 7: week 1 is days 1 to 7, as on her week bar. */
export function historySinceBirth(
  mother: Mother,
  today: IsoDate,
  checkIns: readonly CheckIn[],
  reports: readonly Report[],
): HistoryCell[][] {
  const lastDay = Math.max(1, daysBetween(mother.birthDate, today))
  const cells: HistoryCell[] = []
  for (let day = 1; day <= lastDay; day++) {
    const date = addDays(mother.birthDate, day)
    const checkIn = checkIns.find((c) => c.motherId === mother.id && c.date === date)
    const dayReports = reports
      .filter((r) => r.motherId === mother.id && toIsoDate(new Date(r.submittedAt)) === date)
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
    const isToday = date === today
    const state: HistoryState = checkIn
      ? 'check-in'
      : date < mother.dischargeDate
        ? 'hospital'
        : isToday
          ? 'open-today'
          : 'no-record'
    cells.push({ day, date, state, checkIn, reports: dayReports, isToday })
  }
  const weeks: HistoryCell[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** Screen-reader words for one day ("Day 5: Not sure. Headache report: Not sure."). */
export function historyCellLabel(cell: HistoryCell): string {
  const parts: string[] = []
  if (cell.state === 'hospital') parts.push(t.history.hospital)
  if (cell.state === 'open-today') parts.push(t.history.openToday)
  if (cell.state === 'no-record') parts.push(t.history.noRecord)
  if (cell.checkIn) parts.push(strings.checkIn[cell.checkIn.status])
  for (const r of cell.reports) parts.push(t.history.report(t.report.kind[r.kind], strings.outcome[r.result.outcome]))
  return t.history.cell(cell.day, parts.join('. '))
}

// ---------------------------------------------------------------- circle

export type Nudge = CircleMessage & { reason: 'missed-check-ins' | 'low-mood-run' }

export interface CircleRow {
  member: CircleMember
  /** Her choices for this person that are on, in a fixed order. */
  allows: (keyof CircleMember['consent'])[]
  /** Texts sent because she went quiet or had hard days, newest first. */
  nudges: Nudge[]
  tasks: CircleTask[]
}

const CONSENT_ORDER: (keyof CircleMember['consent'])[] = ['nudgeIfQuiet', 'seesCheckInStatus', 'shareMood', 'canBeAskedToHelp']

/** Who is in her circle, what she allows each of them, and who has been nudged. No health details. */
export function circleRows(
  members: readonly CircleMember[],
  messages: readonly CircleMessage[],
  tasks: readonly CircleTask[],
  motherId: string,
): CircleRow[] {
  return members
    .filter((m) => m.motherId === motherId)
    .map((member) => ({
      member,
      allows: CONSENT_ORDER.filter((k) => member.consent[k]),
      nudges: messages
        .filter((m): m is Nudge => m.memberId === member.id && (m.reason === 'missed-check-ins' || m.reason === 'low-mood-run'))
        .sort((a, b) => b.at.localeCompare(a.at)),
      tasks: tasks.filter((x) => x.memberId === member.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }))
}

/** People the nurse may hand a task to: only those she allowed. */
export function helpersOf(members: readonly CircleMember[], motherId: string): CircleMember[] {
  return members.filter((m) => m.motherId === motherId && m.consent.canBeAskedToHelp)
}

/**
 * Words that would carry her health details to a helper. A safety net under the
 * rule that helpers get a task, never her health: the nurse sees which words to remove.
 */
const HEALTH_WORDS =
  /\b(bleed\w*|blood\w*|clots?|pads?|headaches?|migraines?|vision|mood\w*|depress\w*|anxi\w*|sad|tears|incision|wound\w*|stitch\w*|pain\w*|medic\w*|tylenol|advil|faint\w*|dizz\w*|heart|triage|hospital|emergency|911|reports?|check-?ins?|fever\w*|infection\w*|diagnos\w*|symptoms?|nurse)\b/gi

export function healthWordsIn(text: string): string[] {
  return [...new Set([...text.matchAll(HEALTH_WORDS)].map((m) => m[0].toLowerCase()))]
}

// ---------------------------------------------------------------- actions

export interface VisitSlot {
  id: string
  at: Date
  label: string
}

/** Stand-in visit times from the demo clock: tomorrow 10 a.m. and 2:30 p.m., the day after 9:30 a.m. */
export function visitSlots(now: Date): VisitSlot[] {
  const today = toIsoDate(now)
  const make = (offset: number, hh: number, mm: number): VisitSlot => {
    const [y, m, d] = addDays(today, offset).split('-').map(Number) as [number, number, number]
    const at = new Date(y, m - 1, d, hh, mm)
    const time = formatTimeOfDay(at.toISOString())
    const weekday = at.toLocaleDateString('en-CA', { weekday: 'long' })
    return {
      id: `${addDays(today, offset)}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
      at,
      label: offset === 1 ? t.actions.slotTomorrow(time) : t.actions.slotOnDay(weekday, time),
    }
  }
  return [make(1, 10, 0), make(1, 14, 30), make(2, 9, 30)]
}

export interface ActionGroup {
  /** The first action of the group (carries what she sees). */
  action: NurseAction
  /** Every report this group answers. */
  reportIds: string[]
}

/**
 * The log, newest first. One nurse decision answering several open reports is saved
 * as one action per report; group them back so the log shows one line.
 */
export function groupActions(actions: readonly NurseAction[], motherId: string): ActionGroup[] {
  const mine = actions.filter((a) => a.motherId === motherId).sort((a, b) => a.at.localeCompare(b.at))
  const groups: ActionGroup[] = []
  for (const a of mine) {
    const last = groups.at(-1)
    const sameDecision =
      last &&
      last.action.kind === a.kind &&
      last.action.nurseId === a.nurseId &&
      (last.action.note ?? '') === (a.note ?? '') &&
      !a.noteToMother &&
      Math.abs(new Date(a.at).getTime() - new Date(last.action.at).getTime()) < 5_000
    if (sameDecision) {
      if (a.reportId) last.reportIds.push(a.reportId)
    } else {
      groups.push({ action: a, reportIds: a.reportId ? [a.reportId] : [] })
    }
  }
  return groups.reverse()
}

/** The latest action answering a report, if any. */
export function actionForReport(actions: readonly NurseAction[], reportId: string): NurseAction | undefined {
  return actions.filter((a) => a.reportId === reportId).sort((a, b) => b.at.localeCompare(a.at))[0]
}

/** Her latest nurse action today, for the list row ("Called her 9:52 p.m."). */
export function latestActionToday(actions: readonly NurseAction[], motherId: string, today: IsoDate): NurseAction | undefined {
  return actions
    .filter((a) => a.motherId === motherId && toIsoDate(new Date(a.at)) === today)
    .sort((a, b) => b.at.localeCompare(a.at))[0]
}

// ---------------------------------------------------------------- answers against the line

/** Which of her answers met a line: the published one, or a team line for a nurse to look at. */
export type AnswerMark = 'line' | 'look' | null

/** Mark each bleeding answer against the thresholds in src/rules/bleeding.ts. */
export function bleedingMarks(answers: BleedingAnswers): { clot: AnswerMark; pad: AnswerMark; rightNow: AnswerMark } {
  const th = BLEEDING_THRESHOLDS
  const pad = answers.pad
  const padIs = (p: { fill: string; timesOnPad: readonly string[] }) => pad !== null && pad.fill === p.fill && p.timesOnPad.includes(pad.timeOnPad)
  return {
    clot: (th.heavyClots as readonly ClotSize[]).includes(answers.clot)
      ? 'line'
      : (th.nurseReview.clots as readonly ClotSize[]).includes(answers.clot)
        ? 'look'
        : null,
    pad: padIs(th.heavyPad) ? 'line' : th.nurseReview.pads.some(padIs) ? 'look' : null,
    rightNow: (th.faintOrRacing as readonly RightNow[]).includes(answers.rightNow) ? 'line' : null,
  }
}

/** Mark each headache answer: "yes" meets the PCMCH sign, "not sure" goes to a nurse. */
export function headacheMarks(answers: HeadacheAnswers): Record<keyof HeadacheAnswers, AnswerMark> {
  const yn = (v: HeadacheAnswers['worseThanUsual']): AnswerMark => (v === 'yes' ? 'line' : v === 'not-sure' ? 'look' : null)
  return {
    worseThanUsual: yn(answers.worseThanUsual),
    visionChanged: yn(answers.visionChanged),
    painRelief: answers.painRelief === 'did-not-help' ? 'line' : null,
  }
}
