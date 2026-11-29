import type { LucideIcon } from 'lucide-react'
import { CalendarPlus, CheckCircle2, Hospital, MessageCircle, Phone, Send, Users } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, useId, useRef, useState } from 'react'
import type { CircleMember, CircleMessage, Mother, Nurse, NurseAction, NurseNudgeWording, Report } from '@/domain'
import { NURSE_NUDGE_WORDINGS } from '@/domain'
import { nurseNudgeLine, useNow, useStore } from '@/data'
import { formatTimeOfDay } from '@/lib/format'
import { Button, cx } from '@/ui'
import { CircleStatus } from './CirclePanel'
import { type NextStep as Step, type StepKind, actionWords, nudgeStatus, visitSlots } from './nurseView'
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
  /** Texts to her circle, for "Sam checked on her" after her nurse asks him. */
  messages: readonly CircleMessage[]
  /** Her latest nurse action today, shown as the done line under the buttons. */
  latest?: NurseAction
  /** "Message her": open the Messages card and its reply box (the only one on this screen). */
  onMessage: () => void
}

/** The steps that open a short form here; "message" goes to the Messages card instead. */
type FormKind = Exclude<StepKind, 'message'>

/**
 * "Next step": one recommended button, visibly the biggest, and at most two more, quiet.
 * Asking her circle is named with the people she lets her nurse text ("Ask Sam to check on her").
 * Each opens a short inline step ending in one "Done" (or "Send"), saved through the
 * store with the nurse's name and the demo-clock time; "Message her" opens the reply box
 * in Messages. What is done shows plainly under the buttons ("Texted Sam, 9:39 a.m.",
 * then "Sam checked on her"). A report leaves the top of the list only when the nurse's action answers it.
 */
export function NextStep({ mother, nurse, step, openReports, members, messages, latest, onMessage }: NextStepProps) {
  const [open, setOpen] = useState<FormKind | null>(null)
  const pick = (kind: StepKind) => (kind === 'message' ? onMessage() : setOpen(kind))
  const primary = step.primary
  const baseId = useId()
  const doneRef = useRef<HTMLParagraphElement>(null)
  const buttonId = (kind: StepKind) => `${baseId}-${kind}`
  const askNames = new Intl.ListFormat('en-CA', { type: 'conjunction' }).format(members.filter((m) => m.consent.canBeAskedToHelp).map((m) => m.name))
  const label = (kind: StepKind) => (kind === 'nudge' && askNames ? s.ask(askNames) : s.button[kind])
  const circle = latest ? nudgeStatus(latest, messages, members) : undefined
  const close = (kind: StepKind, saved = false) => {
    setOpen(null)
    // After saving, land on the done line; after cancelling, back on the button.
    requestAnimationFrame(() => (saved ? doneRef.current : document.getElementById(buttonId(kind)))?.focus())
  }

  return (
    <section aria-labelledby="nurse-step-heading" className="flex flex-col gap-3 rounded-card bg-card p-4 shadow-soft">
      <h3 id="nurse-step-heading" className="font-heading text-lead">
        {s.heading}
      </h3>

      {open ? (
        <StepForm
          kind={open}
          label={label(open)}
          mother={mother}
          nurse={nurse}
          openReports={openReports}
          members={members}
          onCancel={() => close(open)}
          onSaved={() => close(open, true)}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {primary ? (
            <StepButton id={buttonId(primary)} kind={primary} label={label(primary)} primary onClick={() => pick(primary)} />
          ) : (
            !latest && <p className="mr-2 text-body text-muted">{s.nothing}</p>
          )}
          {step.secondary.map((kind) => (
            <StepButton key={kind} id={buttonId(kind)} kind={kind} label={label(kind)} onClick={() => pick(kind)} />
          ))}
        </div>
      )}

      <p ref={doneRef} tabIndex={-1} role="status" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-body font-semibold empty:hidden">
        {latest &&
          (circle ? (
            <CircleStatus texted={circle.texted} at={latest.at} checked={circle.checked} />
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" size={18} className="shrink-0" />
              {s.doneAt(actionWords(latest), formatTimeOfDay(latest.at))}
            </span>
          ))}
      </p>
    </section>
  )
}

function StepButton({ id, kind, label, primary = false, onClick }: { id: string; kind: StepKind; label: string; primary?: boolean; onClick: () => void }) {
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
      {label}
    </button>
  )
}

interface StepFormProps {
  kind: FormKind
  /** The button's own words, as the form's name. */
  label: string
  mother: Mother
  nurse: Nurse
  openReports: readonly Report[]
  members: readonly CircleMember[]
  onCancel: () => void
  onSaved: () => void
}

function StepForm({ kind, label, mother, nurse, openReports, members, onCancel, onSaved }: StepFormProps) {
  const store = useStore()
  const now = useNow()
  const [slots] = useState(() => visitSlots(now))
  const [callOutcome, setCallOutcome] = useState<CallOutcome>('reached')
  const [slotId, setSlotId] = useState(slots[0]?.id ?? '')
  const [visitPlace, setVisitPlace] = useState<VisitPlace>('home')
  const [sendPlace, setSendPlace] = useState<SendInPlace>('obstetrical-triage')
  const [wording, setWording] = useState<NurseNudgeWording>(NURSE_NUDGE_WORDINGS[0])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const recipients = members.filter((m) => m.consent.canBeAskedToHelp)
  const names = recipients.map((m) => m.name).join(', ')
  const reportIds = openReports.map((r) => r.id)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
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

  const sends = kind === 'nudge'
  const disabled = busy || (kind === 'nudge' && recipients.length === 0)

  return (
    <form aria-label={label} onSubmit={submit} onKeyDown={onKeyDown} className="flex flex-col gap-4">
      {kind === 'call' && (
        <Choices legend={s.callWho(mother.name)} value={callOutcome} onChange={setCallOutcome} options={s.callOutcomes} autoFocus />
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
