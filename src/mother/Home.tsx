import type { LucideIcon } from 'lucide-react'
import { Bandage, Brain, Droplet, MessageCircle } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { checkInOn, checkInsFor, dayFor, firstName, hasUnreadNurseReply, nurseById, useNow, useSnapshot, useToday } from '@/data'
import { cx } from '@/ui'
import { CheckInCard } from './CheckInCard'
import { checkInDue, weekDots } from './checkInDue'
import { readCheckInDraft, writeCheckInDraft } from './checkInDraft'
import { IN_APP } from './flowNav'
import { MoreMenu } from './MoreMenu'
import { MotherFrame } from './MotherFrame'
import { useMother } from './motherContext'
import { recentActionForHer } from './nurseLine'
import { NurseNote } from './NurseNote'
import { motherStrings as t } from './strings'
import { WeekDots } from './WeekDots'

/**
 * /mother: her home, one phone screen with no scrolling. Today's check-in is the
 * biggest thing on it; below it, one line when her nurse has just done something for
 * her, the single checks for "something not right?", and "Ask your nurse".
 */
export function Home() {
  const { mother, to } = useMother()
  const snapshot = useSnapshot()
  const today = useToday()
  const now = useNow()
  const nurse = nurseById(snapshot, mother.nurseId)
  const history = checkInsFor(snapshot, mother.id)
  const action = recentActionForHer(snapshot.nurseActions, mother.id, now)
  const cSection = mother.birthType === 'c-section'
  const unread = hasUnreadNurseReply(snapshot, mother.id)

  // Back on home means she has left any single check the check-in sent her to.
  useEffect(() => {
    const draft = readCheckInDraft(mother.id, today, snapshot.seededAt)
    if (!draft.awaiting) return
    const rest = { ...draft }
    delete rest.awaiting
    writeCheckInDraft(mother.id, rest)
  }, [mother.id, today, snapshot.seededAt])

  return (
    <MotherFrame>
      <main className="flex flex-1 flex-col gap-5 px-4 pt-5 pb-6">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-title">{t.greeting(firstName(mother))}</h1>
            <p className="text-lead font-semibold text-muted">{t.day(dayFor(mother, today))}</p>
          </div>
          <MoreMenu />
        </header>

        <CheckInCard due={checkInDue(mother, history, today, now)} nurse={nurse} today={checkInOn(snapshot, mother.id, today)}>
          <WeekDots days={weekDots(mother, history, today)} />
        </CheckInCard>

        {action && nurse && <NurseNote action={action} nurse={nurse} to={to('/mother/ask')} />}

        <section aria-labelledby="checks-title" className="flex flex-col gap-3">
          <h2 id="checks-title" className="font-heading text-heading">
            {t.checks.title}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <CheckTile to={to('/mother/bleeding')} icon={Droplet} label={t.checks.bleeding} />
            <CheckTile to={to('/mother/headache')} icon={Brain} label={t.checks.headache} />
            {cSection && <CheckTile to={to('/mother/incision')} icon={Bandage} label={t.checks.incision} />}
            <CheckTile to={to('/mother/ask')} icon={MessageCircle} label={t.checks.other} className={cSection ? undefined : 'col-span-2'} />
          </div>
        </section>

        <Link
          to={to('/mother/ask')}
          state={IN_APP}
          aria-label={unread ? t.askUnread : undefined}
          className="mt-auto inline-flex min-h-tap w-full items-center justify-center gap-3 rounded-button border-2 border-line bg-card px-6 text-lead font-semibold text-ink no-underline hover:border-muted"
        >
          <MessageCircle aria-hidden="true" size={22} className="shrink-0" />
          {t.ask}
          {unread && <span aria-hidden="true" data-unread="" className="size-3 shrink-0 rounded-full bg-apricot" />}
        </Link>
      </main>
    </MotherFrame>
  )
}

function CheckTile({ to, icon: Icon, label, className }: { to: string; icon: LucideIcon; label: string; className?: string }) {
  return (
    <Link
      to={to}
      state={IN_APP}
      className={cx(
        'flex min-h-[76px] items-center gap-3 rounded-tile border-2 border-line bg-card px-4 py-3 text-ink no-underline hover:border-muted',
        className,
      )}
    >
      <Icon aria-hidden="true" size={30} className="shrink-0" />
      <span className="text-lead leading-tight font-semibold">{label}</span>
    </Link>
  )
}
