/**
 * Pure read helpers for the nurse screen: the three list groups and each row's words,
 * what happened to one mother, the next step for her, her week and history, and
 * live-change detection. No React, no clock: every "now" is passed in from the demo clock.
 */
import type {
  BleedingAnswers,
  BleedingReport,
  CheckIn,
  CircleMember,
  CircleMessage,
  ClotSize,
  HeadacheAnswers,
  IsoDate,
  IsoDateTime,
  Mother,
  RuleReason,
  NurseAction,
  NurseActionKind,
  NurseMessage,
  Report,
  RightNow,
  StatusTone,
} from '@/domain'
import { isNudge } from '@/data'
import { addDays, daysBetween, toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import {
  BLEEDING_RULES,
  BLEEDING_THRESHOLDS,
  QUEUE_RANKS,
  CHECK_IN_ROUTING,
  CHECK_IN_RULES,
  HEADACHE_RULES,
  INCISION_RULES,
  checkInPattern,
  type QueueEntry,
  type QueueReason,
} from '@/rules'
import { nurseStrings as t } from './strings'

// ---------------------------------------------------------------- when

/** "9:41 p.m." today, "Yesterday 9:40 p.m.", "3 days ago": short, for rows. */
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

// ---------------------------------------------------------------- her records

/** Her check-ins, oldest first. */
export function historyOf(checkIns: readonly CheckIn[], motherId: string): CheckIn[] {
  return checkIns.filter((c) => c.motherId === motherId).sort((a, b) => a.date.localeCompare(b.date))
}

const OUTCOME_ORDER = { 'call-911': 0, 'contact-care-team': 1, 'not-sure': 2, okay: 3 } as const

/** Her open reports (no nurse action recorded against them, outcome not okay), most urgent then newest first. */
export function openReportsOf(reports: readonly Report[], actions: readonly NurseAction[], motherId: string): Report[] {
  const answered = new Set(actions.flatMap((a) => (a.motherId === motherId && a.reportId ? [a.reportId] : [])))
  return reports
    .filter((r) => r.motherId === motherId && r.result.outcome !== 'okay' && !answered.has(r.id))
    .sort((a, b) => OUTCOME_ORDER[a.result.outcome] - OUTCOME_ORDER[b.result.outcome] || b.submittedAt.localeCompare(a.submittedAt))
}

/**
 * Reports for "what happened": every open one first, then any answered since
 * yesterday, so a report the nurse just acted on stays in view.
 */
export function reportsToShow(reports: readonly Report[], open: readonly Report[], motherId: string, today: IsoDate): Report[] {
  const openIds = new Set(open.map((r) => r.id))
  const recent = reports
    .filter((r) => r.motherId === motherId && !openIds.has(r.id) && daysBetween(toIsoDate(new Date(r.submittedAt)), today) <= 1)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  return [...open, ...recent]
}

/** The latest action answering a report, if any. */
export function actionForReport(actions: readonly NurseAction[], reportId: string): NurseAction | undefined {
  return actions.filter((a) => a.reportId === reportId).sort((a, b) => b.at.localeCompare(a.at))[0]
}

/** Her latest nurse action today. */
export function latestActionToday(actions: readonly NurseAction[], motherId: string, today: IsoDate): NurseAction | undefined {
  return actions
    .filter((a) => a.motherId === motherId && toIsoDate(new Date(a.at)) === today)
    .sort((a, b) => b.at.localeCompare(a.at))[0]
}

/** Her newest message if her nurse has not written since. */
export function unansweredOf(messages: readonly NurseMessage[], motherId: string): NurseMessage | undefined {
  const last = messages.filter((m) => m.motherId === motherId).sort((a, b) => a.at.localeCompare(b.at)).at(-1)
  return last?.from === 'mother' ? last : undefined
}

/** The name a report goes by on the nurse screen. A kind added later still reads plainly. */
export function reportKindLabel(kind: string): string {
  const known: Record<string, string> = t.report.kind
  return known[kind] ?? t.report.otherKind(kind)
}

// ---------------------------------------------------------------- the list

/** The three list groups. Mothers who are fine are counted, not listed. */
export type ListGroup = 'now' | 'today' | 'fine'

export interface NurseRow {
  entry: QueueEntry
  group: ListGroup
  /** The word beside the status dot ("Contact now", "Not fine", "Not yet"). */
  word: string
  /** Why she is on the list, six words or fewer ("Pad soaked within an hour"). */
  reason: string
  /** When the thing in `reason` happened, short form. */
  when?: string
  /** Her open reports, most urgent first. */
  openReports: Report[]
  /** Her newest message, waiting for her nurse. */
  unanswered?: NurseMessage
  /** Her nurse acted today after anything she sent: the row sits at the end of "Look today". */
  done?: NurseAction
}

export interface NurseLists {
  now: NurseRow[]
  today: NurseRow[]
  fine: NurseRow[]
}

export interface ListInput {
  queue: readonly QueueEntry[]
  checkIns: readonly CheckIn[]
  reports: readonly Report[]
  nurseActions: readonly NurseAction[]
  nurseMessages: readonly NurseMessage[]
  today: IsoDate
}

const URGENT_REASONS: readonly QueueReason[] = ['call911', 'contactCareTeam']
const LOOK_REASONS: readonly QueueReason[] = ['lowRun', 'notFineToday', 'reportNotSure', 'quiet', 'notSureToday']

/**
 * Split the urgency-sorted queue into the three groups, keeping queue order:
 * - Needs you now: a report that met a "contact now" or "call 911" line, not yet acted on.
 * - Look today: low run, not fine or not sure today, a report to look at, gone quiet, or a
 *   message waiting for her nurse. Mothers her nurse already acted on today follow, last.
 * - Fine: everyone else, counted.
 */
export function buildLists(input: ListInput): NurseLists {
  const lists: NurseLists = { now: [], today: [], fine: [] }
  const done: NurseRow[] = []
  for (const entry of input.queue) {
    const row = rowFor(entry, input)
    if (row.group === 'today' && row.done) done.push(row)
    else lists[row.group].push(row)
  }
  lists.today.push(...done)
  // An urgent check-in ranks by its own outcome among the reports: call 911 first. The sort is stable.
  lists.now.sort((a, b) => a.entry.rank - b.entry.rank)
  return lists
}

const CHECK_IN_RULE_OUTCOME = new Map<string, string>(Object.values(CHECK_IN_RULES).map((r) => [r.ruleId, r.outcome]))

/** The reasons in a check-in's result that came from her check-in answers, not from a single check folded in. */
export function checkInOwnReasons(checkIn: CheckIn): RuleReason[] {
  return (checkIn.result?.reasons ?? []).filter((r) => CHECK_IN_RULE_OUTCOME.has(r.ruleId))
}

/**
 * Today's check-in when its own answers met a "contact now" or "call 911" line (fever,
 * chest pain, very sad...) and her nurse has not acted since she answered. A single
 * check folded into it ranks through its report instead.
 */
export function urgentCheckIn(today: CheckIn | undefined, latestAction: NurseAction | undefined): { checkIn: CheckIn; outcome: 'call-911' | 'contact-care-team' } | undefined {
  if (!today?.answeredAt) return undefined
  if (latestAction && latestAction.at >= today.answeredAt) return undefined
  const outcomes = checkInOwnReasons(today).map((r) => CHECK_IN_RULE_OUTCOME.get(r.ruleId))
  if (outcomes.includes('call-911')) return { checkIn: today, outcome: 'call-911' }
  if (outcomes.includes('contact-care-team')) return { checkIn: today, outcome: 'contact-care-team' }
  return undefined
}

/** One row: its group, the word beside the dot and the one reason. */
export function rowFor(entry: QueueEntry, input: Omit<ListInput, 'queue'>): NurseRow {
  const id = entry.mother.id
  const openReports = openReportsOf(input.reports, input.nurseActions, id)
  const unanswered = unansweredOf(input.nurseMessages, id)
  const action = latestActionToday(input.nurseActions, id, input.today)
  const heardAt = [entry.today?.answeredAt, unanswered?.at].filter((x): x is string => !!x).sort().at(-1)
  const done = action && openReports.length === 0 && (!heardAt || action.at > heardAt) ? action : undefined
  const reasons = entry.reasons
  const word = rowWord(entry)
  const history = historyOf(input.checkIns, id)

  if (reasons.some((r) => URGENT_REASONS.includes(r)) && entry.openReport) {
    return { entry, group: 'now', word, reason: reportReason(entry.openReport), when: shortWhen(entry.openReport.submittedAt, input.today), openReports, unanswered }
  }
  const urgent = urgentCheckIn(entry.today, action)
  if (urgent) {
    const reason: QueueReason = urgent.outcome === 'call-911' ? 'call911' : 'contactCareTeam'
    const ranked: QueueEntry = { ...entry, tone: 'urgent', rank: QUEUE_RANKS[reason], reasons: [reason, ...reasons.filter((r) => r !== reason)] }
    return {
      entry: ranked,
      group: 'now',
      word: urgent.outcome === 'call-911' ? t.word.call911 : t.word.contactNow,
      reason: checkInReason(urgent.checkIn),
      when: shortWhen(urgent.checkIn.answeredAt!, input.today),
      openReports,
      unanswered,
    }
  }
  if (done) {
    return { entry, group: 'today', word, reason: t.row.done(t.done[done.kind], formatTimeOfDay(done.at)), openReports, unanswered, done }
  }
  const look = reasons.find((r) => LOOK_REASONS.includes(r))
  if (look) {
    const { reason, when } = lookReason(look, entry, history, openReports, input.today)
    return { entry, group: 'today', word, reason, when, openReports, unanswered }
  }
  if (unanswered) {
    return { entry, group: 'today', word, reason: t.row.asked, when: shortWhen(unanswered.at, input.today), openReports, unanswered }
  }
  if (!reasons.includes('noCheckInToday')) {
    return { entry, group: 'fine', word, reason: t.row.fineToday, when: entry.today?.answeredAt ? shortWhen(entry.today.answeredAt, input.today) : undefined, openReports, unanswered }
  }
  // Not checked in yet today: say when she was last heard from, or that she is new.
  const last = [...history].reverse().find((c) => c.answeredAt)
  if (last?.answeredAt) {
    return { entry, group: 'fine', word, reason: t.row.last(t.checkIn[last.status]), when: shortWhen(last.answeredAt, input.today), openReports, unanswered }
  }
  const isNew = entry.mother.setUpAt !== undefined && toIsoDate(new Date(entry.mother.setUpAt)) === input.today
  return { entry, group: 'fine', word, reason: isNew ? t.row.setUpToday : t.row.noCheckInYet, openReports, unanswered }
}

function lookReason(reason: QueueReason, entry: QueueEntry, history: readonly CheckIn[], open: readonly Report[], today: IsoDate) {
  switch (reason) {
    case 'lowRun':
      return { reason: t.row.lowRun(checkInPattern(history).lowRun) }
    case 'quiet':
      return { reason: t.row.quiet(checkInPattern(history).missedRun) }
    case 'reportNotSure': {
      const report = open.find((r) => r.result.outcome === 'not-sure') ?? entry.openReport
      return report ? { reason: reportReason(report), when: shortWhen(report.submittedAt, today) } : { reason: t.row.todaysCheckIn }
    }
    default:
      return { reason: t.row.todaysCheckIn, when: entry.today?.answeredAt ? shortWhen(entry.today.answeredAt, today) : undefined }
  }
}

/**
 * The word beside a row's dot. Check-in words where the dot comes from her check-in
 * ("Not fine"), the outcome she was shown where it comes from a report. Today's open
 * check-in is "Not yet", not "Missed", unless she has gone quiet.
 */
export function rowWord(entry: Pick<QueueEntry, 'tone' | 'openReport' | 'flags'>): string {
  if (entry.tone === 'urgent') return entry.openReport?.result.outcome === 'call-911' ? t.word.call911 : t.word.contactNow
  if (entry.tone === 'missed' && !entry.flags.includes('quiet')) return t.word.notYet
  return t.word[entry.tone]
}

/** Six words or fewer for a report: the published or team line her answers met. */
const RULE_REASONS: Record<string, string> = {
  [BLEEDING_RULES.faintOrRacingWithHeavyBleeding.ruleId]: 'Heavy bleeding, feeling faint',
  [BLEEDING_RULES.padSoakedWithinAnHour.ruleId]: 'Pad soaked within an hour',
  [BLEEDING_RULES.clotLargerThanEgg.ruleId]: 'Clot egg-sized or bigger',
  [BLEEDING_RULES.faintOrRacing.ruleId]: 'Fainted or heart racing',
  [BLEEDING_RULES.clotForNurseReview.ruleId]: 'Loonie-sized clot',
  [BLEEDING_RULES.padForNurseReview.ruleId]: 'Pad filling fast',
  [HEADACHE_RULES.worseThanUsual.ruleId]: 'Sudden or very bad headache',
  [HEADACHE_RULES.visionChanged.ruleId]: 'Sudden change in vision',
  [HEADACHE_RULES.painReliefDidNotHelp.ruleId]: 'Headache not eased by medicine',
  [HEADACHE_RULES.notSure.ruleId]: 'Unsure about headache signs',
  [INCISION_RULES.redSwollenOrWarm.ruleId]: 'Incision red, swollen or warm',
  [INCISION_RULES.leakingOrOpening.ruleId]: 'Incision leaking or opening',
  [INCISION_RULES.painWorse.ruleId]: 'Pain getting worse',
  [INCISION_RULES.notSure.ruleId]: 'Unsure about incision signs',
  [CHECK_IN_RULES.feelUnsafe.ruleId]: 'Feels unsafe right now',
  [CHECK_IN_RULES.chestPain.ruleId]: 'Chest pain or pressure',
  [CHECK_IN_RULES.hardToBreathe.ruleId]: 'Hard to breathe',
  [CHECK_IN_RULES.thoughtsOfHarm.ruleId]: 'Thoughts of harm',
  [CHECK_IN_RULES.verySadOrAnxious.ruleId]: 'Very sad or anxious',
  [CHECK_IN_RULES.strongBellyPain.ruleId]: 'Strong or worsening belly pain',
  [CHECK_IN_RULES.fever.ruleId]: 'Fever 38°C or higher',
  [CHECK_IN_RULES.chillsOrUnwell.ruleId]: 'Chills or very unwell',
  [CHECK_IN_RULES.lowOrWorried.ruleId]: 'Low or worried',
  [CHECK_IN_RULES.feverNotSure.ruleId]: 'Not sure about a fever',
  [CHECK_IN_RULES.checkNotFinished.ruleId]: 'Check not finished',
}

/** The row reason for a check-in: the most urgent line her own answers met, or "Today's check-in". */
export function checkInReason(checkIn: CheckIn): string {
  return checkInOwnReasons(checkIn).map((r) => RULE_REASONS[r.ruleId]).find(Boolean) ?? t.row.todaysCheckIn
}

/**
 * The row reason for a report. The most urgent rule her answers met, in six words or
 * fewer. A report of a kind or rule this screen does not know reads "<Kind> check: <outcome>".
 */
export function reportReason(report: Report): string {
  const known = report.result.reasons.map((r) => RULE_REASONS[r.ruleId]).find(Boolean)
  return known ?? t.row.reportFallback(reportKindLabel(report.kind), t.outcomeShort[report.result.outcome])
}

// ---------------------------------------------------------------- the next step

/** What the nurse can do from her view, in the order the buttons read. */
export type StepKind = 'call' | 'message' | 'nudge' | 'visit' | 'send-in'

export const STEP_ACTION: Record<StepKind, NurseActionKind> = {
  call: 'called',
  message: 'messaged',
  nudge: 'nudged-circle',
  visit: 'booked-visit',
  'send-in': 'sent-in',
}

export interface NextStep {
  /** The one recommended step. Null when nothing is open. */
  primary: StepKind | null
  /** At most two more. */
  secondary: StepKind[]
}

/**
 * A fixed mapping from what happened to the one recommended step:
 * contact now or call 911 → call her; gone quiet → nudge her circle, or call her once her
 * circle has already been texted during this quiet run (nudging stays a second choice);
 * a low run → message her, with nudging her circle offered next when she lets her nurse text someone;
 * anything else on the list (not sure, not fine, a question) → message her.
 * Nothing open → no step. `circleTexted` comes from `quietRunNudges`; `canNudge`: someone in her
 * circle can be texted by her nurse.
 */
export function nextStepFor(
  row: Pick<NurseRow, 'group' | 'entry' | 'openReports' | 'done'>,
  circleTexted = false,
  canNudge = false,
): NextStep {
  if (row.group === 'now') return { primary: 'call', secondary: ['send-in', 'visit'] }
  if (row.group === 'fine' || row.done) return { primary: null, secondary: ['message', 'call'] }
  if (row.entry.reasons.includes('quiet') && row.openReports.length === 0) {
    return circleTexted ? { primary: 'call', secondary: ['nudge', 'message'] } : { primary: 'nudge', secondary: ['call', 'message'] }
  }
  if (canNudge && row.entry.flags.includes('low-run') && row.openReports.length === 0) {
    return { primary: 'message', secondary: ['nudge', 'call'] }
  }
  return { primary: 'message', secondary: ['call', 'visit'] }
}

/**
 * Texts to her circle (automatic or from her nurse) since her current run of missed
 * check-ins began. Empty when she has not gone quiet. Carries no health details.
 */
export function quietRunNudges(
  entry: Pick<QueueEntry, 'mother' | 'flags'>,
  checkIns: readonly CheckIn[],
  messages: readonly CircleMessage[],
  today: IsoDate,
): CircleMessage[] {
  if (!entry.flags.includes('quiet')) return []
  const id = entry.mother.id
  const since = addDays(today, -checkInPattern(historyOf(checkIns, id)).missedRun)
  return messages.filter((m) => m.motherId === id && isNudge(m) && toIsoDate(new Date(m.at)) >= since)
}

// ---------------------------------------------------------------- what happened

export type HappenedItem =
  | { kind: 'report'; key: string; report: Report; open: boolean }
  | { kind: 'message'; key: string; message: NurseMessage }
  | { kind: 'low-run'; key: string; checkIns: CheckIn[] }
  | {
      kind: 'quiet'
      key: string
      days: number
      lastAnswered?: CheckIn
      /** Names of people texted during this quiet run. */
      texted: string[]
      /** Names of people who tapped "I've checked on her" on one of those texts. */
      checked: string[]
    }
  | { kind: 'check-in'; key: string; checkIn: CheckIn }
  | { kind: 'nothing'; key: string; lastAnswered?: CheckIn }

export interface HappenedInput {
  row: Pick<NurseRow, 'entry' | 'openReports' | 'unanswered'>
  checkIns: readonly CheckIn[]
  reports: readonly Report[]
  messages: readonly CircleMessage[]
  circle: readonly CircleMember[]
  today: IsoDate
}

/** At most this many things in "what happened", most urgent first. */
export const HAPPENED_MAX = 3

/**
 * What she reported, in the order the nurse needs it: open reports, a question waiting,
 * a low run, gone quiet, today's check-in; reports answered since yesterday fill the rest.
 * With nothing at all, one "nothing new" item with her last check-in.
 */
export function whatHappened({ row, checkIns, reports, messages, circle, today }: HappenedInput): HappenedItem[] {
  const { entry, openReports, unanswered } = row
  const id = entry.mother.id
  const history = historyOf(checkIns, id)
  const lastAnswered = [...history].reverse().find((c) => c.answeredAt)
  const items: HappenedItem[] = openReports.map((report) => ({ kind: 'report' as const, key: report.id, report, open: true }))
  if (unanswered) items.push({ kind: 'message', key: unanswered.id, message: unanswered })
  const lowRun = entry.flags.includes('low-run') ? lowRunCheckIns(history) : []
  if (lowRun.length > 0) items.push({ kind: 'low-run', key: 'low-run', checkIns: lowRun })
  if (entry.flags.includes('quiet')) {
    const days = checkInPattern(history).missedRun
    const nudges = quietRunNudges(entry, checkIns, messages, today)
    const namesOf = (list: readonly CircleMessage[]) => {
      const ids = new Set(list.map((m) => m.memberId))
      return circle.filter((c) => ids.has(c.id)).map((c) => c.name)
    }
    items.push({ kind: 'quiet', key: 'quiet', days, lastAnswered, texted: namesOf(nudges), checked: namesOf(nudges.filter((m) => m.acknowledgedAt)) })
  }
  // Today's check-in: always when she answered the guided questions (her answers show as icons),
  // else when it was low and not already in the low run. First when its own answers met an urgent line.
  const t0 = entry.today
  const todayLow = t0 && (t0.status === 'not-fine' || t0.status === 'not-sure')
  if (t0?.answeredAt && (t0.answers || (todayLow && !lowRun.some((c) => c.id === t0.id)))) {
    const item: HappenedItem = { kind: 'check-in', key: 'check-in', checkIn: t0 }
    if (urgentCheckIn(t0, undefined)) items.unshift(item)
    else items.push(item)
  }
  for (const report of reportsToShow(reports, openReports, id, today)) {
    if (!items.some((i) => i.key === report.id)) items.push({ kind: 'report', key: report.id, report, open: false })
  }
  if (items.length === 0) items.push({ kind: 'nothing', key: 'nothing', lastAnswered })
  return items.slice(0, HAPPENED_MAX)
}

/** The check-ins in her current low run, oldest first (missed days skipped, as the rule does). */
export function lowRunCheckIns(history: readonly CheckIn[]): CheckIn[] {
  const { lowRun } = checkInPattern(history)
  if (lowRun === 0) return []
  return [...history]
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((c) => c.status !== 'missed')
    .slice(-lowRun)
}

/** The routing lines behind a pattern flag ("Why this is flagged"). */
export const PATTERN_RULES = {
  lowRun: CHECK_IN_ROUTING.lowInARowToNote,
  quiet: CHECK_IN_ROUTING.missedInARowToNudge,
  sourceId: CHECK_IN_ROUTING.sourceId,
} as const

// ---------------------------------------------------------------- her week

export function toneOfCheckIn(status: CheckIn['status']): StatusTone {
  switch (status) {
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

/** The last 7 days for her week: a tone per day, or null before she was home and for today not yet answered. */
export function lastSevenDays(mother: Mother, history: readonly CheckIn[], today: IsoDate): { date: IsoDate; day: number; tone: StatusTone | null }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6)
    const day = daysBetween(mother.birthDate, date)
    if (date < mother.dischargeDate || day < 0) return { date, day, tone: null }
    const c = history.find((h) => h.date === date)
    if (!c) return { date, day, tone: date === today ? null : 'missed' }
    return { date, day, tone: toneOfCheckIn(c.status) }
  })
}

