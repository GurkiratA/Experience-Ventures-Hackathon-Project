import type { LucideIcon } from 'lucide-react'
import { Brain, ChevronDown, ChevronUp, ClipboardList, Droplet } from 'lucide-react'
import { useId, useState } from 'react'
import type { CheckIn, IsoDate, Mother, Nurse, NurseAction, Report } from '@/domain'
import { toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { toneForOutcome } from '@/rules'
import { StatusDot, cx } from '@/ui'
import { HistoryGrid } from './HistoryGrid'
import { historyOf, lastSevenDays, longWhen, reportKindLabel, toneOfCheckIn } from './nurseView'
import { nurseStrings as t } from './strings'

const w = t.week
const KIND_ICONS: Record<string, LucideIcon> = { bleeding: Droplet, headache: Brain }

export interface HerWeekProps {
  mother: Mother
  today: IsoDate
  checkIns: readonly CheckIn[]
  reports: readonly Report[]
  actions: readonly NurseAction[]
  nurses: readonly Nurse[]
}

/**
 * Her week as the shared check-in dots, today's answers as a row of icons, and every
 * day since birth (with what her nurses did) behind one control.
 */
export function HerWeek({ mother, today, checkIns, reports, actions, nurses }: HerWeekProps) {
  const [all, setAll] = useState(false)
  const allId = useId()
  const history = historyOf(checkIns, mother.id)
  const week = lastSevenDays(mother, history, today)
  const todayCheckIn = history.find((c) => c.date === today)
  const todayReports = reports
    .filter((r) => r.motherId === mother.id && toIsoDate(new Date(r.submittedAt)) === today)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
  const log = actions.filter((a) => a.motherId === mother.id).sort((a, b) => b.at.localeCompare(a.at))
  const who = (id: string) => t.nurseName(nurses.find((n) => n.id === id)?.name ?? id)

  return (
    <section aria-labelledby="nurse-week-heading" className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <h3 id="nurse-week-heading" className="font-heading text-lead">
          {w.heading}
        </h3>
        <button
          type="button"
          aria-expanded={all}
          aria-controls={allId}
          onClick={() => setAll((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1 rounded-button px-2 text-small font-semibold text-ink underline-offset-4 hover:underline"
        >
          {all ? w.hideAll : w.all}
          {all ? <ChevronUp aria-hidden="true" size={16} /> : <ChevronDown aria-hidden="true" size={16} />}
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <ol aria-label={w.heading} className="flex gap-1.5">
          {week.map(({ date, day, tone }) => {
            const isToday = date === today
            const checkIn = history.find((c) => c.date === date)
            const status = checkIn ? t.checkIn[checkIn.status] : tone === null ? (isToday ? w.openToday : w.notHome) : t.checkIn.missed
            return (
              <li
                key={date}
                className={cx('flex w-10 flex-col items-center gap-1 rounded-[10px] py-1.5', isToday && 'bg-ground ring-1 ring-line')}
              >
                <span className="sr-only">{w.dayLabel(day, status)}</span>
                <span aria-hidden="true" className="flex h-6 items-center">
                  {tone ? (
                    <StatusDot tone={tone} size="lg" label="" className="size-6" />
                  ) : isToday ? (
                    <span className="block size-6 rounded-full border-2 border-dashed border-muted" />
                  ) : (
                    <span className="block h-[2px] w-3 rounded-full bg-line" />
                  )}
                </span>
                <span aria-hidden="true" className={cx('text-tiny leading-none', isToday ? 'font-semibold text-ink' : 'text-muted')}>
                  {day > 0 ? day : ''}
                </span>
              </li>
            )
          })}
        </ol>

        <div className="flex flex-col gap-1.5">
          <p className="text-small font-semibold text-muted">{w.today}</p>
          <ul aria-label={w.today} className="flex flex-wrap items-center gap-2">
            <li className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-small font-semibold">
              <ClipboardList aria-hidden="true" size={16} className="shrink-0" />
              {todayCheckIn ? (
                <>
                  <StatusDot tone={toneOfCheckIn(todayCheckIn.status)} size="sm" label="" />
                  {t.checkIn[todayCheckIn.status]}
                </>
              ) : (
                w.noCheckIn
              )}
            </li>
            {todayReports.map((r) => {
              const Icon = KIND_ICONS[r.kind] ?? ClipboardList
              return (
                <li key={r.id} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-small font-semibold">
                  <Icon aria-hidden="true" size={16} className="shrink-0" />
                  <span className="sr-only">{reportKindLabel(r.kind)}: </span>
                  <StatusDot tone={toneForOutcome(r.result.outcome)} size="sm" label="" />
                  {t.outcomeShort[r.result.outcome].replace(/^./, (c) => c.toUpperCase())}
                  <span className="font-normal text-muted">{formatTimeOfDay(r.submittedAt)}</span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <div id={allId} hidden={!all} className="flex flex-col gap-4 border-t border-line pt-4">
        {all && (
          <>
            <HistoryGrid mother={mother} today={today} checkIns={checkIns} reports={reports} />
            {log.length > 0 && (
              <div className="flex flex-col gap-2">
                <h4 className="font-body text-small font-semibold text-muted">{t.history.log}</h4>
                <ul className="flex flex-col gap-1 text-small">
                  {log.map((a) => (
                    <li key={a.id}>{t.history.logLine(a.note ? `${t.done[a.kind]}: ${a.note}` : t.done[a.kind], who(a.nurseId), longWhen(a.at, today))}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
