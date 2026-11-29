import type { LucideIcon } from 'lucide-react'
import { CreditCard, Eye, StickyNote } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { circleOf, dayFor, unansweredMessageFor } from '@/data'
import { StatusChip } from '@/ui'
import { Areas } from './Areas'
import { HerWeek } from './HerWeek'
import { NextStep } from './NextStep'
import { NurseMessages } from './NurseMessages'
import { areasFor, historyOf, latestActionToday, nextStepFor, quietRunNudges, reportsOn, whatHappened, type NurseRow } from './nurseView'
import { nurseStrings as t } from './strings'
import type { NurseQueue } from './useNurseQueue'
import { WhatHappened } from './WhatHappened'

export interface MotherPanelProps {
  data: NurseQueue
  row: NurseRow
}

/**
 * One mother, opened beside the list, around four questions. The top fits the stage without
 * scrolling: what is wrong and what is okay right now (her areas), what has been going on (facts
 * with how long they have lasted), and the one next step. Below: her days, to dig into, and the
 * messages with her (above her days while a question waits or a reply is being written).
 */
export function MotherPanel({ data, row }: MotherPanelProps) {
  const { snapshot, today, nurse } = data
  const { mother } = row.entry
  const headingRef = useRef<HTMLHeadingElement>(null)
  const location = useLocation()
  const focusPanel = (location.state as { focusPanel?: boolean } | null)?.focusPanel === true

  // Opened from the list: move focus here so a keyboard user lands on her name.
  useEffect(() => {
    if (focusPanel) headingRef.current?.focus()
  }, [focusPanel, location.key])

  const members = circleOf(snapshot, mother.id)
  const items = whatHappened({ row, checkIns: snapshot.checkIns, messages: snapshot.messages, circle: members, today })
  const lastCheckIn = [...historyOf(snapshot.checkIns, mother.id)].reverse().find((c) => c.answeredAt)
  const areaReports = lastCheckIn ? [...reportsOn(snapshot.reports, mother.id, lastCheckIn.date), ...row.openReports] : row.openReports
  const areas = areasFor({ checkIn: lastCheckIn, reports: [...new Set(areaReports)], lowRun: row.entry.flags.includes('low-run') })
  const latest = latestActionToday(snapshot.nurseActions, mother.id, today)
  const circleTexted = quietRunNudges(row.entry, snapshot.checkIns, snapshot.messages, today).length > 0

  // Messages: one reply box for the whole panel. It moves up above her days while her question
  // waits or once "Message her" is pressed (set during render, not in an effect), and stays there.
  const waitingId = unansweredMessageFor(snapshot, mother.id)?.id
  const [messagesUp, setMessagesUp] = useState(waitingId !== undefined)
  const [seenWaitingId, setSeenWaitingId] = useState(waitingId)
  const [focusReply, setFocusReply] = useState(0)
  if (waitingId !== seenWaitingId) {
    setSeenWaitingId(waitingId)
    if (waitingId) setMessagesUp(true)
  }
  const openReply = () => {
    setMessagesUp(true)
    setFocusReply((n) => n + 1)
  }

  const messages = nurse && (
    <NurseMessages key="messages" mother={mother} nurse={nurse} today={today} reportIds={row.openReports.map((r) => r.id)} focusRequest={focusReply} />
  )
  const days = (
    <HerWeek
      key="days"
      mother={mother}
      today={today}
      checkIns={snapshot.checkIns}
      reports={snapshot.reports}
      actions={snapshot.nurseActions}
      nurses={snapshot.nurses}
      messages={snapshot.messages}
      circle={members}
    />
  )

  const backToList = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    document.querySelector<HTMLElement>(`[data-row="${mother.id}"]`)?.focus()
  }

  return (
    <article aria-labelledby="nurse-mother-heading" onKeyDown={backToList} className="mx-auto flex w-full max-w-3xl flex-col">
      <a href="#nurse-list" className="sr-only focus:not-sr-only focus:m-3 focus:self-start focus:rounded-button focus:bg-card focus:px-3 focus:py-2">
        {t.backToList}
      </a>
      <header className="flex flex-col gap-1 px-5 pt-4 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id="nurse-mother-heading" ref={headingRef} tabIndex={-1} className="font-heading text-title focus-visible:outline-none">
            {mother.name}
          </h2>
          {row.group !== 'fine' && !row.done && <StatusChip tone={row.entry.tone} label={row.word} className="text-lead font-semibold" size="lg" />}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-body">
          <span className="font-semibold">{t.day(dayFor(mother, today))}</span>
          <span aria-hidden="true" className="text-muted">
            ·
          </span>
          <span>{t.panel.birthType[mother.birthType]}</span>
          {(mother.watch?.length || mother.note || mother.cardHandedOver) && (
            <ul aria-label={t.panel.watchLabel} className="ml-1 flex flex-wrap gap-1.5">
              {mother.watch?.map((w) => (
                <Chip key={w} icon={Eye}>
                  {t.panel.watch[w]}
                </Chip>
              ))}
              {mother.note && (
                <Chip icon={StickyNote} title={mother.note}>
                  <span className="max-w-[16rem] truncate">{mother.note}</span>
                </Chip>
              )}
              {mother.cardHandedOver && <Chip icon={CreditCard}>{t.ready.card}</Chip>}
            </ul>
          )}
        </div>
      </header>

      <div className="flex flex-col gap-3 px-5 pb-5">
        <Areas mother={mother} today={today} areas={areas} checkIn={lastCheckIn} />
        <WhatHappened items={items} mother={mother} today={today} />
        {nurse && (
          <NextStep
            key={mother.id}
            mother={mother}
            nurse={nurse}
            step={nextStepFor(row, circleTexted, members.some((m) => m.consent.canBeAskedToHelp))}
            openReports={row.openReports}
            members={members}
            messages={snapshot.messages}
            latest={latest}
            onMessage={openReply}
          />
        )}
        {/* Keyed siblings: moving Messages up keeps the same box (and a half-written reply). */}
        {messagesUp ? [messages, days] : [days, messages]}
      </div>
    </article>
  )
}

function Chip({ icon: Icon, title, children }: { icon: LucideIcon; title?: string; children: ReactNode }) {
  return (
    <li title={title} className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-line bg-card px-2.5 text-small font-semibold">
      <Icon aria-hidden="true" size={14} className="shrink-0" />
      {children}
    </li>
  )
}
