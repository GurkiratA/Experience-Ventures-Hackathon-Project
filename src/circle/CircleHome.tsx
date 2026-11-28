import { Check, CircleCheck, CircleDashed, HandHeart, MessageSquareText } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef } from 'react'
import { NavLink, Route, Routes, useSearchParams } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import type { CircleMember, CircleMessage, Mother } from '@/domain'
import {
  DEMO_IDS,
  checkInOn,
  circleMemberById,
  firstName,
  latestNudgeForMember,
  messagesForMember,
  motherById,
  useSnapshot,
  useStore,
  useToday,
} from '@/data'
import { toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { Button, Logo, cx } from '@/ui'
import { useKeepSearch } from './navigation'
import { TextBubble } from './parts'
import { PresenterPanel } from './PresenterPanel'
import { circleStrings } from './strings'
import { dayLabel, whenLabel } from './when'

const t = circleStrings.helper

/**
 * `/circle`: the phone of one person in her circle (Sam by default, `?member=` for another).
 * A plain text thread (the stand-in for real texts) and a Help page with the latest nudge to check on her.
 * Only what was addressed to this person: never her answers, reports or outcomes.
 */
export function CircleHome() {
  usePageTitle(t.pageTitle)
  const [params] = useSearchParams()
  const memberId = params.get('member') ?? DEMO_IDS.sam
  const snapshot = useSnapshot()
  const member = circleMemberById(snapshot, memberId)
  const mother = member && motherById(snapshot, member.motherId)

  if (!member || !mother) {
    return (
      <Shell>
        <p className="px-4 py-8 text-body text-ink">{t.notFound}</p>
      </Shell>
    )
  }

  const nudge = latestNudgeForMember(snapshot, member.id)

  return (
    <Shell>
      <header className="sticky top-0 z-10 flex flex-col gap-3 bg-ground px-4 pt-5 pb-3">
        <h1 className="font-heading text-heading">{t.heading(member.name)}</h1>
        <Tabs newNudge={!!nudge && !nudge.acknowledgedAt} />
      </header>
      <main className="flex flex-1 flex-col px-4 pb-6">
        <Routes>
          <Route index element={<Thread member={member} />} />
          <Route path="help" element={<HelpPage member={member} mother={mother} />} />
        </Routes>
      </main>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh justify-center bg-ground font-body text-ink">
      <div className="flex min-h-dvh w-full max-w-[430px] flex-col">
        {children}
        <div className="px-4 pb-6">
          <PresenterPanel />
        </div>
      </div>
    </div>
  )
}

function Tabs({ newNudge }: { newNudge: boolean }) {
  const keep = useKeepSearch()
  const tab = ({ isActive }: { isActive: boolean }) =>
    cx(
      'flex min-h-tap flex-1 items-center justify-center gap-2 rounded-button px-3 text-lead font-semibold',
      isActive ? 'bg-primary text-on-primary' : 'border border-line bg-card text-ink',
    )
  return (
    <nav aria-label={t.pageTitle} className="flex gap-2">
      <NavLink to={keep('/circle')} end className={tab}>
        <MessageSquareText aria-hidden="true" size={22} className="shrink-0" />
        {t.tabs.texts}
      </NavLink>
      <NavLink to={keep('/circle/help')} className={tab}>
        <HandHeart aria-hidden="true" size={22} className="shrink-0" />
        {t.tabs.help}
        {newNudge && <span className="rounded-full bg-apricot px-2 text-small font-semibold text-on-accent">{t.newBadge}</span>}
      </NavLink>
    </nav>
  )
}

/** The text thread, oldest first, grouped by day, like any phone's messages app. */
function Thread({ member }: { member: CircleMember }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const texts = messagesForMember(snapshot, member.id).reverse()
  const days: { day: string; items: typeof texts }[] = []
  for (const m of texts) {
    const day = toIsoDate(new Date(m.at))
    const last = days.at(-1)
    if (last?.day === day) last.items.push(m)
    else days.push({ day, items: [m] })
  }

  // Keep the newest text in view, inside this page only (scrollIntoView would also move a /demo parent page).
  const count = texts.length
  const seen = useRef(0)
  useLayoutEffect(() => {
    if (count === seen.current) return
    seen.current = count
    const root = document.scrollingElement
    if (root && root.scrollHeight > window.innerHeight) window.scrollTo({ top: root.scrollHeight })
  }, [count])

  return (
    <section aria-labelledby="thread-sender" className="flex flex-col gap-4">
      <div className="flex items-center gap-3 border-b border-line pb-3">
        <span aria-hidden="true" className="shrink-0">
          <Logo variant="mark" height={44} />
        </span>
        <span className="flex min-w-0 flex-col">
          <h2 id="thread-sender" className="font-heading text-lead">
            {t.sender}
          </h2>
          <span className="text-small text-muted">{t.senderNote}</span>
        </span>
      </div>
      {texts.length === 0 ? (
        <p className="text-body text-muted">{t.noTexts}</p>
      ) : (
        <ol role="log" aria-labelledby="thread-sender" className="flex flex-col gap-5">
          {days.map(({ day, items }) => (
            <li key={day} className="flex flex-col gap-3">
              <p className="text-center text-small font-semibold text-muted">{dayLabel(day, today)}</p>
              <ol className="flex flex-col gap-3">
                {items.map((m) => (
                  <li key={m.id}>
                    <TextBubble text={m.text} time={formatTimeOfDay(m.at)} />
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** The latest nudge to this person and, if she allows it, whether she checked in today. */
function HelpPage({ member, mother }: { member: CircleMember; mother: Mother }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const name = firstName(mother)
  const nudge = latestNudgeForMember(snapshot, member.id)
  const checkIn = checkInOn(snapshot, mother.id, today)
  const checkedIn = !!checkIn && checkIn.status !== 'missed'

  return (
    <section aria-label={t.tabs.help} className="flex flex-col gap-4">
      {member.consent.seesCheckInStatus && (
        <p className="flex items-center gap-3 rounded-tile bg-card px-4 py-3 text-body shadow-soft">
          {checkedIn ? (
            <CircleCheck aria-hidden="true" size={22} className="shrink-0" />
          ) : (
            <CircleDashed aria-hidden="true" size={22} className="shrink-0" />
          )}
          {checkedIn ? t.checkedIn(name) : t.notCheckedIn(name)}
        </p>
      )}
      {nudge ? (
        <NudgeCard nudge={nudge} today={today} />
      ) : (
        <p className="rounded-card bg-card p-6 text-lead font-semibold shadow-soft">{t.nothingAsked}</p>
      )}
    </section>
  )
}

/** One nudge, as sent, with one button: "I've checked on her". */
function NudgeCard({ nudge, today }: { nudge: CircleMessage; today: string }) {
  const store = useStore()
  const done = nudge.acknowledgedAt

  return (
    <article aria-label={t.nudgeLabel} className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-soft">
      <div className="flex items-start gap-3">
        <HandHeart aria-hidden="true" size={26} className="mt-0.5 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-lead font-semibold">{nudge.text}</p>
          <p className="text-body text-muted">{t.sent(whenLabel(nudge.at, today))}</p>
        </div>
      </div>
      <div aria-live="polite">
        {done ? (
          <p className="flex items-center gap-2 text-lead font-semibold">
            <CircleCheck aria-hidden="true" size={24} className="shrink-0" />
            <span>
              {t.checkedOn} <span className="font-normal text-muted">· {whenLabel(done, today)}</span>
            </span>
          </p>
        ) : (
          <Button fullWidth icon={Check} onClick={() => void store.acknowledgeCircleMessage({ messageId: nudge.id })}>
            {t.acknowledge}
          </Button>
        )}
      </div>
    </article>
  )
}
