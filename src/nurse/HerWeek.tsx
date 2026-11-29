import { ChevronLeft, ChevronRight, ClipboardList, CircleCheck, MessageSquareText, Stethoscope } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import type { CheckIn, CircleMember, CircleMessage, IsoDate, Mother, Nurse, NurseAction, Report } from '@/domain'
import { dayFor, isNudge } from '@/data'
import { toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { toneForOutcome } from '@/rules'
import { StatusChip, strings } from '@/ui'
import { FoldList } from './FoldCard'
import { DayStrip } from './HistoryGrid'
import { type HistoryCell, actionWords, daysStrip, lastPage, pageOf, recentReportsOf, reportKindLabel, reportReason } from './nurseView'
import { CheckInDetail, ReportDetail } from './ReportCard'
import { reportIcon } from './reportIcon'
import { nurseStrings as t } from './strings'

const d = t.days

/** Reports listed before "N more". */
const REPORTS_FIRST = 3

export interface HerWeekProps {
  mother: Mother
  today: IsoDate
  checkIns: readonly CheckIn[]
  reports: readonly Report[]
  actions: readonly NurseAction[]
  nurses: readonly Nurse[]
  messages: readonly CircleMessage[]
  circle: readonly CircleMember[]
}

/**
 * "Her days", to dig into: her last week as a row of days (older weeks one "Earlier" away);
 * picking a day shows that day's reports in full (a bleeding report with its measured photo),
 * her check-in answers, and what her nurse and her circle did. Below, her reports newest first,
 * the first few shown and the rest folded; picking one opens its day.
 */
export function HerWeek({ mother, today, checkIns, reports, actions, nurses, messages, circle }: HerWeekProps) {
  const [page, setPage] = useState(0)
  const [picked, setPicked] = useState<IsoDate | null>(null)
  const cells = daysStrip(mother, today, checkIns, reports, page)
  const selected = cells.find((c) => c.date === picked) ?? defaultDay(cells)
  const oldest = lastPage(mother, today)
  const recent = recentReportsOf(reports, mother.id)

  const openDay = (date: IsoDate) => {
    setPage(pageOf(date, today))
    setPicked(date)
  }

  return (
    <section aria-labelledby="nurse-days-heading" className="flex flex-col gap-3 rounded-card bg-card p-4 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <h3 id="nurse-days-heading" className="font-heading text-lead">
          {d.heading}
        </h3>
        <div className="flex items-center gap-1">
          <PageButton disabled={page >= oldest} onClick={() => setPage((p) => p + 1)}>
            <ChevronLeft aria-hidden="true" size={16} />
            {d.earlier}
          </PageButton>
          {page > 0 && (
            <PageButton onClick={() => setPage((p) => p - 1)}>
              {d.later}
              <ChevronRight aria-hidden="true" size={16} />
            </PageButton>
          )}
        </div>
      </div>

      {cells.length > 0 && <DayStrip cells={cells} selected={selected?.date ?? ''} onSelect={setPicked} />}

      {selected && <Day cell={selected} mother={mother} actions={actions} nurses={nurses} messages={messages} circle={circle} />}

      {recent.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-line pt-3">
          <h4 className="font-body text-small font-semibold text-muted">{d.reports}</h4>
          <FoldList
            label={d.reports}
            items={recent}
            first={REPORTS_FIRST}
            render={(r) => (
              <li key={r.id}>
                <ReportRow report={r} icon={reportIcon(r.kind)} day={dayFor(mother, toIsoDate(new Date(r.submittedAt)))} onOpen={() => openDay(toIsoDate(new Date(r.submittedAt)))} />
              </li>
            )}
          />
        </div>
      )}
    </section>
  )
}

/** The day shown before the nurse picks one: the newest day with something on it, else the newest day. */
function defaultDay(cells: readonly HistoryCell[]): HistoryCell | undefined {
  return [...cells].reverse().find((c) => c.checkIn?.answeredAt || c.reports.length > 0) ?? cells.at(-1)
}

