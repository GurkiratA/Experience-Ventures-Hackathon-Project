import { ChevronDown, ChevronUp } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { nurseStrings as t } from './strings'

export interface FoldListProps<T> {
  label: string
  items: readonly T[]
  /** How many show before "N more". */
  first: number
  render: (item: T) => ReactNode
}

/**
 * A list that shows what matters first and folds the rest behind one "N more" button, so a busy
 * day never hides anything and never crowds the screen. The folded items open in place.
 */
export function FoldList<T>({ label, items, first, render }: FoldListProps<T>) {
  const [open, setOpen] = useState(false)
  const restId = useId()
  const rest = items.length - first
  return (
    <div className="flex flex-col gap-1">
      <ul id={restId} aria-label={label} className="flex flex-col divide-y divide-line">
        {items.slice(0, first).map(render)}
        {rest > 0 && open && items.slice(first).map(render)}
      </ul>
      {rest > 0 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={restId}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1 self-start rounded-button px-2 text-small font-semibold text-ink underline-offset-4 hover:underline"
        >
          {open ? t.days.fewer : t.days.more(rest)}
          {open ? <ChevronUp aria-hidden="true" size={16} /> : <ChevronDown aria-hidden="true" size={16} />}
        </button>
      )}
    </div>
  )
}
