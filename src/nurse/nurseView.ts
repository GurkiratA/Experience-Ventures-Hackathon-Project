/**
 * Pure read helpers for the nurse screen: the three list groups and each row's words,
 * one mother's areas right now, what has been going on, the next step for her, her days,
 * and live-change detection. No React, no clock: every "now" is passed in from the demo clock.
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
  RuleOutcome,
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

/** All her reports, newest first, for "Her days". */
export function recentReportsOf(reports: readonly Report[], motherId: string): Report[] {
  return reports.filter((r) => r.motherId === motherId).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
}

/** Her reports sent on one day, oldest first. */
export function reportsOn(reports: readonly Report[], motherId: string, date: IsoDate): Report[] {
  return reports
    .filter((r) => r.motherId === motherId && toIsoDate(new Date(r.submittedAt)) === date)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
}

/** "Texted Sam" for a nudge, "Called her: No answer" for the rest: what a nurse did, in her words. */
export function actionWords(action: Pick<NurseAction, 'kind' | 'note'>): string {
  if (action.kind === 'nudged-circle') return action.note ? t.step.texted(action.note) : t.done['nudged-circle']
  return action.note ? `${t.done[action.kind]}: ${action.note}` : t.done[action.kind]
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

const CHECK_IN_RULE_OUTCOME = new Map<string, RuleOutcome>(Object.values(CHECK_IN_RULES).map((r) => [r.ruleId, r.outcome]))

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
    // Six words or fewer: "Texted Sam", "Called her", not the visit's full slot.
    const reason = done.kind === 'nudged-circle' ? actionWords(done) : t.done[done.kind]
    return { entry, group: 'today', word, reason, openReports, unanswered, done }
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
 * A fixed mapping from what happened to the one recommended step (team draft, not from the
 * published sheet; it only orders buttons, it never changes an outcome):
 * contact now or call 911 → call her; gone quiet → ask her circle, or call her once her
 * circle has already been texted during this quiet run (asking stays a second choice);
 * a low run she lets her nurse text someone about → ask that person to check on her;
 * anything else on the list (not sure, not fine, a question) → message her, with asking her
 * circle offered next when she allows it. Nothing open → no step. `circleTexted` comes from
 * `quietRunNudges`; `canNudge`: someone in her circle can be texted by her nurse.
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
    return { primary: 'nudge', secondary: ['message', 'call'] }
  }
  return { primary: 'message', secondary: ['call', canNudge ? 'nudge' : 'visit'] }
}

/**
 * Her nurse's latest text to her circle and who has checked on her since:
 * "Texted Sam, 9:39 a.m.", then "Sam checked on her, 9:45 a.m.". Names only, no health details.
 */
