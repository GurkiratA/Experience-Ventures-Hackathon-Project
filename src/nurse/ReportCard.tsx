import type { LucideIcon } from 'lucide-react'
import { Bandage, Check, ChevronRight, ClipboardList, Droplet, Phone, Siren, Smile, Thermometer, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CheckIn, DailyCheckInAnswers, Nurse, NurseAction, Report, RuleReason } from '@/domain'
import { formatTimeOfDay } from '@/lib/format'
import { SOURCES, sourceById, toneForOutcome } from '@/rules'
import { ClotSizeGlyph, StatusChip, cx, padFillIcons, painReliefIcons, rightNowIcons, strings, timeOnPadIcons, yesNoNotSureIcons } from '@/ui'
import { BleedingPhotoSlot } from './BleedingPhotoSlot'
import { reportIcon } from './reportIcon'
import { type AnswerMark, actionForReport, bleedingMarks, bleedingRows, checkInOwnReasons, headacheMarks, reportKindLabel, toneOfCheckIn } from './nurseView'
import { nurseStrings as t } from './strings'

/**
 * The detail of one report or one check-in, as "Her days" shows it for the day picked: what she
 * answered, in a few plain lines with icons, the measured photo for a bleeding report, her call tap,
 * and the rule and its source behind "Why this is flagged", closed.
 */

const h = t.happened

/** One report in full. The time only: the day it belongs to is already picked. */
export function ReportDetail({ report, actions, nurses }: { report: Report; actions: readonly NurseAction[]; nurses: readonly Nurse[] }) {
  const outcome = report.result.outcome
  const answeredBy = actionForReport(actions, report.id)
  const who = answeredBy ? t.nurseName(nurses.find((n) => n.id === answeredBy.nurseId)?.name ?? answeredBy.nurseId) : ''
  return (
    <>
      <Title icon={reportIcon(report.kind)} title={reportKindLabel(report.kind)} when={formatTimeOfDay(report.submittedAt)}>
        <StatusChip tone={toneForOutcome(outcome)} label={strings.outcome[outcome]} size="sm" className="text-small font-semibold" />
      </Title>
      <Lines>
        <ReportLines report={report} />
      </Lines>
      {/* The photo feature's measured-photo block, unchanged, for bleeding reports. */}
      {report.kind === 'bleeding' && <BleedingPhotoSlot report={report} />}
      {(report.callTappedAt || answeredBy) && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 pl-8 text-small">
          {report.callTappedAt && (
            <span className="inline-flex items-center gap-1.5">
              <Phone aria-hidden="true" size={14} className="shrink-0" />
              {h.callTapped(formatTimeOfDay(report.callTappedAt))}
            </span>
          )}
          {answeredBy && (
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Check aria-hidden="true" size={14} className="shrink-0" />
              {t.step.doneLine(t.done[answeredBy.kind], who, formatTimeOfDay(answeredBy.at))}
            </span>
          )}
        </p>
      )}
      {report.result.reasons.length > 0 && (
        <Why>
          <ReasonList reasons={report.result.reasons} />
        </Why>
      )}
    </>
  )
}

