import type { LucideIcon } from 'lucide-react'
import { CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { useId } from 'react'
import type { StatusTone } from '@/domain'
import { cx } from './cx'
import { StatusDot } from './StatusDot'
import { strings } from './strings'

export interface AnswerTileProps {
  label: string
  /** Lucide icon shown next to the word (decorative). */
  icon?: LucideIcon
  /** Custom leading visual instead of an icon, e.g. <ClotSizeGlyph />. */
  glyph?: ReactNode
  /** Shows a StatusDot before the icon. */
  tone?: StatusTone
  selected?: boolean
  onClick?: () => void
  /** Optional small second line. */
  description?: string
  disabled?: boolean
  /** Icon above the word, for a two-column grid of short answers. */
  stacked?: boolean
  className?: string
}

/**
 * The big answer button: dot + icon + word, about 100px tall. Selected is shown by
 * a thicker ink border, a ring and a check icon, not by colour alone (aria-pressed).
 */
export function AnswerTile({
  label,
  icon: Icon,
  glyph,
  tone,
  selected = false,
  onClick,
  description,
  disabled,
  stacked = false,
  className,
}: AnswerTileProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'flex min-h-tile w-full rounded-tile border-2 bg-card px-5 py-4 text-left font-body text-ink',
        stacked ? 'relative flex-col items-start justify-center gap-2' : 'items-center gap-4',
        'transition-[border-color,box-shadow] disabled:cursor-not-allowed disabled:opacity-60',
        selected ? 'border-ink shadow-soft ring-2 ring-ink' : 'border-line hover:border-muted',
        className,
      )}
    >
      {tone && <StatusDot tone={tone} size="lg" label="" className="pointer-events-none" />}
      {glyph}
      {Icon && <Icon aria-hidden="true" size={28} className="shrink-0 text-ink" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-lead font-semibold">{label}</span>
        {description && <span className="text-body text-muted">{description}</span>}
      </span>
      {selected && (
        <>
          <CircleCheck
            aria-hidden="true"
            size={28}
            className={cx('shrink-0 text-ink', stacked && 'absolute top-3 right-3')}
            strokeWidth={2.25}
          />
          <span className="sr-only">{strings.answerTile.selected}</span>
        </>
      )}
    </button>
  )
}

export interface AnswerTileGroupProps {
  /** The question, shown above the tiles and used as the group's name. */
  label: ReactNode
  /** Hide the label visually (still read by screen readers), e.g. when a Card title already asks. */
  hideLabel?: boolean
  /** stack: one column (mother default). pair: always two columns. grid: 2 to 3 columns on wider screens. */
  layout?: 'stack' | 'pair' | 'grid'
  children: ReactNode
  className?: string
}

export function AnswerTileGroup({ label, hideLabel = false, layout = 'stack', children, className }: AnswerTileGroupProps) {
  const labelId = useId()
  return (
    <div role="group" aria-labelledby={labelId} className={className}>
      <p id={labelId} className={cx('mb-3 font-heading text-lead text-ink', hideLabel && 'sr-only')}>
        {label}
      </p>
      <div className={cx('grid gap-3', layout === 'pair' && 'grid-cols-2', layout === 'grid' && 'sm:grid-cols-2 lg:grid-cols-3')}>{children}</div>
    </div>
  )
}
