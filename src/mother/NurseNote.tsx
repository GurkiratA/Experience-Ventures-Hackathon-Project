import type { LucideIcon } from 'lucide-react'
import { CalendarCheck, ChevronRight, Hospital, Phone } from 'lucide-react'
import { Link } from 'react-router'
import type { Nurse, NurseAction, NurseActionKind } from '@/domain'
import { cx } from '@/ui'
import { IN_APP } from './flowNav'
import { motherStrings as t } from './strings'

const kindIcons: Record<NurseActionKind, LucideIcon> = {
  called: Phone,
  'booked-visit': CalendarCheck,
  'sent-in': Hospital,
  reviewed: Phone,
  messaged: Phone,
  'nudged-circle': Phone,
}

/**
 * One tappable line under today's check-in: what her nurse just did for her (see
 * recentActionForHer). Only `noteToMother` is ever shown, never the nurse's own note.
 * Opens "Ask your nurse" so she can answer.
 */
export function NurseNote({ action, nurse, to }: { action: NurseAction; nurse: Nurse; to: string }) {
  const Icon = kindIcons[action.kind]
  const fallback = t.nurseLine.fallback[action.kind as keyof typeof t.nurseLine.fallback]
  const words = action.noteToMother ?? fallback?.(nurse.name) ?? ''
  const strong = action.kind === 'sent-in'
  return (
    <Link
      to={to}
      state={IN_APP}
      aria-label={t.nurseLine.label(nurse.name, words)}
      className={cx(
        'flex min-h-tap items-center gap-3 rounded-tile px-4 py-3 no-underline shadow-soft',
        strong ? 'bg-sheet text-on-sheet' : 'bg-card text-ink',
      )}
    >
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-apricot text-on-accent">
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1 line-clamp-2 text-lead leading-snug font-semibold">{words}</span>
      <ChevronRight aria-hidden="true" size={22} className={cx('shrink-0', strong ? 'text-on-sheet-muted' : 'text-muted')} />
    </Link>
  )
}