// ---------------------------------------------------------------- her circle

export interface CircleRow {
  member: CircleMember
  /** Her nurse may text this person. */
  canNudge: boolean
  /** The newest nudge to this person, if any. */
  latest?: CircleMessage
}

/** Who is in her circle, whether her nurse may text them, and their newest nudge. No health details. */
export function circleRows(members: readonly CircleMember[], messages: readonly CircleMessage[], motherId: string): CircleRow[] {
  return members
    .filter((m) => m.motherId === motherId)
    .map((member) => ({
      member,
      canNudge: member.consent.canBeAskedToHelp,
      latest: messages
        .filter((m) => m.memberId === member.id && isNudge(m))
        .sort((a, b) => b.at.localeCompare(a.at))[0],
    }))
}

// ---------------------------------------------------------------- live changes

/** What about a row matters for "something changed": its group, reasons, open reports, today's answer and messages. */
export function rowSignature(row: NurseRow): string {
  const { entry } = row
  return [
    row.group,
    entry.reasons.join(','),
    row.openReports.map((r) => r.id).join(','),
    entry.today?.status ?? '-',
    entry.today?.answeredAt ?? '-',
    row.unanswered?.id ?? '-',
    row.done?.id ?? '-',
  ].join('|')
}

export interface RowChange {
  motherId: string
  name: string
  /** 1-based place among listed rows after the change; null when she moved to the fine count. */
  position: number | null
  what: string
  /** She was not on the list before (just set up). */
  added: boolean
}