function PageButton({ disabled, onClick, children }: { disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-9 items-center gap-1 rounded-button px-2 text-small font-semibold text-ink underline-offset-4 hover:underline disabled:text-muted disabled:no-underline"
    >
      {children}
    </button>
  )
}

/** One day: its reports in full, her check-in, then what her nurse and her circle did. */
function Day({ cell, mother, actions, nurses, messages, circle }: { cell: HistoryCell; mother: Mother } & Pick<HerWeekProps, 'actions' | 'nurses' | 'messages' | 'circle'>) {
  const onDay = (iso: string) => toIsoDate(new Date(iso)) === cell.date
  const texts = messages.filter((m) => m.motherId === mother.id && isNudge(m) && onDay(m.at)).sort((a, b) => a.at.localeCompare(b.at))
  // A nurse's text to her circle shows once, as the text with its "checked on her".
  const done = actions
    .filter((a) => a.motherId === mother.id && onDay(a.at) && !(a.kind === 'nudged-circle' && texts.some((m) => m.reason === 'nurse-nudge' && m.at >= a.at)))
    .sort((a, b) => a.at.localeCompare(b.at))
  const nurseName = (id: string) => t.nurseName(nurses.find((n) => n.id === id)?.name ?? id)
  const memberName = (id: string) => circle.find((c) => c.id === id)?.name ?? id
  const status = cell.state === 'hospital' ? d.hospital : cell.state === 'open-today' ? d.openToday : cell.state === 'no-record' ? d.noCheckIn : null

  return (
    <div className="flex flex-col gap-3 rounded-tile bg-ground p-3">
      <h4 className="font-body text-body font-semibold">
        {d.title(cell.day)}
        {cell.isToday && <span className="font-normal text-muted"> · {d.today}</span>}
      </h4>
      {cell.reports.map((r) => (
        <div key={r.id} className="flex flex-col gap-1.5">
          <ReportDetail report={r} actions={actions} nurses={nurses} />
        </div>
      ))}
      {cell.checkIn?.answeredAt ? (
        <div className="flex flex-col gap-1.5">
          <CheckInDetail checkIn={cell.checkIn} />
        </div>
      ) : (
        status && (
          <p className="flex items-center gap-3 text-body text-muted">
            <ClipboardList aria-hidden="true" size={20} className="shrink-0" />
            {status}
          </p>
        )
      )}
      {(done.length > 0 || texts.length > 0) && (
        <ul className="flex flex-col gap-1 border-t border-line pt-2 text-small">
          {done.map((a) => (
            <li key={a.id} className="flex items-center gap-2">
              <Stethoscope aria-hidden="true" size={14} className="shrink-0" />
              {t.history.logLine(actionWords(a), nurseName(a.nurseId), formatTimeOfDay(a.at))}
            </li>
          ))}
          {texts.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-2">
                <MessageSquareText aria-hidden="true" size={14} className="shrink-0" />
                {d.texted(memberName(m.memberId), formatTimeOfDay(m.at))}
              </span>
              {m.acknowledgedAt && (
                <span className="inline-flex items-center gap-2 font-semibold">
                  <CircleCheck aria-hidden="true" size={14} className="shrink-0" />
                  {d.checked(memberName(m.memberId), formatTimeOfDay(m.acknowledgedAt))}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** One report in the list: what it was, what she was shown, the line it met, and its day. */
function ReportRow({ report, icon: Icon, day, onOpen }: { report: Report; icon: LucideIcon; day: number; onOpen: () => void }) {
  const outcome = report.result.outcome
  return (
    <button type="button" onClick={onOpen} className="grid w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2 text-left hover:bg-ground">
      <Icon aria-hidden="true" size={18} className="shrink-0" />
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
        <span className="font-semibold">{reportKindLabel(report.kind)}</span>
        <StatusChip tone={toneForOutcome(outcome)} label={strings.outcome[outcome]} size="sm" className="text-small font-semibold" />
        <span className="text-small text-muted">{reportReason(report)}</span>
      </span>
      <span className="text-small whitespace-nowrap text-muted">{d.title(day)}</span>
    </button>
  )
}
