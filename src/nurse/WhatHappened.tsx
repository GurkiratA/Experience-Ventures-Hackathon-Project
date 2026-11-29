import type { LucideIcon } from 'lucide-react'
import { ClipboardList, MessageCircleQuestion, MoonStar, Phone, UserX } from 'lucide-react'
import type { ReactNode } from 'react'
import type { IsoDate, Mother } from '@/domain'
import { dayFor } from '@/data'
import { formatTimeOfDay } from '@/lib/format'
import { toneForOutcome } from '@/rules'
import { StatusChip, strings } from '@/ui'
import { type HappenedItem, checkInReason, longWhen, reportKindLabel, reportReason, shortWhen, toneOfCheckIn } from './nurseView'
import { reportIcon } from './reportIcon'
import { nurseStrings as t } from './strings'

const h = t.happened

export interface WhatHappenedProps {
  items: readonly HappenedItem[]
  mother: Mother
  today: IsoDate
}

/**
 * "What happened": what has been going on, one line each, stated as facts with how long they
 * have lasted ("Low mood, 4 days in a row", "No check-in for 2 days"). Never a diagnosis: the
 * nurse decides what it means. The detail of each day is in "Her days" below. Nothing going on: no card.
 */
export function WhatHappened({ items, mother, today }: WhatHappenedProps) {
  if (items.length === 0) return null
  return (
    <section aria-labelledby="nurse-happened-heading" className="flex flex-col gap-1 rounded-card bg-card px-4 pt-3 pb-1 shadow-soft">
      <h3 id="nurse-happened-heading" className="font-heading text-lead">
        {h.heading}
      </h3>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((item) => (
          <Item key={item.key} item={item} mother={mother} today={today} />
        ))}
      </ul>
    </section>
  )
}

function Item({ item, mother, today }: { item: HappenedItem; mother: Mother; today: IsoDate }) {
  switch (item.kind) {
    case 'report': {
      const { report } = item
      const outcome = report.result.outcome
      return (
        <Line
          icon={reportIcon(report.kind)}
          title={reportKindLabel(report.kind)}
          meta={shortWhen(report.submittedAt, today)}
          chip={<StatusChip tone={toneForOutcome(outcome)} label={strings.outcome[outcome]} size="sm" className="text-small font-semibold" />}
        >
          <span>{reportReason(report)}</span>
          {report.callTappedAt && <CallTapped at={report.callTappedAt} />}
        </Line>
      )
    }
    case 'message':
      return (
        <Line icon={MessageCircleQuestion} title={h.asked} meta={shortWhen(item.message.at, today)}>
          <span className="font-semibold text-ink">“{item.message.text}”</span>
        </Line>
      )
    case 'low-run': {
      const first = item.checkIns[0]
      const last = item.checkIns.at(-1)
      return (
        <Line
          icon={MoonStar}
          title={h.lowRun(item.checkIns.length)}
          meta={first && last ? h.days(dayFor(mother, first.date), dayFor(mother, last.date)) : undefined}
        />
      )
    }
    case 'quiet':
      return (
        <Line icon={UserX} title={h.quiet(item.days)}>
          {item.lastAnswered?.answeredAt && <span>{h.lastCheckIn(t.checkIn[item.lastAnswered.status], longWhen(item.lastAnswered.answeredAt, today))}</span>}
          {item.texted.length > 0 && <span>{h.texted(item.texted.join(', '))}</span>}
          {item.checked.length > 0 && <span className="font-semibold text-ink">{h.checked(item.checked.join(', '))}</span>}
        </Line>
      )
    case 'check-in': {
      const { checkIn } = item
      const reason = checkInReason(checkIn)
      const outcome = checkIn.result?.outcome
      return (
        <Line
          icon={ClipboardList}
          title={h.todaysCheckIn}
          meta={checkIn.answeredAt ? shortWhen(checkIn.answeredAt, today) : undefined}
          chip={
            outcome && outcome !== 'okay' ? (
              <StatusChip tone={toneForOutcome(outcome)} label={strings.outcome[outcome]} size="sm" className="text-small font-semibold" />
            ) : (
              <StatusChip tone={toneOfCheckIn(checkIn.status)} label={t.checkIn[checkIn.status]} size="sm" className="text-small font-semibold" />
            )
          }
        >
          {reason !== t.row.todaysCheckIn && <span>{reason}</span>}
          {checkIn.callTappedAt && <CallTapped at={checkIn.callTappedAt} />}
        </Line>
      )
    }
  }
}

/** One thing that happened: an icon, what it is, a short line under it, and when on the right. */
function Line({ icon: Icon, title, meta, chip, children }: { icon: LucideIcon; title: string; meta?: string; chip?: ReactNode; children?: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-x-3 py-2.5">
      <Icon aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h4 className="font-body text-body font-semibold">{title}</h4>
          {chip}
        </div>
        {children && <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-body text-muted">{children}</p>}
      </div>
      {meta && <span className="pt-0.5 text-small whitespace-nowrap text-muted">{meta}</span>}
    </li>
  )
}

function CallTapped({ at }: { at: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
      <Phone aria-hidden="true" size={14} className="shrink-0" />
      {h.callTapped(formatTimeOfDay(at))}
    </span>
  )
}
