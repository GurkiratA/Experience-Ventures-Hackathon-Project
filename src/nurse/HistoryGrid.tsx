import { toneForCheckIn, toneForOutcome } from '@/rules'
import { StatusDot, cx } from '@/ui'
import { type HistoryCell, historyCellLabel } from './nurseView'
import { nurseStrings as t } from './strings'

export interface DayStripProps {
  cells: readonly HistoryCell[]
  selected: string
  onSelect: (date: string) => void
}

/**
 * Her days as one row she can scan: the shared status dot of each day's check-in, the day
 * number, and a small dot under a day for each report, in the tone of what she was shown.
 * Each day is a button: picking it shows that day below. Screen readers get one sentence per day.
 */
export function DayStrip({ cells, selected, onSelect }: DayStripProps) {
  return (
    <ol aria-label={t.days.heading} className="grid grid-cols-7 gap-1">
      {cells.map((cell) => {
        const on = cell.date === selected
        return (
          <li key={cell.date}>
            <button
              type="button"
              aria-pressed={on}
              aria-label={historyCellLabel(cell)}
              onClick={() => onSelect(cell.date)}
              className={cx(
                'flex h-16 w-full flex-col items-center justify-start gap-1 rounded-[10px] border pt-1.5 transition-[background-color]',
                on ? 'border-plum bg-ground shadow-[inset_0_0_0_1px_var(--plum)]' : 'border-transparent hover:bg-ground',
              )}
            >
              <span aria-hidden="true" className="flex h-5 items-center">
                {cell.state === 'check-in' && cell.checkIn && <StatusDot tone={toneForCheckIn(cell.checkIn.status)} size="md" label="" className="size-5" />}
                {cell.state === 'hospital' && <span className="block h-[2px] w-3 rounded-full bg-muted" />}
                {cell.state === 'open-today' && <span className="block size-5 rounded-full border-2 border-dashed border-muted" />}
                {cell.state === 'no-record' && <StatusDot tone="missed" size="md" label="" className="size-5" />}
              </span>
              <span aria-hidden="true" className={cx('text-tiny leading-none', cell.isToday || on ? 'font-semibold text-ink' : 'text-muted')}>
                {cell.day}
              </span>
              {cell.reports.length > 0 && (
                <span aria-hidden="true" className="flex gap-0.5">
                  {cell.reports.map((r) => (
                    <StatusDot key={r.id} tone={toneForOutcome(r.result.outcome)} size="sm" label="" className="size-2.5" />
                  ))}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
