import type { LucideIcon } from 'lucide-react'
import { CalendarCheck, Eye, Hospital, Phone, Users } from 'lucide-react'
import type { Mother, Nurse, NurseAction, NurseActionKind } from '@/domain'
import { dayAfterBirth, toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { cx } from '@/ui'
import { motherStrings as t } from './strings'

const kindIcons: Record<NurseActionKind, LucideIcon> = {
  called: Phone,
  'booked-visit': CalendarCheck,
  'sent-in': Hospital,
  reviewed: Eye,
  'asked-circle': Users,
}

/** The latest words her nurse wrote for her ("Priya will call you", "Come in"). Only `noteToMother` is ever shown. */
export function NurseNote({ action, nurse, mother }: { action: NurseAction; nurse: Nurse | undefined; mother: Mother }) {
  const Icon = kindIcons[action.kind]
  const day = dayAfterBirth(mother.birthDate, toIsoDate(new Date(action.at)))
  const strong = action.kind === 'sent-in'
  return (
    <section
      aria-label={nurse ? t.nurseNote.title(nurse.name) : undefined}
      className={cx('flex items-start gap-4 rounded-card p-5 shadow-soft', strong ? 'bg-sheet text-on-sheet' : 'bg-card text-ink')}
    >
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-apricot text-on-accent"
      >
        <Icon size={24} />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        {nurse && <h2 className={cx('font-heading text-lead', strong ? 'text-on-sheet' : 'text-ink')}>{t.nurseNote.title(nurse.name)}</h2>}
        <p className="text-lead">{action.noteToMother}</p>
        <p className={cx('text-body', strong ? 'text-on-sheet-muted' : 'text-muted')}>{t.nurseNote.when(day, formatTimeOfDay(action.at))}</p>
      </div>
    </section>
  )
}
