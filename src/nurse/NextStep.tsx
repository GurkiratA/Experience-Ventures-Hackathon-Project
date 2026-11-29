import type { LucideIcon } from 'lucide-react'
import { CalendarPlus, CheckCircle2, Hospital, MessageCircle, Phone, Send, Users } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react'
import type { CircleMember, Mother, Nurse, NurseAction, NurseNudgeWording, Report } from '@/domain'
import { NURSE_NUDGE_WORDINGS } from '@/domain'
import { firstName, nurseNudgeLine, useNow, useStore } from '@/data'
import { formatTimeOfDay } from '@/lib/format'
import { Button, cx } from '@/ui'
import { type NextStep as Step, type StepKind, visitSlots } from './nurseView'
import { recordNurseAction } from './recordAction'
import { type CallOutcome, type SendInPlace, type VisitPlace, nurseStrings as t } from './strings'

const s = t.step

const ICONS: Record<StepKind, LucideIcon> = {
  call: Phone,
  message: MessageCircle,
  nudge: Users,
  visit: CalendarPlus,
  'send-in': Hospital,
}

export interface NextStepProps {
  mother: Mother
  nurse: Nurse
  step: Step
  openReports: readonly Report[]
  /** Her circle: only people she allowed her nurse to text get a nudge. */
  members: readonly CircleMember[]
  /** Her latest nurse action today, shown as the done line. */
  latest?: NurseAction
}

/**
 * "Next step": one recommended button, visibly the biggest, and at most two more.
 * Each opens a short inline step ending in one "Done" (or "Send"), saved through the
 * store with the nurse's name and the demo-clock time. A report leaves the top of the
 * list only when the nurse's action answers it.
 */
export function NextStep({ mother, nurse, step, openReports, members, latest }: NextStepProps) {
  const [open, setOpen] = useState<StepKind | null>(null)
  const [sent, setSent] = useState<{ motherId: string; text: string } | null>(null)
  const baseId = useId()
  const doneRef = useRef<HTMLParagraphElement>(null)
  const buttonId = (kind: StepKind) => `${baseId}-${kind}`
  const close = (kind: StepKind, saved = false) => {
    setOpen(null)
    // After saving, land on the done line; after cancelling, back on the button.
    requestAnimationFrame(() => (saved ? doneRef.current : document.getElementById(buttonId(kind)))?.focus())
  }

  return (
    <section aria-labelledby="nurse-step-heading" className="flex flex-col gap-3 rounded-card bg-card p-4 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id="nurse-step-heading" className="font-heading text-lead">
          {s.heading}
        </h3>
        <p ref={doneRef} tabIndex={-1} role="status" className="flex items-center gap-1.5 text-small font-semibold">
          {latest && (
            <>
              <CheckCircle2 aria-hidden="true" size={16} className="shrink-0" />
              {s.doneLine(latest.note ? `${t.done[latest.kind]}: ${latest.note}` : t.done[latest.kind], t.nurseName(nurse.name), formatTimeOfDay(latest.at))}
            </>
          )}
        </p>
      </div>

      {open ? (
        <StepForm
          kind={open}
          mother={mother}
          nurse={nurse}
          openReports={openReports}
          members={members}
          sentText={sent?.motherId === mother.id ? sent.text : null}
          onSent={(text) => setSent({ motherId: mother.id, text })}
          onCancel={() => close(open)}
          onSaved={() => {
            setSent(null)
            close(open, true)
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {step.primary ? (
            <StepButton id={buttonId(step.primary)} kind={step.primary} primary onClick={() => setOpen(step.primary)} />
          ) : (
            !latest && <p className="mr-2 text-body text-muted">{s.nothing}</p>
          )}
          {step.secondary.map((kind) => (
            <StepButton key={kind} id={buttonId(kind)} kind={kind} onClick={() => setOpen(kind)} />
          ))}
        </div>
      )}
    </section>
  )
}

function StepButton({ id, kind, primary = false, onClick }: { id: string; kind: StepKind; primary?: boolean; onClick: () => void }) {
  const Icon = ICONS[kind]
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-button font-semibold transition-[filter] hover:brightness-95',
        primary ? 'min-h-14 bg-primary px-7 text-lead text-on-primary' : 'min-h-11 border border-line bg-card px-4 text-body text-ink',
      )}
    >
      <Icon aria-hidden="true" size={primary ? 22 : 18} className="shrink-0" />
      {s.button[kind]}
    </button>
  )
}

interface StepFormProps {
  kind: StepKind
  mother: Mother
  nurse: Nurse
  openReports: readonly Report[]
  members: readonly CircleMember[]
  sentText: string | null
  onSent: (text: string) => void
  onCancel: () => void
  onSaved: () => void
}

