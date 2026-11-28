import { Check, Lock, MessageSquareText } from 'lucide-react'
import { useId } from 'react'
import type { CircleMember, CircleMessage, CircleTask, IsoDate } from '@/domain'
import { Avatar } from '@/ui'
import { circleRows, longWhen } from './nurseView'
import { nurseStrings as t } from './strings'

export interface CirclePanelProps {
  motherId: string
  today: IsoDate
  members: readonly CircleMember[]
  messages: readonly CircleMessage[]
  tasks: readonly CircleTask[]
}

/**
 * Who is in her circle, what she allows each person, who has been texted and which
 * tasks they hold. Never her answers: the circle and this panel carry no health details.
 */
export function CirclePanel({ motherId, today, members, messages, tasks }: CirclePanelProps) {
  const headingId = useId()
  const rows = circleRows(members, messages, tasks, motherId)
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-soft">
      <h3 id={headingId} className="font-heading text-lead">
        {t.circle.heading}
      </h3>
      {rows.length === 0 ? (
        <p className="text-small text-muted">{t.circle.empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map(({ member, allows, nudges, tasks: memberTasks }, i) => (
            <li key={member.id} className="flex gap-3">
              <Avatar name={member.name} tone={i % 2 === 0 ? 'apricot' : 'sage'} className="size-9 text-body" />
              <div className="flex min-w-0 flex-col gap-1.5 text-small">
                <p>
                  <span className="font-semibold">{member.name}</span>
                  <span className="text-muted"> · {t.circle.relationship[member.relationship]}</span>
                </p>
                <ul aria-label={t.circle.allowsLabel(member.name)} className="flex flex-col gap-0.5">
                  {allows.map((k) => (
                    <li key={k} className="flex items-center gap-1.5">
                      <Check aria-hidden="true" size={14} className="shrink-0" />
                      {t.circle.allows[k]}
                    </li>
                  ))}
                  {!member.consent.canBeAskedToHelp && (
                    <li className="flex items-center gap-1.5 text-muted">
                      <Lock aria-hidden="true" size={14} className="shrink-0" />
                      {t.circle.noTasks(member.name)}
                    </li>
                  )}
                </ul>
                {nudges.length > 0 ? (
                  <ul className="flex flex-col gap-0.5">
                    {nudges.map((n) => (
                      <li key={n.id} className="flex items-start gap-1.5 font-semibold">
                        <MessageSquareText aria-hidden="true" size={14} className="mt-0.5 shrink-0" />
                        <span>
                          {t.circle.nudged[n.reason]} <span className="font-normal text-muted">· {longWhen(n.at, today)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted">{t.circle.notNudged}</p>
                )}
                {memberTasks.map((task) => (
                  <p key={task.id}>
                    {t.circle.task(task.text)} <span className="text-muted">· {t.circle.taskStatus[task.status]}</span>
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-line pt-3 text-small text-muted">{t.circle.privacy}</p>
    </section>
  )
}
