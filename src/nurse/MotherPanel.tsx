import type { LucideIcon } from 'lucide-react'
import { CreditCard, Eye, StickyNote } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { circleOf, dayFor, unansweredMessageFor } from '@/data'
import { StatusChip } from '@/ui'
import { CirclePanel } from './CirclePanel'
import { HerWeek } from './HerWeek'
import { NextStep } from './NextStep'
import { NurseMessages } from './NurseMessages'
import { latestActionToday, nextStepFor, quietRunNudges, whatHappened, type NurseRow } from './nurseView'
import { nurseStrings as t } from './strings'
import type { NurseQueue } from './useNurseQueue'
import { WhatHappened } from './WhatHappened'

export interface MotherPanelProps {
  data: NurseQueue
  row: NurseRow
}

/**
 * One mother, opened beside the list. The top answers "what happened" and "what do I do":
 * her name and set-up chips, what she reported, and the one next step. Below: her week,
 * the messages with her, and her circle.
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
  const items = whatHappened({ row, checkIns: snapshot.checkIns, reports: snapshot.reports, messages: snapshot.messages, circle: members, today })
  const latest = latestActionToday(snapshot.nurseActions, mother.id, today)
  const circleTexted = quietRunNudges(row.entry, snapshot.checkIns, snapshot.messages, today).length > 0

  // Messages: one reply box for the whole panel. "Message her" opens it and asks for focus;
  // a new question from her opens it (set during render, not in an effect); it never closes by itself.
  const waitingId = unansweredMessageFor(snapshot, mother.id)?.id
  const [messagesOpen, setMessagesOpen] = useState(waitingId !== undefined)
  const [seenWaitingId, setSeenWaitingId] = useState(waitingId)
  const [focusReply, setFocusReply] = useState(0)
  if (waitingId !== seenWaitingId) {
    setSeenWaitingId(waitingId)
    if (waitingId) setMessagesOpen(true)
  }
  const openReply = () => {
    setMessagesOpen(true)
    setFocusReply((n) => n + 1)
  }

  const backToList = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    document.querySelector<HTMLElement>(`[data-row="${mother.id}"]`)?.focus()
  }

  return (
    <article aria-labelledby="nurse-mother-heading" onKeyDown={backToList} className="mx-auto flex w-full max-w-3xl flex-col">
      <a href="#nurse-list" className="sr-only focus:not-sr-only focus:m-3 focus:self-start focus:rounded-button focus:bg-card focus:px-3 focus:py-2">
        {t.backToList}
      </a>
      <header className="flex flex-col gap-1.5 px-5 pt-4 pb-3">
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
        <WhatHappened items={items} mother={mother} today={today} actions={snapshot.nurseActions} nurses={snapshot.nurses} />
        {nurse && (
          <NextStep
            key={mother.id}
            mother={mother}
            nurse={nurse}
            step={nextStepFor(row, circleTexted, members.some((m) => m.consent.canBeAskedToHelp))}
            openReports={row.openReports}
            members={members}
            latest={latest}
            onMessage={openReply}
          />
        )}
        <HerWeek mother={mother} today={today} checkIns={snapshot.checkIns} reports={snapshot.reports} actions={snapshot.nurseActions} nurses={snapshot.nurses} />
        {nurse && (
          <NurseMessages
            mother={mother}
            nurse={nurse}
            today={today}
            reportIds={row.openReports.map((r) => r.id)}
            open={messagesOpen}
            onToggle={() => setMessagesOpen((v) => !v)}
            focusRequest={focusReply}
          />
        )}
        <CirclePanel motherId={mother.id} today={today} members={members} messages={snapshot.messages} />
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
