import { CircleCheck, MessageSquareText } from 'lucide-react'
import type { CircleMember, CircleMessage, IsoDate } from '@/domain'
import { Avatar } from '@/ui'
import { circleRows, shortWhen } from './nurseView'
import { nurseStrings as t } from './strings'

export interface CirclePanelProps {
  motherId: string
  today: IsoDate
  members: readonly CircleMember[]
  messages: readonly CircleMessage[]
}

/**
 * Her circle in one line per person: who, and their newest nudge ("Texted 10:02 a.m.",
 * "Checked on her 10:15 a.m."). Never her answers: the circle carries no health details.
 */
export function CirclePanel({ motherId, today, members, messages }: CirclePanelProps) {
  const rows = circleRows(members, messages, motherId)
  const c = t.circle
  return (
    <section aria-labelledby="nurse-circle-heading" className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-soft">
      <h3 id="nurse-circle-heading" className="font-heading text-lead">
        {c.heading}
      </h3>
      {rows.length === 0 ? (
        <p className="text-body text-muted">{c.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map(({ member, canNudge, latest }, i) => (
            <li key={member.id} className="flex items-center gap-3 text-body">
              <Avatar name={member.name} tone={i % 2 === 0 ? 'apricot' : 'sage'} className="size-9 text-body" />
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{member.name}</span>
                <span className="text-small text-muted"> · {c.relationship[member.relationship]}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-small">
                {latest?.acknowledgedAt ? (
                  <>
                    <CircleCheck aria-hidden="true" size={16} className="shrink-0" />
                    <span className="font-semibold">{c.checked(shortWhen(latest.acknowledgedAt, today))}</span>
                  </>
                ) : latest ? (
                  <>
                    <MessageSquareText aria-hidden="true" size={16} className="shrink-0" />
                    {c.texted(shortWhen(latest.at, today))}
                  </>
                ) : (
                  <span className="text-muted">{canNudge ? c.notTexted : c.noNurseTexts}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
