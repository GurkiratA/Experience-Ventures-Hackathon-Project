import { Check, HandHeart, MessageSquareText } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { appStrings } from '@/app/strings'
import { usePageTitle } from '@/app/usePageTitle'
import {
  DEMO_IDS,
  checkInOn,
  circleMemberById,
  firstName,
  messagesForMember,
  motherById,
  tasksForMember,
  useSnapshot,
  useStore,
  useToday,
} from '@/data'
import { formatTimeOfDay } from '@/lib/format'
import { Button, Card } from '@/ui'
import { circleStrings as t } from './strings'

/**
 * Placeholder for the circle view (owned by the circle feature area): the texts and
 * tasks addressed to one person, never her answers or reports.
 */
export function CircleHome() {
  usePageTitle(t.pageTitle)
  const [params] = useSearchParams()
  const memberId = params.get('member') ?? DEMO_IDS.sam
  const snapshot = useSnapshot()
  const store = useStore()
  const today = useToday()
  const member = circleMemberById(snapshot, memberId)
  const mother = member && motherById(snapshot, member.motherId)

  if (!member || !mother) {
    return <p className="p-6 text-body text-ink">{t.notFound}</p>
  }

  const name = firstName(mother)
  const checkedIn = checkInOn(snapshot, mother.id, today)
  const texts = messagesForMember(snapshot, member.id)
  const tasks = tasksForMember(snapshot, member.id)

  return (
    <div className="flex min-h-dvh justify-center bg-ground font-body text-ink">
      <main className="flex w-full max-w-[430px] flex-col gap-6 px-4 pb-8 pt-6">
        <header className="flex flex-col gap-2">
          <h1 className="font-heading text-title">{t.heading(member.name)}</h1>
          {member.consent.seesCheckInStatus && (
            <p className="text-body text-muted">
              {checkedIn && checkedIn.status !== 'missed' ? t.checkedIn(name) : t.notCheckedIn(name)}
            </p>
          )}
        </header>

        <Card title={t.tasks}>
          {tasks.length === 0 ? (
            <p className="text-body text-muted">{t.noTasks}</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {tasks.map((task) => (
                <li key={task.id} className="flex flex-col gap-3">
                  <p className="flex items-start gap-2 text-body">
                    <HandHeart aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
                    {task.text}
                  </p>
                  <p className="text-small text-muted">{t.taskStatus[task.status]}</p>
                  {task.status === 'open' && (
                    <Button onClick={() => void store.setCircleTaskStatus({ taskId: task.id, status: 'accepted' })}>
                      {t.accept}
                    </Button>
                  )}
                  {task.status === 'accepted' && (
                    <Button
                      variant="secondary"
                      icon={Check}
                      onClick={() => void store.setCircleTaskStatus({ taskId: task.id, status: 'done' })}
                    >
                      {t.done}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <section className="flex flex-col gap-3" aria-labelledby="circle-texts">
          <h2 id="circle-texts" className="flex items-center gap-2 font-heading text-heading">
            <MessageSquareText aria-hidden="true" size={22} />
            {t.texts}
          </h2>
          <p className="text-small text-muted">{t.textsFrom(appStrings.productName)}</p>
          {texts.length === 0 ? (
            <p className="text-body text-muted">{t.noTexts}</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {texts.map((m) => (
                <li key={m.id} className="rounded-tile bg-card px-4 py-3 shadow-soft">
                  <p className="text-body">{m.text}</p>
                  <p className="mt-1 text-small text-muted">{formatTimeOfDay(m.at)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
        <p className="text-body text-muted">{t.comingSoon}</p>
      </main>
    </div>
  )
}
