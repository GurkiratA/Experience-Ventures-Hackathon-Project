import { useId } from 'react'
import type { CheckIn, IsoDate, Mother, Report } from '@/domain'
import { toneForCheckIn, toneForOutcome } from '@/rules'
import { StatusDot, cx, strings } from '@/ui'
import { historyCellLabel, historySinceBirth } from './nurseView'
import { nurseStrings as t } from './strings'

export interface HistoryGridProps {
  mother: Mother
  today: IsoDate
  checkIns: readonly CheckIn[]
  reports: readonly Report[]
}

/**
 * Her check-ins since birth as the shared status dots, one row per week (week 1 is
 * days 1 to 7, as on her week bar). A small dot under a day marks a report, in the
 * tone of what she was shown. Screen readers get one sentence per day.
 */
export function HistoryGrid({ mother, today, checkIns, reports }: HistoryGridProps) {
  const headingId = useId()
  const weeks = historySinceBirth(mother, today, checkIns, reports)
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-soft">
      <h3 id={headingId} className="font-heading text-lead">
        {t.history.heading}
      </h3>
      <ol className="flex flex-col gap-1.5">
        {weeks.map((week, w) => (
          <li key={w} className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-2">
            <span className="pt-0.5 text-small text-muted">{t.history.week(w + 1)}</span>
            <ol className="grid grid-cols-7 gap-1" aria-label={t.history.week(w + 1)}>
              {week.map((cell) => (
                <li
                  key={cell.date}
                  className={cx(
                    'flex h-12 flex-col items-center justify-start gap-0.5 rounded-[10px] pt-1',
                    cell.isToday && 'bg-ground ring-1 ring-line',
                  )}
                >
                  <span className="sr-only">{historyCellLabel(cell)}</span>
                  <span aria-hidden="true" className="flex h-[18px] items-center">
                    {cell.state === 'check-in' && cell.checkIn && <StatusDot tone={toneForCheckIn(cell.checkIn.status)} size="md" label="" />}
                    {cell.state === 'hospital' && <span className="block h-[2px] w-3 rounded-full bg-muted" />}
                    {cell.state === 'open-today' && <span className="block size-[18px] rounded-full border-2 border-dashed border-muted" />}
                    {cell.state === 'no-record' && <StatusDot tone="missed" size="md" label="" />}
                  </span>
                  <span aria-hidden="true" className={cx('text-tiny leading-none', cell.isToday ? 'font-semibold text-ink' : 'text-muted')}>
                    {cell.day}
                  </span>
                  {cell.reports.length > 0 && (
                    <span aria-hidden="true" className="flex gap-0.5">
                      {cell.reports.slice(0, 3).map((r) => (
                        <StatusDot key={r.id} tone={toneForOutcome(r.result.outcome)} size="sm" label="" className="size-2.5" />
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-1 border-t border-line pt-3 text-small text-muted">
        <ul aria-label={t.history.legend} className="flex flex-wrap gap-x-3 gap-y-1">
          {(['okay', 'not-sure', 'not-okay', 'missed', 'urgent'] as const).map((tone) => (
            <li key={tone} className="inline-flex items-center gap-1.5">
              <StatusDot tone={tone} size="sm" label="" />
              {strings.tone[tone]}
            </li>
          ))}
        </ul>
        <p>{t.history.legendReport}</p>
        <p>{t.history.legendHospital}</p>
      </div>
    </section>
  )
}
