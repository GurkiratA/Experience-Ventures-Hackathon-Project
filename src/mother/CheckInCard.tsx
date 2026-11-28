import { EyeOff } from 'lucide-react'
import type { RefObject } from 'react'
import { useRef, useState } from 'react'
import { checkInOn, useSnapshot, useStore, useToday } from '@/data'
import type { CheckInAnswer, CheckInStatus, Mother } from '@/domain'
import { CHECK_IN_ANSWERS } from '@/domain'
import { formatClockTime } from '@/lib/format'
import { toneForCheckIn } from '@/rules'
import { AnswerTile, AnswerTileGroup, Avatar, Button, StatusChip, checkInIcons, strings } from '@/ui'
import { audienceFor, joinNames } from './audience'
import { SEVERE_OR_UNSAFE_QUOTE } from './ruleQuotes'
import { motherStrings as t } from './strings'

/**
 * The daily one-tap check-in. It is also her mood answer: "How are you feeling
 * today?" covers body and mood, and a run of low answers is what tells her circle
 * (only people she allowed) and her nurse. After she answers she always sees who
 * can see it and what happens next.
 */
export function CheckInCard({ mother }: { mother: Mother }) {
  const snapshot = useSnapshot()
  const store = useStore()
  const today = useToday()
  const todays = checkInOn(snapshot, mother.id, today)
  const answered = todays && todays.status !== 'missed' ? todays.status : undefined
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string>()
  const nextRef = useRef<HTMLHeadingElement>(null)
  const showTiles = !answered || editing

  async function answer(a: CheckInAnswer) {
    setError(undefined)
    try {
      await store.submitCheckIn({ motherId: mother.id, answer: a })
      setEditing(false)
      requestAnimationFrame(() => nextRef.current?.focus())
    } catch (err) {
      console.error('mother.checkin.save: could not save the check-in', err)
      setError(t.checkIn.saveFailed('mother.checkin.save'))
    }
  }

  return (
    <section aria-labelledby="checkin-question" className="rounded-card bg-card p-5 text-ink shadow-soft">
      {showTiles ? (
        <>
          <h2 id="checkin-question" className="font-heading text-heading">
            {t.checkIn.question}
          </h2>
          <p className="mt-1 mb-4 text-body text-muted">{t.checkIn.hint}</p>
          <AnswerTileGroup label={t.checkIn.question} hideLabel>
            {CHECK_IN_ANSWERS.map((a) => (
              <AnswerTile
                key={a}
                label={strings.checkIn[a]}
                icon={checkInIcons[a]}
                tone={toneForCheckIn(a)}
                selected={answered === a}
                onClick={() => void answer(a)}
              />
            ))}
          </AnswerTileGroup>
        </>
      ) : (
        <>
          <h2 id="checkin-question" className="sr-only">
            {t.checkIn.question}
          </h2>
          <div className="flex items-center justify-between gap-3">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-lead text-muted">{t.checkIn.today}</span>
              <StatusChip tone={toneForCheckIn(answered)} label={strings.checkIn[answered]} size="lg" className="text-lead font-semibold" />
            </p>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {t.checkIn.change}
            </Button>
          </div>
          <WhatHappensNext mother={mother} answer={answered} headingRef={nextRef} />
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-tile border-2 border-ink p-4 text-body font-semibold">
          {error}
        </p>
      )}
    </section>
  )
}

function WhatHappensNext({
  mother,
  answer,
  headingRef,
}: {
  mother: Mother
  answer: Exclude<CheckInStatus, 'missed'>
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  const snapshot = useSnapshot()
  const who = audienceFor(snapshot, mother.id)
  const low = answer !== 'fine'
  return (
    <div className="mt-5 flex flex-col gap-4 border-t border-line pt-5">
      <h3 ref={headingRef} tabIndex={-1} className="font-heading text-lead focus:outline-none">
        {t.next.title}
      </h3>
      <ul className="flex flex-col gap-3">
        {who.nurse && (
          <li className="flex items-center gap-3">
            <Avatar name={who.nurse.name} tone="apricot" />
            <span className="text-body">{t.next.nurseReads(who.nurse.name, formatClockTime(who.nurse.readsBy))}</span>
          </li>
        )}
        {who.seeCheckIn.length > 0 ? (
          <li className="flex items-center gap-3">
            <Avatar name={who.seeCheckIn[0]!.name} tone="sage" />
            <span className="text-body">{t.next.circleSees(joinNames(who.seeCheckIn))}</span>
          </li>
        ) : (
          <li className="flex items-center gap-3">
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-line">
              <EyeOff size={20} />
            </span>
            <span className="text-body">{t.next.nobodyElse}</span>
          </li>
        )}
      </ul>

      {low && who.lowRunMet && (
        <div className="flex flex-col gap-1 rounded-tile border-2 border-apricot p-4">
          <p className="font-heading text-lead">{t.lowRun.title}</p>
          <p className="text-body">{t.lowRun.body}</p>
          {who.shareMood.length > 0 && <p className="text-body">{t.lowRun.circleNote(joinNames(who.shareMood))}</p>}
          {who.nurse && <p className="text-body">{t.lowRun.nurseSees(who.nurse.name)}</p>}
        </div>
      )}

      {low && <p className="text-body font-semibold">{t.next.checkBelow}</p>}
      {answer === 'not-fine' && (
        <p className="text-body text-muted">
          {t.next.unsafeIntro} “{SEVERE_OR_UNSAFE_QUOTE}”
        </p>
      )}
    </div>
  )
}
