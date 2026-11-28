import { toneForCheckIn } from '@/rules'
import { StatusDot, cx, strings } from '@/ui'
import type { DayDot } from './checkInDue'
import { motherStrings as t } from './strings'

/**
 * Her last seven days as the shared status dots, so she sees which days are done and
 * which were missed. Progress, never a streak: no count, no reward.
 */
export function WeekDots({ days, className }: { days: readonly DayDot[]; className?: string }) {
  return (
    <ol aria-label={t.today.week} className={cx('grid grid-cols-7 gap-1', className)}>
      {days.map((d) => {
        const state =
          d.state === 'open' ? t.today.dotState.open : d.state === 'hospital' ? t.today.dotState.hospital : strings.checkIn[d.status!]
        return (
          <li key={d.date} className="flex flex-col items-center gap-1">
            <span className="sr-only">{t.today.dayDot(d.day, state)}</span>
            <span aria-hidden="true" className="flex size-8 items-center justify-center">
              {d.state === 'check-in' && <StatusDot tone={toneForCheckIn(d.status!)} size="lg" label="" />}
              {d.state === 'open' && <span className="block size-7 rounded-full border-2 border-dashed border-muted" />}
              {d.state === 'hospital' && <span className="block h-[3px] w-4 rounded-full bg-line" />}
            </span>
            <span aria-hidden="true" className={cx('text-small leading-none', d.isToday ? 'font-bold text-ink' : 'text-muted')}>
              {d.day}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
