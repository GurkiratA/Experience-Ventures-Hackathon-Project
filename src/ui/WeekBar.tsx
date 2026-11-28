import { cx } from './cx'
import { strings } from './strings'

export const TOTAL_WEEKS = 6

export interface WeekBarProps {
  /** Days since birth, 1 to 42 (larger values show all six weeks full). */
  day: number
  className?: string
}

/** Week number (1 to 6) for a day since birth. Day 1 to 7 is week 1. */
function weekOfDay(day: number): number {
  return Math.min(TOTAL_WEEKS, Math.max(1, Math.ceil(day / 7)))
}

/**
 * Six segments for six weeks, filled in plum up to today; the current week fills by day.
 * A progress marker, not a score: no percentages, rings or badges.
 */
export function WeekBar({ day, className }: WeekBarProps) {
  const safeDay = Math.max(1, Math.floor(day))
  const label = strings.weekBar.label(safeDay, weekOfDay(safeDay), TOTAL_WEEKS)
  return (
    <div role="img" aria-label={label} className={cx('font-body text-ink', className)}>
      <p className="mb-2 text-body font-semibold">{label}</p>
      <div className="flex gap-1.5">
        {Array.from({ length: TOTAL_WEEKS }, (_, i) => {
          const fill = Math.min(1, Math.max(0, (safeDay - i * 7) / 7))
          return (
            <div key={i} data-fill={fill.toFixed(2)} className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-plum" style={{ width: `${fill * 100}%` }} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
