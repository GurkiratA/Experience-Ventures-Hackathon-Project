import { ChevronDown } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { cx } from '@/ui'

export interface FoldCardProps {
  title: string
  /** A few words on the closed row, e.g. "3" or "2 people". */
  summary?: ReactNode
  open: boolean
  onToggle: () => void
  children: ReactNode
}

/**
 * A card folded to one line: a button with its name and a chevron. The content opens in
 * place below it and stays mounted while closed, so a half-written reply is kept.
 */
export function FoldCard({ title, summary, open, onToggle, children }: FoldCardProps) {
  const bodyId = useId()
  return (
    <section aria-label={title} className="flex flex-col rounded-card bg-card shadow-soft">
      <h3 className="font-heading text-lead">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="flex min-h-12 w-full items-center gap-2 rounded-card px-4 py-2 text-left"
        >
          <span className="flex-1">{title}</span>
          {summary !== undefined && <span className="font-body text-small font-semibold text-muted">{summary}</span>}
          <ChevronDown aria-hidden="true" size={18} className={cx('shrink-0 transition-transform', open && 'rotate-180')} />
        </button>
      </h3>
      <div id={bodyId} hidden={!open} className="flex flex-col gap-3 px-4 pb-4">
        {children}
      </div>
    </section>
  )
}
