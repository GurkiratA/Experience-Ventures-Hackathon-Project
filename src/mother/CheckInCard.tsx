import { ArrowRight, CircleCheckBig, Clock, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { CheckIn, Nurse } from '@/domain'
import { isUrgent } from '@/rules'
import { cx } from '@/ui'
import { CARE_TEAM_LINE, EMERGENCY_LINE } from './careTeam'
import type { CheckInDue } from './checkInDue'
import { CHECK_IN_BASE } from './checkInFlow'
import { IN_APP } from './flowNav'
import { useMother } from './motherContext'
import { motherStrings as t } from './strings'
import { useUrgentCall } from './urgentCall'

/**
 * Today's check-in on her home: the biggest thing on the screen, in one of three
 * states. To do: one big Start button. Overdue: says so plainly, in apricot, still one
 * button. Done: a calm tick and who has it; nothing more to do, unless today's answers
 * met contact-now or 911 and she has not tapped Call yet: then the call button stays.
 * `children` is her week.
 */
export function CheckInCard({
  due,
  nurse,
  today,
  children,
}: {
  due: CheckInDue
  nurse: Nurse | undefined
  today: CheckIn | undefined
  children: ReactNode
}) {
  const { to } = useMother()
  const onCall = useUrgentCall()
  const outcome = today?.result?.outcome
  if (due === 'done' && today && outcome && isUrgent(outcome) && !today.callTappedAt) {
    const is911 = outcome === 'call-911'
    return (
      <section aria-labelledby="today-title" data-due="call" className="flex flex-col gap-4 rounded-card bg-urgent p-5 text-on-urgent shadow-soft">
        <h2 id="today-title" className="font-heading text-heading">
          {is911 ? t.outcome.call911 : t.met.title}
        </h2>
        <a
          href={is911 ? EMERGENCY_LINE.href : CARE_TEAM_LINE.href}
          onClick={() => onCall({ line: is911 ? '911' : 'care-team', checkInId: today.id })}
          className="inline-flex min-h-[72px] w-full items-center justify-center gap-3 rounded-button bg-urgent-button px-6 font-heading text-heading text-on-urgent-button no-underline focus-visible:outline-on-urgent"
        >
          <Phone aria-hidden="true" size={28} className="shrink-0" />
          {is911 ? t.outcome.call911 : t.outcome.callCareTeam}
        </a>
      </section>
    )
  }
  if (due === 'done') {
    return (
      <section aria-labelledby="today-title" data-due="done" className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-soft">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sage text-on-accent">
            <CircleCheckBig size={32} strokeWidth={2.25} />
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 id="today-title" className="font-heading text-heading">
              {t.today.done}
            </h2>
            <p className="text-lead">{nurse ? t.today.nurseHasIt(nurse.name) : t.today.careTeamHasIt}</p>
          </div>
        </div>
        {children}
      </section>
    )
  }
  const overdue = due === 'overdue'
  return (
    <section
      aria-labelledby="today-title"
      data-due={due}
      className={cx('flex flex-col gap-4 rounded-card bg-card p-5 shadow-soft', overdue && 'border-[3px] border-apricot')}
    >
      <div className="flex items-center gap-3">
        {overdue && (
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-apricot text-on-accent">
            <Clock size={24} strokeWidth={2.25} />
          </span>
        )}
        <h2 id="today-title" className="font-heading text-heading">
          {overdue ? t.today.overdue : t.today.title}
        </h2>
      </div>
      {children}
      <Link
        to={to(CHECK_IN_BASE)}
        state={IN_APP}
        className="inline-flex min-h-[72px] w-full items-center justify-center gap-3 rounded-button bg-primary px-6 font-heading text-heading text-on-primary no-underline shadow-soft hover:brightness-95"
      >
        {t.today.start}
        <ArrowRight aria-hidden="true" size={28} className="shrink-0" />
      </Link>
    </section>
  )
}
