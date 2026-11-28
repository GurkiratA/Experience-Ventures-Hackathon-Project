import type { LucideIcon } from 'lucide-react'
import { Brain, Check, ChevronRight, CircleCheck, ClipboardList, Droplet, MessageCircleQuestion, MoonStar, Phone, Scissors, UserX } from 'lucide-react'
import type { ReactNode } from 'react'
import type { IsoDate, Mother, Nurse, NurseAction, Report } from '@/domain'
import { dayFor } from '@/data'
import { formatTimeOfDay } from '@/lib/format'
import { SOURCES, sourceById, toneForOutcome } from '@/rules'
import { ClotSizeGlyph, StatusChip, StatusDot, cx, padFillIcons, painReliefIcons, rightNowIcons, strings, timeOnPadIcons, yesNoNotSureIcons } from '@/ui'
import { BleedingPhotoSlot } from './BleedingPhotoSlot'
import {
  type AnswerMark,
  type HappenedItem,
  PATTERN_RULES,
  actionForReport,
  bleedingMarks,
  headacheMarks,
  longWhen,
  reportKindLabel,
  shortWhen,
  toneOfCheckIn,
} from './nurseView'
import { nurseStrings as t } from './strings'

const h = t.happened

export interface WhatHappenedProps {
  items: readonly HappenedItem[]
  mother: Mother
  today: IsoDate
  actions: readonly NurseAction[]
  nurses: readonly Nurse[]
}

/**
 * "What happened": one card, one to three things she reported, each in a few plain
 * lines with icons. The rule and its source sit behind "Why this is flagged", closed.
 */
export function WhatHappened({ items, mother, today, actions, nurses }: WhatHappenedProps) {
  return (
    <section aria-labelledby="nurse-happened-heading" className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-soft">
      <h3 id="nurse-happened-heading" className="font-heading text-lead">
        {h.heading}
      </h3>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((item) => (
          <li key={item.key} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
            <Item item={item} mother={mother} today={today} actions={actions} nurses={nurses} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Item({ item, mother, today, actions, nurses }: { item: HappenedItem } & Omit<WhatHappenedProps, 'items'>) {
  switch (item.kind) {
    case 'report':
      return <ReportItem report={item.report} open={item.open} today={today} answeredBy={actionForReport(actions, item.report.id)} nurses={nurses} />
    case 'message':
      return (
        <>
          <Title icon={MessageCircleQuestion} title={h.asked} when={shortWhen(item.message.at, today)} />
          <p className="pl-8 text-body font-semibold">“{item.message.text}”</p>
        </>
      )
    case 'low-run':
      return (
        <>
          <Title icon={MoonStar} title={h.lowRun(item.checkIns.length)} />
          <ul className="flex flex-wrap gap-x-3 gap-y-1 pl-8 text-small">
            {item.checkIns.map((c) => (
              <li key={c.id} className="inline-flex items-center gap-1.5">
                <StatusDot tone={toneOfCheckIn(c.status)} size="sm" label="" />
                <span className="font-semibold">{t.checkIn[c.status]}</span>
                <span className="text-muted">{t.day(dayFor(mother, c.date))}</span>
              </li>
            ))}
          </ul>
          <Why>
            <p>{h.lowRunRule(PATTERN_RULES.lowRun)}</p>
            <p className="text-muted">{h.teamRouting}</p>
          </Why>
        </>
      )
    case 'quiet':
      return (
        <>
          <Title icon={UserX} title={h.quiet(item.days)} />
          <Lines>
            {item.lastAnswered?.answeredAt && <p>{h.lastCheckIn(t.checkIn[item.lastAnswered.status], longWhen(item.lastAnswered.answeredAt, today))}</p>}
            {item.texted.length > 0 && <p>{h.texted(item.texted.join(', '))}</p>}
          </Lines>
          <Why>
            <p>{h.quietRule(PATTERN_RULES.quiet)}</p>
            <p className="text-muted">{h.teamRouting}</p>
          </Why>
        </>
      )
    case 'check-in':
      return (
        <Title icon={ClipboardList} title={h.todaysCheckIn} when={item.checkIn.answeredAt ? shortWhen(item.checkIn.answeredAt, today) : undefined}>
          <StatusChip tone={toneOfCheckIn(item.checkIn.status)} label={t.checkIn[item.checkIn.status]} size="sm" className="text-small font-semibold" />
        </Title>
      )
    case 'nothing':
      return (
        <>
          <Title icon={CircleCheck} title={h.nothing} />
          {item.lastAnswered?.answeredAt && (
            <Lines>
              <p>{h.nothingLast(t.checkIn[item.lastAnswered.status], longWhen(item.lastAnswered.answeredAt, today))}</p>
            </Lines>
          )}
        </>
      )
  }
}

const KIND_ICONS: Record<string, LucideIcon> = { bleeding: Droplet, headache: Brain, incision: Scissors }

function ReportItem({ report, open, today, answeredBy, nurses }: { report: Report; open: boolean; today: IsoDate; answeredBy?: NurseAction; nurses: readonly Nurse[] }) {
  const outcome = report.result.outcome
  const who = answeredBy ? t.nurseName(nurses.find((n) => n.id === answeredBy.nurseId)?.name ?? answeredBy.nurseId) : ''
  return (
    <>
      <Title icon={KIND_ICONS[report.kind] ?? ClipboardList} title={reportKindLabel(report.kind)} when={shortWhen(report.submittedAt, today)}>
        <StatusChip tone={toneForOutcome(outcome)} label={strings.outcome[outcome]} size="sm" className="text-small font-semibold" />
      </Title>
      <Lines>
        <ReportLines report={report} />
      </Lines>
      {/* The photo worker's measured-photo block goes here, for bleeding reports. */}
      {report.kind === 'bleeding' && <BleedingPhotoSlot report={report} />}
      {(report.callTappedAt || answeredBy) && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 pl-8 text-small">
          {report.callTappedAt && (
            <span className="inline-flex items-center gap-1.5">
              <Phone aria-hidden="true" size={14} className="shrink-0" />
              {h.callTapped(formatTimeOfDay(report.callTappedAt))}
            </span>
          )}
          {answeredBy && !open && (
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Check aria-hidden="true" size={14} className="shrink-0" />
              {t.step.doneLine(t.done[answeredBy.kind], who, formatTimeOfDay(answeredBy.at))}
            </span>
          )}
        </p>
      )}
      {report.result.reasons.length > 0 && (
        <Why>
          <ul className="flex flex-col gap-3">
            {report.result.reasons.map((reason) => {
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
    return (
      <>
        {a.pad ? (
          <Answer label={b.pad} mark={marks.pad}>
            <Word icon={padFillIcons[a.pad.fill]}>{strings.padFill[a.pad.fill]}</Word>
            <span aria-hidden="true" className="text-muted">
              ·
            </span>
            <Word icon={timeOnPadIcons[a.pad.timeOnPad]}>{strings.timeOnPad[a.pad.timeOnPad]}</Word>
          </Answer>
        ) : null}
        {(a.clot !== 'none' || !a.pad) && (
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

function Title({ icon: Icon, title, when, children }: { icon: LucideIcon; title: string; when?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Icon aria-hidden="true" size={20} className="shrink-0" />
      <h4 className="font-body text-body font-semibold">{title}</h4>
      {when && <span className="text-small text-muted">{when}</span>}
      {children && <span className="ml-auto">{children}</span>}
    </div>
  )
}

function Lines({ children }: { children: ReactNode }) {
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
function Why({ children }: { children: ReactNode }) {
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
