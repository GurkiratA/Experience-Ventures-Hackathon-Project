import type { BirthType, DailyCheckInAnswers, IsoDate, IsoDateTime, Report, ReportKind } from '@/domain'
import { type CheckInQuestion, dailyCheckInQuestions, singleCheckFor } from '@/rules'

/**
 * The daily check-in as steps: one question per screen, in the order the rules give
 * for her birth type. An answer that needs measuring (heavier bleeding, a headache,
 * an incision change) sends her into that single check; when its report is saved she
 * comes back to the next question. Pure functions, so the flow is tested without screens.
 */
export interface CheckInDraft extends Partial<DailyCheckInAnswers> {
  /** The day this draft is for. A draft from another day is dropped. */
  date: IsoDate
  /** The demo run it belongs to (the store's seededAt). A draft from before a reset is dropped. */
  seededAt: IsoDateTime
  /** Reports of the single checks she finished during this check-in. */
  reports?: Partial<Record<ReportKind, string>>
  /** She was sent into this single check at this time; its next saved report comes back here. */
  awaiting?: { kind: ReportKind; since: IsoDateTime }
}

/** URL segment under /mother/checkin for each question ('' is the first). */
export const CHECK_IN_SEGMENT: Record<CheckInQuestion, string> = {
  feeling: '',
  bleeding: 'bleeding',
  pain: 'pain',
  incision: 'incision',
  fever: 'fever',
  rightNow: 'now',
}

export const CHECK_IN_BASE = '/mother/checkin'

export function checkInPath(question: CheckInQuestion): string {
  const seg = CHECK_IN_SEGMENT[question]
  return seg ? `${CHECK_IN_BASE}/${seg}` : CHECK_IN_BASE
}

export function emptyDraft(date: IsoDate, seededAt: IsoDateTime): CheckInDraft {
  return { date, seededAt }
}

/** Answered, and measured when the answer needs a single check. */
export function isAnswered(question: CheckInQuestion, d: CheckInDraft): boolean {
  if (d[question] === undefined) return false
  const kind = singleCheckFor(question, d)
  return !kind || Boolean(d.reports?.[kind])
}

/** The first question that still needs an answer, or undefined when every question is answered. */
export function firstOpenQuestion(birthType: BirthType, d: CheckInDraft): CheckInQuestion | undefined {
  return dailyCheckInQuestions(birthType).find((q) => !isAnswered(q, d))
}

/** A question can be shown when it is on her list and every question before it is answered. */
export function canShowQuestion(question: CheckInQuestion, birthType: BirthType, d: CheckInDraft): boolean {
  const questions = dailyCheckInQuestions(birthType)
  const at = questions.indexOf(question)
  if (at === -1) return false
  const open = firstOpenQuestion(birthType, d)
  return open === undefined || at <= questions.indexOf(open)
}

export function previousQuestion(question: CheckInQuestion, birthType: BirthType): CheckInQuestion | undefined {
  const questions = dailyCheckInQuestions(birthType)
  return questions[questions.indexOf(question) - 1]
}

/**
 * Record one answer. Changing an answer drops the single check it had sent her to,
 * so a stale report never counts towards today.
 */
export function withAnswer<Q extends CheckInQuestion>(d: CheckInDraft, question: Q, value: DailyCheckInAnswers[Q]): CheckInDraft {
  const next: CheckInDraft = { ...d, [question]: value }
  const before = singleCheckFor(question, d)
  if (before && before !== singleCheckFor(question, next) && next.reports?.[before]) {
    const reports = { ...next.reports }
    delete reports[before]
    next.reports = reports
  }
  return next
}

/** Mark that she is going into a single check now; its next saved report comes back to the check-in. */
export function awaitingCheck(d: CheckInDraft, kind: ReportKind, since: IsoDateTime): CheckInDraft {
  return { ...d, awaiting: { kind, since } }
}

/**
 * Whether a saved report is the single check this check-in sent her to. If so, the
 * draft with the report linked, and the question to go on with (undefined: all answered).
 */
export function takeReport(
  d: CheckInDraft,
  report: Pick<Report, 'id' | 'kind' | 'submittedAt'>,
  birthType: BirthType,
): { draft: CheckInDraft; next: CheckInQuestion | undefined } | null {
  if (!d.awaiting || d.awaiting.kind !== report.kind || report.submittedAt < d.awaiting.since) return null
  const draft: CheckInDraft = { ...d, reports: { ...d.reports, [report.kind]: report.id } }
  delete draft.awaiting
  return { draft, next: firstOpenQuestion(birthType, draft) }
}

/** Her answers so far, for the store. Null until the first question is answered. */
export function answersFrom(d: CheckInDraft): DailyCheckInAnswers | null {
  if (!d.feeling) return null
  const { feeling, bleeding, pain, incision, fever, rightNow } = d
  return {
    feeling,
    ...(bleeding && { bleeding }),
    ...(pain && { pain }),
    ...(incision && { incision }),
    ...(fever && { fever }),
    ...(rightNow && { rightNow }),
  }
}

/** The single-check reports to save with the check-in. */
export function reportIdsFrom(d: CheckInDraft): string[] {
  return Object.values(d.reports ?? {}).filter((id): id is string => Boolean(id))
}
