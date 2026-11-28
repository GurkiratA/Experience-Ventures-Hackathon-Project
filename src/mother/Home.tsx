import type { LucideIcon } from 'lucide-react'
import { Brain, ChevronRight, Droplet, IdCard, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { dayFor, firstName, latestNurseActionForMother, nurseById, useNow, useSnapshot, useToday } from '@/data'
import { formatClockTime } from '@/lib/format'
import type { CareTeamPerson } from '@/ui'
import { CareTeamSheet, Logo, WeekBar } from '@/ui'
import { audienceFor } from './audience'
import { CheckInCard } from './CheckInCard'
import { IN_APP } from './flowNav'
import { MotherFrame } from './MotherFrame'
import { useMother } from './motherContext'
import { NightSwitch } from './NightSwitch'
import { NurseNote } from './NurseNote'
import { motherStrings as t } from './strings'

/** A nurse note newer than this sits above the check-in; an older one sits below it, so the answer tiles stay on screen. */
const FRESH_NOTE_MS = 36 * 60 * 60 * 1000

/** /mother — her home: today's check-in, the two checks, her nurse's latest word, and who reads her answer. */
export function Home() {
  const { mother, to } = useMother()
  const snapshot = useSnapshot()
  const today = useToday()
  const now = useNow()
  const nurse = nurseById(snapshot, mother.nurseId)
  const note = latestNurseActionForMother(snapshot, mother.id)
  const who = audienceFor(snapshot, mother.id)
  const noteCard = note?.noteToMother ? <NurseNote action={note} nurse={nurse} mother={mother} /> : null
  const noteIsFresh = note !== undefined && now.getTime() - new Date(note.at).getTime() < FRESH_NOTE_MS

  const team: CareTeamPerson[] = [
    ...(nurse
      ? [{ name: t.careTeam.nurseName(nurse.name), detail: t.careTeam.readsBy(formatClockTime(nurse.readsBy)), avatarTone: 'apricot' as const }]
      : []),
    ...[...new Set([...who.nudgedIfQuiet, ...who.seeCheckIn])].map((m) => ({
      name: m.name,
      detail: m.consent.nudgeIfQuiet ? t.careTeam.ifYouGoQuiet : t.careTeam.seesCheckIn,
      avatarTone: 'sage' as const,
    })),
  ]

  return (
    <MotherFrame>
      <main className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-8">
        <header className="flex items-center justify-between gap-3">
          <Logo height={32} />
          <NightSwitch />
        </header>

        <div className="flex flex-col gap-4">
          <h1 className="font-heading text-title">{t.greeting(firstName(mother))}</h1>
          <WeekBar day={dayFor(mother, today)} />
        </div>

        {noteIsFresh && noteCard}

        <CheckInCard mother={mother} />

        {!noteIsFresh && noteCard}

        <section aria-labelledby="checks-title" className="flex flex-col gap-3">
          <div>
            <h2 id="checks-title" className="font-heading text-heading">
              {t.checks.title}
            </h2>
            <p className="text-body text-muted">{t.checks.hint}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <CheckTile to={to('/mother/bleeding')} icon={Droplet} label={t.checks.bleeding} />
            <CheckTile to={to('/mother/headache')} icon={Brain} label={t.checks.headache} />
          </div>
        </section>

        <nav aria-label={t.links.circle} className="flex flex-col gap-3">
          <RowLink to={to('/mother/circle')} icon={Users}>
            {t.links.circle}
          </RowLink>
          <RowLink to={to('/mother/er')} icon={IdCard}>
            {t.links.recentBirth}
          </RowLink>
        </nav>
      </main>
      <CareTeamSheet people={team} />
    </MotherFrame>
  )
}

function CheckTile({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      to={to}
      state={IN_APP}
      className="flex min-h-tile flex-col justify-between gap-3 rounded-tile border-2 border-line bg-card p-4 text-ink no-underline shadow-soft hover:border-muted"
    >
      <Icon aria-hidden="true" size={32} className="shrink-0" />
      <span className="text-lead font-semibold">{label}</span>
    </Link>
  )
}

function RowLink({ to, icon: Icon, children }: { to: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <Link
      to={to}
      state={IN_APP}
      className="flex min-h-tap items-center gap-3 rounded-tile bg-card px-4 py-3 text-lead font-semibold text-ink no-underline hover:brightness-95"
    >
      <Icon aria-hidden="true" size={24} className="shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight aria-hidden="true" size={24} className="shrink-0 text-muted" />
    </Link>
  )
}