export function nudgeStatus(
  action: Pick<NurseAction, 'kind' | 'at' | 'note' | 'motherId'>,
  messages: readonly CircleMessage[],
  circle: readonly CircleMember[],
): { texted: string; checked: { name: string; at: IsoDateTime }[] } | undefined {
  if (action.kind !== 'nudged-circle') return undefined
  const sent = messages.filter((m) => m.motherId === action.motherId && m.reason === 'nurse-nudge' && m.at >= action.at)
  const nameOf = (id: string) => circle.find((c) => c.id === id)?.name ?? id
  const texted = action.note ?? sent.map((m) => nameOf(m.memberId)).join(', ')
  const checked = sent.flatMap((m) => (m.acknowledgedAt ? [{ name: nameOf(m.memberId), at: m.acknowledgedAt }] : []))
  return { texted, checked }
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
  | { kind: 'report'; key: string; report: Report }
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

export interface HappenedInput {
  row: Pick<NurseRow, 'entry' | 'openReports' | 'unanswered'>
  checkIns: readonly CheckIn[]
  messages: readonly CircleMessage[]
  circle: readonly CircleMember[]
  today: IsoDate
}

/**
 * What has been going on, in the order the nurse needs it, each thing as one line: an urgent
 * check-in, open reports, a question waiting, a low run, gone quiet. Nothing is cut: every line
 * is short, and the detail of each day is in "Her days". Today's answers are in "Right now",
 * so a low check-in on its own adds no line here. Empty when nothing is going on.
 */
export function whatHappened({ row, checkIns, messages, circle, today }: HappenedInput): HappenedItem[] {
  const { entry, openReports, unanswered } = row
  const id = entry.mother.id
  const history = historyOf(checkIns, id)
  const lastAnswered = [...history].reverse().find((c) => c.answeredAt)
  const items: HappenedItem[] = openReports.map((report) => ({ kind: 'report' as const, key: report.id, report }))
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
  // Today's check-in, first, when its own answers met an urgent line.
  const urgent = urgentCheckIn(entry.today, undefined)
  if (urgent) items.unshift({ kind: 'check-in', key: 'check-in', checkIn: urgent.checkIn })
  return items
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

// ---------------------------------------------------------------- right now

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

/** Her areas in "Right now", in the order she is asked about them. */
export const AREAS = ['mood', 'bleeding', 'pain', 'incision', 'fever', 'right-now'] as const
export type Area = (typeof AREAS)[number]
export type AreaLevel = 'okay' | 'watch' | 'needs-you'
export interface AreaStatus {
  area: Area
  level: AreaLevel
}

/** The shared status dots: red ("urgent") only where a rule returned contact now or call 911. */
export const AREA_TONE: Record<AreaLevel, StatusTone> = { okay: 'okay', watch: 'not-sure', 'needs-you': 'urgent' }

/*
 * TEAM DRAFT, not from the published warning-sign sheet: how her answers and reports are grouped
 * into areas for "Right now". It only regroups what she answered and what the rules already
 * returned; it never changes an outcome, the list or her phone.
 * - Needs you: a rule returned contact now or call 911 for that area.
 * - Watch: a rule returned not sure, or she gave anything but the everyday answer (low or worried,
 *   heavier bleeding, new pain, incision looks off, fever not "no"), or her mood has a low run.
 * - Okay: otherwise. A single check (bleeding, headache, incision) decides its area over her answer.
 */
const RULE_AREA: Record<string, Area> = {
  [CHECK_IN_RULES.verySadOrAnxious.ruleId]: 'mood',
  [CHECK_IN_RULES.lowOrWorried.ruleId]: 'mood',
  [CHECK_IN_RULES.strongBellyPain.ruleId]: 'pain',
  [CHECK_IN_RULES.fever.ruleId]: 'fever',
  [CHECK_IN_RULES.chillsOrUnwell.ruleId]: 'fever',
  [CHECK_IN_RULES.feverNotSure.ruleId]: 'fever',
  [CHECK_IN_RULES.feelUnsafe.ruleId]: 'right-now',
  [CHECK_IN_RULES.chestPain.ruleId]: 'right-now',
  [CHECK_IN_RULES.hardToBreathe.ruleId]: 'right-now',
  [CHECK_IN_RULES.thoughtsOfHarm.ruleId]: 'right-now',
}
const REPORT_AREA: Record<string, Area> = { bleeding: 'bleeding', headache: 'pain', incision: 'incision' }
const LEVEL_RANK: Record<AreaLevel, number> = { okay: 0, watch: 1, 'needs-you': 2 }
const levelOf = (outcome: RuleOutcome): AreaLevel => (outcome === 'okay' ? 'okay' : outcome === 'not-sure' ? 'watch' : 'needs-you')

/**
 * "Right now": each area she was asked about (or sent a check for) as okay, watch or needs you,
 * from one check-in's answers and the reports given with it. Empty when there is nothing to show.
 */
export function areasFor({ checkIn, reports, lowRun }: { checkIn?: CheckIn; reports: readonly Report[]; lowRun: boolean }): AreaStatus[] {
  const levels = new Map<Area, AreaLevel>()
  const raise = (area: Area, level: AreaLevel) => {
    const now = levels.get(area)
    if (!now || LEVEL_RANK[level] > LEVEL_RANK[now]) levels.set(area, level)
  }
  const checked = new Set(reports.map((r) => REPORT_AREA[r.kind]).filter(Boolean))
  for (const r of reports) {
    const area = REPORT_AREA[r.kind]
    if (area) raise(area, levelOf(r.result.outcome))
  }
  const a = checkIn?.answers
  if (a) {
    const answer = (area: Area, everyday: boolean) => !checked.has(area) && raise(area, everyday ? 'okay' : 'watch')
    answer('mood', a.feeling === 'good')
    if (a.bleeding) answer('bleeding', a.bleeding !== 'heavier')
    if (a.pain) answer('pain', a.pain === 'none')
    if (a.incision) answer('incision', a.incision === 'fine')
    if (a.fever) answer('fever', a.fever === 'no')
    if (a.rightNow && a.rightNow !== 'none') raise('right-now', 'needs-you')
  }
  for (const r of checkIn ? checkInOwnReasons(checkIn) : []) {
    const area = RULE_AREA[r.ruleId]
    const outcome = CHECK_IN_RULE_OUTCOME.get(r.ruleId)
    if (area && outcome) raise(area, levelOf(outcome))
  }
  if (lowRun) raise('mood', 'watch')
  return AREAS.flatMap((area) => {
    const level = levels.get(area)
    return level ? [{ area, level }] : []
  })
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

// ---------------------------------------------------------------- her days

export type HistoryState = 'hospital' | 'check-in' | 'open-today' | 'no-record'

export interface HistoryCell {
  day: number
  date: IsoDate
  state: HistoryState
  checkIn?: CheckIn
  reports: Report[]
  isToday: boolean
}

/** Days in one strip of "Her days": a week. */
export const STRIP_DAYS = 7

/** One of her days: her check-in, her reports, and whether she was home yet. */
export function dayCell(mother: Mother, date: IsoDate, today: IsoDate, checkIns: readonly CheckIn[], reports: readonly Report[]): HistoryCell {
  const checkIn = checkIns.find((c) => c.motherId === mother.id && c.date === date)
  const isToday = date === today
  const state: HistoryState = checkIn ? 'check-in' : date < mother.dischargeDate ? 'hospital' : isToday ? 'open-today' : 'no-record'
  return { day: daysBetween(mother.birthDate, date), date, state, checkIn, reports: reportsOn(reports, mother.id, date), isToday }
}

/**
 * One week of her days, oldest first: `page` 0 ends today, page 1 is the week before, and so on.
 * Days before day 1 are left out, so her first week can be shorter.
 */
export function daysStrip(mother: Mother, today: IsoDate, checkIns: readonly CheckIn[], reports: readonly Report[], page = 0): HistoryCell[] {
  const end = addDays(today, -STRIP_DAYS * page)
  return Array.from({ length: STRIP_DAYS }, (_, i) => addDays(end, i - (STRIP_DAYS - 1)))
    .filter((date) => daysBetween(mother.birthDate, date) >= 1)
    .map((date) => dayCell(mother, date, today, checkIns, reports))
}

/** How many weeks back "Earlier" can go: the oldest page still holds day 1. */
export function lastPage(mother: Mother, today: IsoDate): number {
  return Math.max(0, Math.floor((daysBetween(mother.birthDate, today) - 1) / STRIP_DAYS))
}

/** The page whose strip shows `date`. */
export function pageOf(date: IsoDate, today: IsoDate): number {
  return Math.max(0, Math.floor(daysBetween(date, today) / STRIP_DAYS))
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
