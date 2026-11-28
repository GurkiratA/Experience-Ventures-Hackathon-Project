import type { IsoDate, NurseMessage } from '@/domain'
import { toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { cx } from '@/ui'
import { messageDayLabel } from './days'
import { messageStrings } from './strings'

const t = messageStrings.thread

export interface MessageThreadProps {
  /** Oldest first. */
  messages: NurseMessage[]
  /** Whose screen this is: their messages sit on the right. */
  viewer: 'mother' | 'nurse'
  /** "Priya" */
  nurseName?: string
  /** "Maya" */
  motherName?: string
  /** phone: the mother's phone (16px and up, roomy). compact: the nurse laptop. */
  density?: 'phone' | 'compact'
  /** Today on the demo clock, for "Today" and "Yesterday". */
  today: IsoDate
  /** Accessible name for the log. */
  label: string
}

/**
 * The thread between a mother and her nurse, grouped by day. The viewer's own messages are on
 * the right; a visually-hidden "You:" / "Nurse Priya:" / "Maya:" says who wrote each, never colour alone.
 */
export function MessageThread({ messages, viewer, nurseName, motherName, density = 'phone', today, label }: MessageThreadProps) {
  if (messages.length === 0) return null

  const days: { day: IsoDate; items: NurseMessage[] }[] = []
  for (const m of messages) {
    const day = toIsoDate(new Date(m.at))
    const last = days.at(-1)
    if (last?.day === day) last.items.push(m)
    else days.push({ day, items: [m] })
  }

  const phone = density === 'phone'
  const meta = phone ? 'text-body' : 'text-small'

  return (
    <div role="log" aria-label={label}>
      <ol className={cx('flex flex-col', phone ? 'gap-5' : 'gap-3')}>
        {days.map(({ day, items }) => (
          <li key={day} className={cx('flex flex-col', phone ? 'gap-3' : 'gap-2')}>
            <p className={cx('text-center font-semibold text-muted', meta)}>{messageDayLabel(day, today)}</p>
            <ol className={cx('flex flex-col', phone ? 'gap-3' : 'gap-2')}>
              {items.map((m) => {
                const mine = m.from === viewer
                const who = mine ? t.you : m.from === 'nurse' ? t.nurse(nurseName) : t.mother(motherName)
                return (
                  <li key={m.id} className={cx('flex max-w-[85%] flex-col gap-1', mine ? 'items-end self-end' : 'items-start self-start')}>
                    <p
                      className={cx(
                        'rounded-tile break-words whitespace-pre-wrap',
                        phone ? 'px-4 py-3 text-lead' : 'px-3 py-2 text-small',
                        mine ? 'rounded-br-md bg-primary text-on-primary' : 'rounded-bl-md border border-line bg-card text-ink',
                      )}
                    >
                      <span className="sr-only">{who} </span>
                      {m.text}
                    </p>
                    <p className={cx('px-2 text-muted', meta)}>{formatTimeOfDay(m.at)}</p>
                  </li>
                )
              })}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  )
}