/** The rules met and where each comes from, for "Why this is flagged". */
function ReasonList({ reasons }: { reasons: readonly RuleReason[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {reasons.map((reason) => {
        const source = sourceById(reason.sourceId)
        const published = reason.sourceId === SOURCES.pcmchPatientSheet.id
        return (
          <li key={reason.ruleId} className="flex flex-col gap-1">
            <blockquote className="border-l-[3px] border-plum pl-3 font-semibold">{reason.text}</blockquote>
            {source && (
              <p className="pl-[15px] text-muted">
                <span className={cx('font-semibold', published && 'text-ink')}>{published ? h.published : h.teamRule}</span>
                {' · '}
                <span className="sr-only">{h.source}: </span>
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noreferrer" className="text-muted underline underline-offset-2">
                    {source.publisher}, {source.date}
                    <span className="sr-only"> {h.newTab}</span>
                  </a>
                ) : (
                  `${source.publisher}, ${source.date}`
                )}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** The question icons of her daily check-in, in the order she is asked. */
const QUESTION_ICONS: { [Q in keyof DailyCheckInAnswers]-?: LucideIcon } = {
  feeling: Smile,
  bleeding: Droplet,
  pain: Zap,
  incision: Bandage,
  fever: Thermometer,
  rightNow: Siren,
}

/** Her answer in the check-in's own words, and whether it is anything but the everyday answer. */
function answerWord<Q extends keyof DailyCheckInAnswers>(q: Q, a: NonNullable<DailyCheckInAnswers[Q]>): { word: string; notable: boolean } {
  switch (q) {
    case 'feeling':
      return { word: strings.feeling[a as DailyCheckInAnswers['feeling']], notable: a !== 'good' }
    case 'bleeding':
      return { word: strings.bleedingTrend[a as NonNullable<DailyCheckInAnswers['bleeding']>], notable: a === 'heavier' }
    case 'pain':
      return { word: strings.newPain[a as NonNullable<DailyCheckInAnswers['pain']>], notable: a !== 'none' }
    case 'incision':
      return { word: strings.incisionLook[a as NonNullable<DailyCheckInAnswers['incision']>], notable: a === 'off' }
    case 'fever':
      return { word: strings.fever[a as NonNullable<DailyCheckInAnswers['fever']>], notable: a !== 'no' }
    default:
      return { word: strings.emergencySign[a as NonNullable<DailyCheckInAnswers['rightNow']>], notable: a !== 'none' }
  }
}

/** One check-in: the outcome, her answers as one row of question icons, her call tap, and the lines met. */
export function CheckInDetail({ checkIn }: { checkIn: CheckIn }) {
  const { answers, result, callTappedAt } = checkIn
  const reasons = checkInOwnReasons(checkIn)
  const asked = answers ? (Object.keys(QUESTION_ICONS) as (keyof DailyCheckInAnswers)[]).filter((q) => answers[q] !== undefined) : []
  return (
    <>
      <Title icon={ClipboardList} title={h.checkIn} when={checkIn.answeredAt ? formatTimeOfDay(checkIn.answeredAt) : undefined}>
        {result ? (
          <StatusChip
            tone={toneForOutcome(result.outcome)}
            // An okay check-in reads "Fine", the word her days and the list use for the same day.
            label={result.outcome === 'okay' ? t.checkIn[checkIn.status] : strings.outcome[result.outcome]}
            size="sm"
            className="text-small font-semibold"
          />
        ) : (
          <StatusChip tone={toneOfCheckIn(checkIn.status)} label={t.checkIn[checkIn.status]} size="sm" className="text-small font-semibold" />
        )}
      </Title>
      {answers && asked.length > 0 && (
        <ul aria-label={h.answers} className="flex flex-wrap gap-x-4 gap-y-1 pl-8 text-small">
          {asked.map((q) => {
            const Icon = QUESTION_ICONS[q]
            const { word, notable } = answerWord(q, answers[q]!)
            return (
              <li key={q} data-question={q} className={cx('inline-flex items-center gap-1.5', notable ? 'font-semibold' : 'text-muted')}>
                <Icon aria-hidden="true" size={16} className="shrink-0" />
                <span className="sr-only">{h.question[q]}: </span>
                {word}
              </li>
            )
          })}
        </ul>
      )}
      {callTappedAt && (
        <p className="pl-8 text-small">
          <span className="inline-flex items-center gap-1.5">
            <Phone aria-hidden="true" size={14} className="shrink-0" />
            {h.callTapped(formatTimeOfDay(callTappedAt))}
          </span>
        </p>
      )}
      {reasons.length > 0 && (
        <Why>
          <ReasonList reasons={reasons} />
        </Why>
      )}
    </>
  )
}

/** One to three lines of what she reported. A report kind this screen does not know shows the rule lines it met. */
function ReportLines({ report }: { report: Report }) {
  if (report.kind === 'bleeding') {
    const a = report.answers
    const marks = bleedingMarks(a)
    const b = h.bleeding
    const { showPad, showClot } = bleedingRows(report)
    return (
      <>
        {showPad && a.pad ? (
          <Answer label={b.pad} mark={marks.pad}>
            <Word icon={padFillIcons[a.pad.fill]}>{strings.padFill[a.pad.fill]}</Word>
            <span aria-hidden="true" className="text-muted">
              ·
            </span>
            <Word icon={timeOnPadIcons[a.pad.timeOnPad]}>{strings.timeOnPad[a.pad.timeOnPad]}</Word>
          </Answer>
        ) : null}
        {showClot && (
          <Answer label={b.clot} mark={marks.clot}>
            <ClotSizeGlyph size={a.clot} pixels={20} />
            {strings.clotSize[a.clot]}
          </Answer>
        )}
        {a.rightNow !== 'neither' && (
          <Answer label={b.rightNow} mark={marks.rightNow}>
            <Word icon={rightNowIcons[a.rightNow]}>{strings.rightNow[a.rightNow]}</Word>
          </Answer>
        )}
      </>
    )
  }
  if (report.kind === 'headache') {
    const a = report.answers
    const marks = headacheMarks(a)
    const hh = h.headache
    return (
      <>
        <Answer label={hh.worseThanUsual} mark={marks.worseThanUsual}>
          <Word icon={yesNoNotSureIcons[a.worseThanUsual]}>{strings.yesNoNotSure[a.worseThanUsual]}</Word>
        </Answer>
        <Answer label={hh.visionChanged} mark={marks.visionChanged}>
          <Word icon={yesNoNotSureIcons[a.visionChanged]}>{strings.yesNoNotSure[a.visionChanged]}</Word>
        </Answer>
        <Answer label={hh.painRelief} mark={marks.painRelief}>
          <Word icon={painReliefIcons[a.painRelief]}>{strings.painRelief[a.painRelief]}</Word>
        </Answer>
      </>
    )
  }
  if (report.kind === 'incision') {
    const a = report.answers
    const mark = (v: typeof a.redSwollenOrWarm): AnswerMark => (v === 'yes' ? 'line' : v === 'not-sure' ? 'look' : null)
    return (
      <>
        {(['redSwollenOrWarm', 'leakingOrOpening', 'painWorse'] as const).map((key) => (
          <Answer key={key} label={h.incision[key]} mark={mark(a[key])}>
            <Word icon={yesNoNotSureIcons[a[key]]}>{strings.yesNoNotSure[a[key]]}</Word>
          </Answer>
        ))}
      </>
    )
  }
  // A report kind added later: its rule lines, plainly.
  const generic = report as { result: Report['result'] }
  return (
    <>
      {generic.result.reasons.slice(0, 3).map((r) => (
        <p key={r.ruleId}>{r.text}</p>
      ))}
    </>
  )
}

export function Title({ icon: Icon, title, when, children }: { icon: LucideIcon; title: string; when?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Icon aria-hidden="true" size={20} className="shrink-0" />
      <h4 className="font-body text-body font-semibold">{title}</h4>
      {when && <span className="text-small text-muted">{when}</span>}
      {children && <span className="ml-auto">{children}</span>}
    </div>
  )
}

export function Lines({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 pl-8 text-body">{children}</div>
}

function Answer({ label, mark, children }: { label: string; mark: AnswerMark; children: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-muted">{label}</span>
      <span className={cx('inline-flex items-center gap-1.5', mark && 'font-semibold')}>{children}</span>
      {mark && (
        <span className={cx('rounded-full border px-2 text-small leading-5 font-semibold whitespace-nowrap', mark === 'line' ? 'border-plum' : 'border-line')}>
          {h.mark[mark]}
        </span>
      )}
    </p>
  )
}

function Word({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon aria-hidden="true" size={16} className="shrink-0" />
      {children}
    </span>
  )
}

/** "Why this is flagged": the rule and its source, closed by default. */
export function Why({ children }: { children: ReactNode }) {
  return (
    <details className="group pl-8 text-small">
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 rounded-button font-semibold text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" size={16} className="shrink-0 transition-transform group-open:rotate-90" />
        {h.why}
      </summary>
      <div className="mt-2 flex flex-col gap-1">{children}</div>
    </details>
  )
}
