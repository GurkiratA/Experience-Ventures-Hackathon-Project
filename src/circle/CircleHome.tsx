import type { LucideIcon } from 'lucide-react'
import { Check, CircleCheck, CircleDashed, HandHeart, MessageSquareText, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, Route, Routes, useSearchParams } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import type { CircleMember, CircleTask, CircleTaskStatus, Mother } from '@/domain'
import {
  DEMO_IDS,
  checkInOn,
  circleMemberById,
  firstName,
  messagesForMember,
  motherById,
  nurseById,
  tasksForMember,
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
 * A plain text thread (the stand-in for real texts) and a page of tasks her nurse handed over.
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

  const open = tasksForMember(snapshot, member.id).filter((task) => task.status === 'open' || task.status === 'accepted').length

  return (
    <Shell>
      <header className="sticky top-0 z-10 flex flex-col gap-3 bg-ground px-4 pt-5 pb-3">
        <h1 className="font-heading text-heading">{t.heading(member.name)}</h1>
        <Tabs openTasks={open} />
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

function Tabs({ openTasks }: { openTasks: number }) {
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
        {openTasks > 0 && (
          <span className="rounded-full bg-apricot px-2 text-small font-semibold text-on-accent">{t.openTasks(openTasks)}</span>
        )}
      </NavLink>
    </nav>
  )
}

/** The text thread, oldest first, grouped by day, like any phone's messages app. */
function Thread({ member }: { member: CircleMember }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const keep = useKeepSearch()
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
                    <TextBubble text={m.text} time={formatTimeOfDay(m.at)}>
                      {m.taskId && (
                        <Link
                          to={keep('/circle/help')}
                          className="inline-flex min-h-11 items-center gap-2 rounded-button px-2 text-body font-semibold text-ink underline underline-offset-4"
                        >
                          <HandHeart aria-hidden="true" size={18} />
                          {t.openTask}
                        </Link>
                      )}
                    </TextBubble>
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

const statusIcons: Record<CircleTaskStatus, LucideIcon> = {
  open: CircleDashed,
  accepted: Check,
  done: CircleCheck,
  returned: Undo2,
}

/** Tasks her nurse handed over, open ones first, and (if she allows it) whether she checked in today. */
function HelpPage({ member, mother }: { member: CircleMember; mother: Mother }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const name = firstName(mother)
  const active = (task: CircleTask) => task.status === 'open' || task.status === 'accepted'
  const tasks = tasksForMember(snapshot, member.id)
  const sorted = [...tasks.filter(active), ...tasks.filter((task) => !active(task))]
  const checkIn = checkInOn(snapshot, mother.id, today)
  const checkedIn = !!checkIn && checkIn.status !== 'missed'

  return (
    <section aria-labelledby="help-heading" className="flex flex-col gap-4">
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
      <h2 id="help-heading" className="font-heading text-heading">
        {t.helpHeading}
      </h2>
      {sorted.length === 0 ? (
        <div className="flex flex-col gap-1 rounded-card bg-card p-6 shadow-soft">
          <p className="text-lead font-semibold">{t.noTasks}</p>
          <p className="text-body text-muted">{t.noTasksDetail(name)}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {sorted.map((task) => (
            <TaskCard key={task.id} task={task} today={today} />
          ))}
        </ul>
      )}
    </section>
  )
}

function TaskCard({ task, today }: { task: CircleTask; today: string }) {
  const store = useStore()
  const snapshot = useSnapshot()
  const nurse = nurseById(snapshot, task.createdBy)
  const StatusIcon = statusIcons[task.status]
  const set = (status: CircleTaskStatus) => void store.setCircleTaskStatus({ taskId: task.id, status })
  const finished = task.status === 'done' || task.status === 'returned'

  return (
    <li className={cx('flex flex-col gap-4 rounded-card bg-card p-5 shadow-soft', finished && 'shadow-none')}>
      <div className="flex items-start gap-3">
        <HandHeart aria-hidden="true" size={26} className="mt-0.5 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-lead font-semibold">{task.text}</p>
          <p className="text-small text-muted">
            {nurse ? t.from(nurse.name) : t.fromNurse}, {t.asked(whenLabel(task.createdAt, today))}
          </p>
        </div>
      </div>
      <p className="flex items-center gap-2 text-body font-semibold" aria-live="polite">
        <StatusIcon aria-hidden="true" size={20} className="shrink-0" />
        {t.taskStatus[task.status]}
      </p>
      {task.status === 'open' && (
        <div className="flex flex-col gap-2">
          <Button fullWidth icon={HandHeart} onClick={() => set('accepted')}>
            {t.accept}
          </Button>
          <Button variant="quiet" fullWidth onClick={() => set('returned')}>
            {t.cantDo}
          </Button>
        </div>
      )}
      {task.status === 'accepted' && (
        <div className="flex flex-col gap-2">
          <Button fullWidth icon={Check} onClick={() => set('done')}>
            {t.done}
          </Button>
          <Button variant="quiet" fullWidth onClick={() => set('returned')}>
            {t.cantDo}
          </Button>
        </div>
      )}
    </li>
  )
}