export interface RowState {
  signature: string
  listed: boolean
}

/** What the change detector remembers about each row. */
export function rowStates(rows: readonly NurseRow[]): Map<string, RowState> {
  return new Map(rows.map((r) => [r.entry.mother.id, { signature: rowSignature(r), listed: r.group !== 'fine' }]))
}

/**
 * Rows whose signature changed since the last look. A fine mother who stays fine is
 * not a change; a mother who was not there before (just set up) is.
 */
export function changedRows(before: ReadonlyMap<string, RowState>, after: readonly NurseRow[]): RowChange[] {
  const listed = after.filter((a) => a.group !== 'fine')
  return after.flatMap((row) => {
    const id = row.entry.mother.id
    const prev = before.get(id)
    const signature = rowSignature(row)
    if (prev?.signature === signature) return []
    const index = listed.findIndex((l) => l.entry.mother.id === id)
    if (prev && index < 0 && !prev.listed) return []
    return [{ motherId: id, name: row.entry.mother.name, position: index < 0 ? null : index + 1, what: row.reason, added: !prev }]
  })
}

/** One polite sentence per change for screen readers. */
export function announcementFor(changes: readonly RowChange[]): string {
  return changes
    .map((c) => (c.added ? t.announce.added(c.name) : c.position === null ? t.announce.toFine(c.name) : t.announce.moved(c.name, c.what, c.position)))
    .join(' ')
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
export function historySinceBirth(mother: Mother, today: IsoDate, checkIns: readonly CheckIn[], reports: readonly Report[]): HistoryCell[][] {
  const lastDay = Math.max(1, daysBetween(mother.birthDate, today))
  const cells: HistoryCell[] = []
  for (let day = 1; day <= lastDay; day++) {
    const date = addDays(mother.birthDate, day)
    const checkIn = checkIns.find((c) => c.motherId === mother.id && c.date === date)
    const dayReports = reports
      .filter((r) => r.motherId === mother.id && toIsoDate(new Date(r.submittedAt)) === date)
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
    const isToday = date === today
    const state: HistoryState = checkIn ? 'check-in' : date < mother.dischargeDate ? 'hospital' : isToday ? 'open-today' : 'no-record'
    cells.push({ day, date, state, checkIn, reports: dayReports, isToday })
  }
  const weeks: HistoryCell[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** Screen-reader words for one day ("Day 5: Not sure. Headache check: Not sure."). */
export function historyCellLabel(cell: HistoryCell): string {
  const parts: string[] = []
  if (cell.state === 'hospital') parts.push(t.history.hospital)
  if (cell.state === 'open-today') parts.push(t.history.openToday)
  if (cell.state === 'no-record') parts.push(t.history.noRecord)
  if (cell.checkIn) parts.push(t.checkIn[cell.checkIn.status])
  for (const r of cell.reports) parts.push(t.history.report(reportKindLabel(r.kind), t.outcomeShort[r.result.outcome]))
  return t.history.cell(cell.day, parts.join('. '))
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
      label: offset === 1 ? t.step.slotTomorrow(time) : t.step.slotOnDay(weekday, time),
    }
  }
  return [make(1, 10, 0), make(1, 14, 30), make(2, 9, 30)]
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

/**
 * Which bleeding rows to show: only what she measured. A report with a measurement shows
 * the one thing she checked (her clot or her pad); an older report without one shows only
 * the rows with a real answer, and "no clot" only when there is nothing else to show.
 */
export function bleedingRows(report: Pick<BleedingReport, 'answers' | 'measurement'>): { showPad: boolean; showClot: boolean } {
  const { answers, measurement } = report
  if (measurement) return { showPad: measurement.checked === 'pad' && answers.pad !== null, showClot: measurement.checked === 'clot' }
  const showPad = answers.pad !== null
  return { showPad, showClot: answers.clot !== 'none' || (!showPad && answers.rightNow === 'neither') }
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
