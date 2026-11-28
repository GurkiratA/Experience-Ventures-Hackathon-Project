import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useId } from 'react'
import type { IsoDate, Mother, Nurse, NurseAction, Report } from '@/domain'
import { dayFor } from '@/data'
import { toIsoDate } from '@/lib/dates'
import { BleedingMeasureBlock } from '@/scan/NurseBleedingMeasure'
import { isUrgent, sourceById, SOURCES, toneForOutcome } from '@/rules'
import {
  ClotSizeGlyph,
  StatusChip,
  cx,
  outcomeIcons,
  padFillIcons,
  painReliefIcons,
  rightNowIcons,
  strings,
  timeOnPadIcons,
  yesNoNotSureIcons,
} from '@/ui'
import { type AnswerMark, bleedingMarks, headacheMarks, longWhen } from './nurseView'
import { nurseStrings as t } from './strings'

export interface ReportCardProps {
  report: Report
  mother: Mother
  today: IsoDate
  /** The latest nurse action answering this report, if any. */
  answeredBy?: NurseAction
  nurses: readonly Nurse[]
}

/**
 * One report as measured answers, the rule her answers met and its source, what she
 * was shown, whether she tapped call, and whether a nurse has acted. No prose is
 * written by software: every value is the fixed vocabulary she tapped.
 */
