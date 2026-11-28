import { ListOrdered } from 'lucide-react'
import { usePageTitle } from '@/app/usePageTitle'
import { DEMO_IDS, checkInOn, dayFor, nurseById, useSnapshot, useToday } from '@/data'
import { addDays } from '@/lib/dates'
import { buildNurseQueue, toneForCheckIn } from '@/rules'
import { Logo, StatusChip, StatusDot } from '@/ui'
import { nurseStrings as t } from './strings'

/**
 * Placeholder for the nurse screen (owned by the nurse feature area).
 * Shows the urgency-sorted list from src/rules/queue.ts, live from the store.
 */
export function NurseHome() {
  usePageTitle(t.pageTitle)
  const snapshot = useSnapshot()
  const today = useToday()
  const nurse = nurseById(snapshot, DEMO_IDS.priya)
  const queue = buildNurseQueue({ ...snapshot, today })
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

  return (
    <div className="flex min-h-dvh bg-ground font-body text-ink">
      <nav className="flex w-56 shrink-0 flex-col gap-6 bg-sheet px-5 py-6 text-on-sheet" aria-label={t.pageTitle}>
        <Logo variant="on-dark" height={32} />
        <p className="flex items-center gap-2 text-body font-semibold">
          <ListOrdered aria-hidden="true" size={18} />
          {t.rail.list}
        </p>
        {nurse && <p className="mt-auto text-small text-on-sheet-muted">{t.rail.signedInAs(nurse.name)}</p>}
      </nav>
      <main className="flex min-w-0 flex-1 flex-col gap-5 px-6 py-6">
        <header className="flex flex-col gap-1">
          <h1 className="font-heading text-heading">{t.heading}</h1>
          <p className="text-small text-muted">{t.intro}</p>
        </header>
        <ol className="flex flex-col gap-2">
          {queue.map((entry) => (
            <li
              key={entry.mother.id}
              className="grid grid-cols-[8.5rem_8rem_4rem_minmax(0,1fr)_auto] items-center gap-x-4 rounded-tile border border-line bg-card px-4 py-3"
            >
              <StatusChip tone={entry.tone} />
              <span className="truncate font-heading text-lead">{entry.mother.name}</span>
              <span className="text-small text-muted">{t.day(dayFor(entry.mother, today))}</span>
              <span className="text-small">{entry.reasons.map((r) => t.reasons[r]).join(' · ')}</span>
              <span className="flex items-center gap-1" role="group" aria-label={t.history}>
                {week.map((date) => {
                  if (date < entry.mother.dischargeDate) return <span key={date} className="size-3" />
                  const c = checkInOn(snapshot, entry.mother.id, date)
                  return <StatusDot key={date} size="sm" tone={c ? toneForCheckIn(c.status) : 'missed'} />
                })}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-small text-muted">{t.comingSoon}</p>
      </main>
    </div>
  )
}
