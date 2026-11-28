import { CloudMoon, Flag } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { circleOf, dayFor } from '@/data'
import { formatTimeOfDay } from '@/lib/format'
import { checkInPattern, type QueueEntry } from '@/rules'
import { StatusChip, strings } from '@/ui'
import { ActionLog } from './ActionLog'
import { ActionPanel } from './ActionPanel'
import { CirclePanel } from './CirclePanel'
import { HistoryGrid } from './HistoryGrid'
import { actionForReport, historyOf, longWhen, lowRunCheckIns, openReportsOf, reportsToShow, toneWord } from './nurseView'
import { ReportCard } from './ReportCard'
import { nurseStrings as t } from './strings'
import type { NurseQueue } from './useNurseQueue'

export interface MotherPanelProps {
  data: NurseQueue
  entry: QueueEntry
}

/** One mother, opened beside the list: flags, her reports, history since birth, her circle, actions and the log. */
export function MotherPanel({ data, entry }: MotherPanelProps) {
  const { snapshot, today, nurse } = data
  const { mother } = entry
  const headingRef = useRef<HTMLHeadingElement>(null)
  const location = useLocation()
  const focusPanel = (location.state as { focusPanel?: boolean } | null)?.focusPanel === true

  // Opened from the list: move focus here so a keyboard user lands on her name.
  useEffect(() => {
    if (focusPanel) headingRef.current?.focus()
  }, [focusPanel, location.key])

  const history = historyOf(snapshot.checkIns, mother.id)
  const open = openReportsOf(snapshot.reports, snapshot.nurseActions, mother.id)
  const shownReports = reportsToShow(snapshot.reports, open, mother.id, today)
  const lowRun = entry.flags.includes('low-run') ? lowRunCheckIns(history) : []
  const quiet = entry.flags.includes('quiet')
  const missedDays = checkInPattern(history).missedRun
  const lastAnswered = [...history].reverse().find((c) => c.answeredAt)
  const members = circleOf(snapshot, mother.id)

  const backToList = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    document.querySelector<HTMLElement>(`[data-row="${mother.id}"]`)?.focus()
  }

  return (
    <article aria-labelledby="nurse-mother-heading" onKeyDown={backToList} className="flex flex-col">
      <a href="#nurse-list" className="sr-only focus:not-sr-only focus:m-3 focus:self-start focus:rounded-button focus:bg-card focus:px-3 focus:py-2">
        {t.backToList}
      </a>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-6 pt-6 pb-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="nurse-mother-heading" ref={headingRef} tabIndex={-1} className="font-heading text-title">
            {mother.name}
          </h2>
          <p className="text-small text-muted">
            {[
              t.dayAfterBirth(dayFor(mother, today)),
              t.panel.birthType[mother.birthType],
              t.panel.homeSince(dayFor(mother, mother.dischargeDate)),
            ].join(' · ')}
          </p>
          <p className="text-small">
            <span className="text-muted">{t.panel.todayCheckIn}: </span>
            <span className="font-semibold">
              {entry.today?.answeredAt
                ? t.panel.todayAnswered(strings.checkIn[entry.today.status], formatTimeOfDay(entry.today.answeredAt))
                : entry.today?.status === 'missed'
                  ? t.panel.todayMissed
                  : t.panel.todayOpen}
            </span>
          </p>
        </div>
        <StatusChip tone={entry.tone} label={toneWord(entry)} className="text-small font-semibold" />
      </header>

      <div className="flex flex-col gap-4 px-6 pb-10">
        {nurse && <ActionPanel key={mother.id} mother={mother} nurse={nurse} openReports={open} members={members} />}

        {lowRun.length > 0 && (
          <Flagged icon="low" title={t.flags.lowRunTitle}>
            <p>{t.flags.lowRunBody(lowRun.length)}</p>
            <p className="font-semibold">{lowRun.map((c) => t.flags.lowRunDay(strings.checkIn[c.status], dayFor(mother, c.date))).join(' · ')}</p>
            <p className="text-muted">{t.flags.lowRunRule}</p>
          </Flagged>
        )}
        {quiet && (
          <Flagged icon="quiet" title={t.flags.quietTitle}>
            <p className="font-semibold">{t.flags.quietBody(missedDays)}</p>
            <p>
              {lastAnswered?.answeredAt
                ? t.flags.quietLast(strings.checkIn[lastAnswered.status], longWhen(lastAnswered.answeredAt, today))
                : t.flags.quietNever}
            </p>
            <p className="text-muted">{t.flags.quietRule}</p>
          </Flagged>
        )}

        <section aria-labelledby="nurse-reports-heading" className="flex flex-col gap-3">
          <h2 id="nurse-reports-heading" className="font-heading text-heading">
            {open.length > 0 ? t.report.openHeading(open.length) : shownReports.length > 1 ? t.report.recentHeading : t.report.lastHeading}
          </h2>
          {shownReports.length === 0 && <p className="text-small text-muted">{t.report.none}</p>}
          {shownReports.map((r) => (
            <ReportCard
              key={r.id}
              report={r}
              mother={mother}
              today={today}
              answeredBy={actionForReport(snapshot.nurseActions, r.id)}
              nurses={snapshot.nurses}
            />
          ))}
        </section>

        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <HistoryGrid mother={mother} today={today} checkIns={snapshot.checkIns} reports={snapshot.reports} />
          <CirclePanel motherId={mother.id} today={today} members={members} messages={snapshot.messages} tasks={snapshot.circleTasks} />
        </div>

        <ActionLog motherId={mother.id} today={today} actions={snapshot.nurseActions} reports={snapshot.reports} nurses={snapshot.nurses} />
      </div>
    </article>
  )
}

function Flagged({ icon, title, children }: { icon: 'low' | 'quiet'; title: string; children: ReactNode }) {
  const Icon = icon === 'low' ? CloudMoon : Flag
  return (
    <section aria-label={title} className="flex gap-3 rounded-card border-2 border-plum bg-card p-5 text-small">
      <Icon aria-hidden="true" size={22} className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-1">
        <h3 className="font-heading text-lead">{title}</h3>
        {children}
      </div>
    </section>
  )
}