export function ReportCard({ report, mother, today, answeredBy, nurses }: ReportCardProps) {
  const headingId = useId()
  const outcome = report.result.outcome
  const day = dayFor(mother, toIsoDate(new Date(report.submittedAt)))
  const when = t.when.onDay(longWhen(report.submittedAt, today), day)
  const OutcomeIcon = outcomeIcons[outcome]
  const who = (id: string) => t.rail.signedInAs(nurses.find((n) => n.id === id)?.name ?? id)

  return (
    <section aria-labelledby={headingId} className="rounded-card bg-card p-5 shadow-soft" data-report={report.id}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 id={headingId} className="font-heading text-lead">
          {t.report.kind[report.kind]} <span className="font-body text-small font-normal text-muted">· {when}</span>
        </h3>
        <StatusChip tone={toneForOutcome(outcome)} label={strings.outcome[outcome]} size="sm" className="text-small font-semibold" />
      </header>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <h4 className="font-body text-small font-semibold">{t.report.answers}</h4>
          <dl className="flex flex-col gap-2">
            {report.kind === 'bleeding' ? (
              <BleedingAnswers report={report} />
            ) : report.kind === 'headache' ? (
              <HeadacheAnswers report={report} />
            ) : (
              <IncisionAnswers report={report} />
            )}
          </dl>
          {report.kind === 'bleeding' && <BleedingMeasureBlock report={report} />}
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <h4 className="font-body text-small font-semibold">{report.result.reasons.length > 0 ? t.report.rulesMet(report.result.reasons.length) : t.report.noRuleMet}</h4>
            <ul className="flex flex-col gap-3">
              {report.result.reasons.map((reason) => {
                const source = sourceById(reason.sourceId)
                const published = reason.sourceId === SOURCES.pcmchPatientSheet.id
                return (
                  <li key={reason.ruleId} className="flex flex-col gap-1">
                    <blockquote className="border-l-[3px] border-plum pl-3 text-small font-semibold">{reason.text}</blockquote>
                    {source && (
                      <p className="pl-[15px] text-small text-muted">
                        <span className="sr-only">{t.report.source}: </span>
                        {source.url ? (
                          <a href={source.url} target="_blank" rel="noreferrer" title={source.title} className="text-muted underline underline-offset-2">
                            {published ? t.report.pcmchShort : `${source.publisher}, ${source.date}`}
                            <span className="sr-only"> {t.report.newTab}</span>
                          </a>
                        ) : (
                          <>
                            {source.publisher}, {source.date}
                          </>
                        )}
                        {' · '}
                        <span className={published ? 'font-semibold text-ink' : undefined}>{published ? t.report.published : t.report.teamRule}</span>
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>

          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-small">
            <dt className="text-muted">{t.report.shown}</dt>
            <dd className="flex items-start gap-1.5 font-semibold">
              <OutcomeIcon aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
              {isUrgent(outcome) ? t.report.shownScreen(strings.outcome[outcome]) : t.report.shownNoScreen(strings.outcome[outcome])}
            </dd>
            {isUrgent(outcome) && (
              <>
                <dt className="text-muted">{t.report.call}</dt>
                <dd>
                  <span className={report.callTappedAt ? 'font-semibold' : undefined}>
                    {report.callTappedAt ? t.report.callTapped(longWhen(report.callTappedAt, today)) : t.report.callNotTapped}
                  </span>
                  <span className="block text-muted">{t.report.callNote}</span>
                </dd>
              </>
            )}
            <dt className="text-muted">{t.report.status}</dt>
            <dd className={answeredBy ? undefined : 'font-semibold'}>
              {answeredBy ? t.report.answered(t.actions.done[answeredBy.kind], who(answeredBy.nurseId), longWhen(answeredBy.at, today)) : t.report.open}
            </dd>
          </dl>
        </div>
      </div>
    </section>
  )
}

function Answer({ label, mark, children }: { label: string; mark: AnswerMark; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] items-start gap-x-3 text-small">
      <dt className="pt-0.5 text-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cx('inline-flex items-center gap-1.5', mark && 'font-semibold')}>{children}</span>
        {mark && (
          <span
            className={cx(
              'rounded-full border px-2 text-small leading-5 font-semibold whitespace-nowrap',
              mark === 'line' ? 'border-plum text-ink' : 'border-line text-ink',
            )}
          >
            {t.report.mark[mark]}
          </span>
        )}
      </dd>
    </div>
  )
}

function Word({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <>
      <Icon aria-hidden="true" size={16} className="shrink-0" />
      {children}
    </>
  )
}

function BleedingAnswers({ report }: { report: Extract<Report, { kind: 'bleeding' }> }) {
  const a = report.answers
  const marks = bleedingMarks(a)
  const b = t.report.bleeding
  return (
    <>
      <Answer label={b.clot} mark={marks.clot}>
        <ClotSizeGlyph size={a.clot} pixels={22} />
        {strings.clotSize[a.clot]}
      </Answer>
      {a.pad ? (
        <>
          <Answer label={b.pad} mark={marks.pad}>
            <Word icon={padFillIcons[a.pad.fill]}>{strings.padFill[a.pad.fill]}</Word>
          </Answer>
          <Answer label={b.timeOnPad} mark={marks.pad}>
            <Word icon={timeOnPadIcons[a.pad.timeOnPad]}>{strings.timeOnPad[a.pad.timeOnPad]}</Word>
          </Answer>
        </>
      ) : (
        <Answer label={b.pad} mark={null}>
          {b.noPad}
        </Answer>
      )}
      <Answer label={b.rightNow} mark={marks.rightNow}>
        <Word icon={rightNowIcons[a.rightNow]}>{strings.rightNow[a.rightNow]}</Word>
      </Answer>
    </>
  )
}

/** The incision check (C-section): three yes / no / not sure answers; a yes meets the line, not sure is for a look. */
function IncisionAnswers({ report }: { report: Extract<Report, { kind: 'incision' }> }) {
  const a = report.answers
  const i = t.report.incision
  const mark = (v: keyof typeof strings.yesNoNotSure): AnswerMark => (v === 'yes' ? 'line' : v === 'not-sure' ? 'look' : null)
  return (
    <>
      {(['redSwollenOrWarm', 'leakingOrOpening', 'painWorse'] as const).map((key) => (
        <Answer key={key} label={i[key]} mark={mark(a[key])}>
          <Word icon={yesNoNotSureIcons[a[key]]}>{strings.yesNoNotSure[a[key]]}</Word>
        </Answer>
      ))}
    </>
  )
}

function HeadacheAnswers({ report }: { report: Extract<Report, { kind: 'headache' }> }) {
  const a = report.answers
  const marks = headacheMarks(a)
  const h = t.report.headache
  return (
    <>
      <Answer label={h.worseThanUsual} mark={marks.worseThanUsual}>
        <Word icon={yesNoNotSureIcons[a.worseThanUsual]}>{strings.yesNoNotSure[a.worseThanUsual]}</Word>
      </Answer>
      <Answer label={h.visionChanged} mark={marks.visionChanged}>
        <Word icon={yesNoNotSureIcons[a.visionChanged]}>{strings.yesNoNotSure[a.visionChanged]}</Word>
      </Answer>
      <Answer label={h.painRelief} mark={marks.painRelief}>
        <Word icon={painReliefIcons[a.painRelief]}>{strings.painRelief[a.painRelief]}</Word>
      </Answer>
    </>
  )
}
