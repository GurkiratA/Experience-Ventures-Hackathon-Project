import { cx } from './cx'
import { strings } from './strings'

export type AvatarTone = 'apricot' | 'sage'

export interface AvatarProps {
  name: string
  tone: AvatarTone
  className?: string
}

const avatarTones: Record<AvatarTone, string> = { apricot: 'bg-apricot', sage: 'bg-sage' }

/** Initial letter in a round apricot or sage circle. Decorative: the name is always shown beside it. */
export function Avatar({ name, tone, className }: AvatarProps) {
  const initial = name.trim().replace(/^(nurse|dr\.?|doctor)\s+/i, '').charAt(0).toUpperCase()
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full font-heading text-lead font-semibold text-on-accent',
        avatarTones[tone],
        className,
      )}
    >
      {initial}
    </span>
  )
}

export interface CareTeamPerson {
  name: string
  /** When or why they read her check-in, e.g. "Reads by 9 a.m.", "If you go quiet". */
  detail: string
  avatarTone: AvatarTone
}

export interface CareTeamSheetProps {
  people: CareTeamPerson[]
  title?: string
  className?: string
}

/** Plum sheet pinned to the bottom of its scroll container (sticky, so it works inside a phone frame). */
export function CareTeamSheet({ people, title = strings.careTeam.title, className }: CareTeamSheetProps) {
  return (
    <aside
      aria-label={title}
      className={cx('sticky bottom-0 z-10 rounded-t-card bg-sheet px-6 pt-5 pb-6 font-body text-on-sheet', className)}
    >
      <h2 className="mb-3 font-heading text-lead text-on-sheet">{title}</h2>
      <ul className="flex flex-col gap-3">
        {people.map((person) => (
          <li key={person.name} className="flex items-center gap-3">
            <Avatar name={person.name} tone={person.avatarTone} />
            <span className="flex min-w-0 flex-col">
              <span className="text-body font-semibold">{person.name}</span>
              <span className="text-body text-on-sheet-muted">{person.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  )
}
