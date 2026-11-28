import type { StatusTone } from '@/domain'
import { cx } from './cx'
import { strings } from './strings'

export type StatusDotSize = 'sm' | 'md' | 'lg'

export interface StatusDotProps {
  tone: StatusTone
  size?: StatusDotSize
  /** Accessible name; defaults to the shared tone word ("Not sure"). Pass "" when a word sits next to the dot (decorative). */
  label?: string
  className?: string
}

const pixels: Record<StatusDotSize, number> = { sm: 14, md: 18, lg: 28 }

/**
 * THE status indicator (mother phone, nurse list, history). Colour is never the
 * only signal: each tone also has its own shape.
 * - okay: solid sage disc
 * - not-sure: half-filled apricot disc
 * - not-okay: solid plum disc inside a plum ring (target)
 * - missed: hollow ring, no fill
 * - urgent: solid red disc with a "!"
 * Light fills get a thin ink outline so the shape holds 3:1 against the card.
 */
export function StatusDot({ tone, size = 'md', label, className }: StatusDotProps) {
  const px = pixels[size]
  const name = label ?? strings.tone[tone]
  const a11y = name === '' ? { 'aria-hidden': true as const } : { role: 'img', 'aria-label': name }
  return (
    <svg
      {...a11y}
      focusable="false"
      viewBox="0 0 24 24"
      width={px}
      height={px}
      data-tone={tone}
      className={cx('inline-block shrink-0 align-middle', className)}
    >
      {tone === 'okay' && <circle cx="12" cy="12" r="10" className="fill-sage stroke-ink" strokeWidth={1.5} />}
      {tone === 'not-sure' && (
        <>
          <circle cx="12" cy="12" r="10" className="fill-card" />
          <path d="M12 2 A10 10 0 0 0 12 22 Z" className="fill-apricot" />
          <circle cx="12" cy="12" r="10" className="fill-none stroke-ink" strokeWidth={1.5} />
          <line x1="12" y1="2" x2="12" y2="22" className="stroke-ink" strokeWidth={1.5} />
        </>
      )}
      {tone === 'not-okay' && (
        <>
          <circle cx="12" cy="12" r="10.25" className="fill-none stroke-plum" strokeWidth={2.5} />
          <circle cx="12" cy="12" r="6" className="fill-plum" />
        </>
      )}
      {tone === 'missed' && (
        <circle cx="12" cy="12" r="9.5" className="fill-none stroke-muted" strokeWidth={2.5} />
      )}
      {tone === 'urgent' && (
        <>
          <circle cx="12" cy="12" r="11" className="fill-urgent" />
          <rect x="10.75" y="5.5" width="2.5" height="8.5" rx="1.25" className="fill-on-urgent" />
          <circle cx="12" cy="17.5" r="1.6" className="fill-on-urgent" />
        </>
      )}
    </svg>
  )
}

export interface StatusChipProps {
  tone: StatusTone
  /** Visible word; defaults to the shared tone word. */
  label?: string
  size?: StatusDotSize
  className?: string
}

/** Dot plus word, for lists ("Not sure"). The word is the accessible name; the dot is decorative here. */
export function StatusChip({ tone, label, size = 'md', className }: StatusChipProps) {
  const word = label ?? strings.tone[tone]
  return (
    <span data-tone={tone} className={cx('inline-flex items-center gap-2 font-body text-body text-ink', className)}>
      <StatusDot tone={tone} size={size} label="" />
      <span>{word}</span>
    </span>
  )
}