function StepForm({ kind, mother, nurse, openReports, members, sentText, onSent, onCancel, onSaved }: StepFormProps) {
  const store = useStore()
  const now = useNow()
  const [slots] = useState(() => visitSlots(now))
  const [callOutcome, setCallOutcome] = useState<CallOutcome>('reached')
  const [slotId, setSlotId] = useState(slots[0]?.id ?? '')
  const [visitPlace, setVisitPlace] = useState<VisitPlace>('home')
  const [sendPlace, setSendPlace] = useState<SendInPlace>('obstetrical-triage')
  const [wording, setWording] = useState<NurseNudgeWording>(NURSE_NUDGE_WORDINGS[0])
  const [text, setText] = useState(sentText ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const messageSent = sentText !== null
  const name = firstName(mother)
  const recipients = members.filter((m) => m.consent.canBeAskedToHelp)
  const names = recipients.map((m) => m.name).join(', ')
  const reportIds = openReports.map((r) => r.id)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (kind === 'message' && !text.trim()) return
    setBusy(true)
    try {
      const base = { motherId: mother.id, nurseId: nurse.id }
      switch (kind) {
        case 'call':
          await recordNurseAction(store, {
            ...base,
            kind: 'called',
            note: callOutcome === 'no-answer' ? s.callOutcomes['no-answer'] : undefined,
            noteToMother: callOutcome === 'reached' ? s.toMother.calledReached(nurse.name) : s.toMother.calledNoAnswer(nurse.name),
            reportIds: callOutcome === 'reached' ? reportIds : [],
          })
          break
        case 'message':
          if (!messageSent) {
            await store.sendNurseMessage({ ...base, from: 'nurse', text })
            onSent(text)
          }
          await recordNurseAction(store, { ...base, kind: 'messaged', reportIds })
          break
        case 'nudge':
          await store.nudgeCircle({ ...base, wording, noteToMother: s.toMother.nudged(nurse.name, names) })
          break
        case 'visit': {
          const slot = slots.find((x) => x.id === slotId) ?? slots[0]!
          await recordNurseAction(store, {
            ...base,
            kind: 'booked-visit',
            note: s.record.bookedVisit(s.visitPlaces[visitPlace], slot.label),
            noteToMother: s.toMother.bookedVisit(nurse.name, s.placeInMessage[visitPlace], slot.label.toLowerCase()),
            reportIds,
          })
          break
        }
        case 'send-in':
          await recordNurseAction(store, {
            ...base,
            kind: 'sent-in',
            note: s.sendPlaces[sendPlace],
            noteToMother: s.toMother.sentIn(nurse.name, s.placeInMessage[sendPlace]),
            reportIds,
          })
          break
      }
      onSaved()
    } catch (err) {
      setError(s.error(err instanceof Error ? err.message : String(err)))
      setBusy(false)
    }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    onCancel()
  }

  const sends = kind === 'message' || kind === 'nudge'
  const disabled = busy || (kind === 'message' && !text.trim()) || (kind === 'nudge' && recipients.length === 0)

  return (
    <form aria-label={s.button[kind]} onSubmit={submit} onKeyDown={onKeyDown} className="flex flex-col gap-4">
      {kind === 'call' && (
        <Choices legend={s.callWho(mother.name)} value={callOutcome} onChange={setCallOutcome} options={s.callOutcomes} autoFocus />
      )}
      {kind === 'message' && (
        <div className="flex flex-col gap-2">
          <Chips label={t.messages.quick} options={t.messages.quickReplies} onPick={(quick) => !messageSent && setText(quick)} />
          <textarea
            aria-label={s.messageLabel(name)}
            value={text}
            readOnly={messageSent}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            autoFocus
            className="w-full resize-y rounded-button border border-muted bg-card px-3 py-2 text-body text-ink"
          />
        </div>
      )}
      {kind === 'nudge' && (
        <>
          <Choices
            legend={s.nudgeWhich}
            value={wording}
            onChange={setWording}
            options={Object.fromEntries(NURSE_NUDGE_WORDINGS.map((w) => [w, nurseNudgeLine(w, mother)])) as Record<NurseNudgeWording, string>}
            autoFocus
          />
          <p className="flex items-center gap-2 text-body font-semibold">
            <Users aria-hidden="true" size={18} className="shrink-0" />
            {recipients.length > 0 ? s.nudgeTo(names) : s.nudgeNobody}
          </p>
        </>
      )}
      {kind === 'visit' && (
        <>
          <Choices legend={s.visitWhen} value={slotId} onChange={setSlotId} options={Object.fromEntries(slots.map((x) => [x.id, x.label]))} autoFocus />
          <Choices legend={s.visitWhere} value={visitPlace} onChange={setVisitPlace} options={s.visitPlaces} />
        </>
      )}
      {kind === 'send-in' && <Choices legend={s.sendWhere} value={sendPlace} onChange={setSendPlace} options={s.sendPlaces} autoFocus />}

      {error && (
        <p role="alert" className="rounded-button border border-plum px-3 py-2 text-small font-semibold">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="compact" icon={sends ? Send : CheckCircle2} disabled={disabled} className="min-h-12 px-6 text-lead">
          {sends ? s.send : s.done}
        </Button>
        <Button variant="quiet" size="compact" onClick={onCancel}>
          {s.cancel}
        </Button>
      </div>
    </form>
  )
}

function Choices<T extends string>({
  legend,
  value,
  onChange,
  options,
  autoFocus,
}: {
  legend: string
  value: T
  onChange: (v: T) => void
  options: Record<T, string>
  autoFocus?: boolean
}) {
  const name = useId()
  const entries = Object.entries(options) as [T, string][]
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-body font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {entries.map(([key, label]) => (
          <label
            key={key}
            className={cx(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-button border px-3 text-body',
              key === value ? 'border-plum font-semibold shadow-[inset_0_0_0_1px_var(--plum)]' : 'border-line',
            )}
          >
            <input
              type="radio"
              name={name}
              value={key}
              checked={key === value}
              onChange={() => onChange(key)}
              autoFocus={autoFocus && key === value}
              className="size-4 accent-[var(--plum)]"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Chips({ label, options, onPick }: { label: string; options: readonly string[]; onPick: (v: string) => void }): ReactNode {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onPick(o)}
          className="min-h-9 rounded-full border border-line bg-ground px-3 text-small font-semibold text-ink hover:border-muted"
        >
          {o}
        </button>
      ))}
    </div>
  )
}
