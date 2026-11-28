import type { LucideIcon } from 'lucide-react'
import { CalendarPlus, CheckCheck, Hospital, Phone, Users } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, type ReactNode, useId, useState } from 'react'
import type { CircleMember, Mother, Nurse, NurseActionKind, Report } from '@/domain'
import { useNow, useStore } from '@/data'
import { formatTimeOfDay } from '@/lib/format'
import { Button, cx } from '@/ui'
import { healthWordsIn, visitSlots } from './nurseView'
import { type CallOutcome, type SendInPlace, type VisitPlace, nurseStrings as t } from './strings'
import { recordNurseAction } from './recordAction'

const a = t.actions

const KINDS: { kind: NurseActionKind; icon: LucideIcon }[] = [
  { kind: 'called', icon: Phone },
  { kind: 'booked-visit', icon: CalendarPlus },
  { kind: 'sent-in', icon: Hospital },
  { kind: 'asked-circle', icon: Users },
  { kind: 'reviewed', icon: CheckCheck },
]

export interface ActionPanelProps {
  mother: Mother
  nurse: Nurse
  openReports: readonly Report[]
  /** Her circle; only people she allowed can be picked for a task. */
  members: readonly CircleMember[]
}

interface Saved {
  what: string
  when: string
  sheSees?: string
}

/**
 * The nurse's actions. Each opens a short form, shows what she will see on her phone
 * (editable, or cleared to keep it off her screen), and saves through the store with
 * the nurse's name and the demo-clock time. Nothing is closed or decided by software:
 * a report leaves the top of the list only when the nurse says this action answers it.
 */
export function ActionPanel({ mother, nurse, openReports, members }: ActionPanelProps) {
  const [open, setOpen] = useState<NurseActionKind | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const baseId = useId()
  const formId = `${baseId}-form`
  const buttonId = (kind: NurseActionKind) => `${baseId}-${kind}`

  const close = (kind: NurseActionKind) => {
    setOpen(null)
    document.getElementById(buttonId(kind))?.focus()
  }

  return (
    <section aria-label={a.heading} className="flex flex-col gap-3">
      <div role="group" aria-label={a.heading} className="sticky top-0 z-10 -mx-6 flex flex-wrap gap-2 bg-ground px-6 py-3">
        {KINDS.map(({ kind, icon: Icon }) => (
          <button
            key={kind}
            type="button"
            id={buttonId(kind)}
            aria-expanded={open === kind}
            aria-controls={open === kind ? formId : undefined}
            onClick={() => {
              setSaved(null)
              setOpen(open === kind ? null : kind)
            }}
            className={cx(
              'inline-flex min-h-10 items-center gap-1.5 rounded-button border px-3 text-small font-semibold transition-[filter] hover:brightness-95',
              open === kind ? 'border-primary bg-primary text-on-primary' : 'border-line bg-card text-ink',
            )}
          >
            <Icon aria-hidden="true" size={16} className="shrink-0" />
            {a.button[kind]}
          </button>
        ))}
      </div>

      {open && (
        <ActionForm
          key={open}
          id={formId}
          kind={open}
          mother={mother}
          nurse={nurse}
          openReports={openReports}
          members={members}
          onCancel={() => close(open)}
          onSaved={(s) => {
            setSaved(s)
            close(open)
          }}
        />
      )}

      <div role="status" aria-live="polite">
        {saved && (
          <p className="rounded-tile border border-line bg-card px-4 py-2.5 text-small">
            <span className="font-semibold">{a.saved(saved.what, saved.when, t.rail.signedInAs(nurse.name))}</span>
            {saved.sheSees && <span className="block text-muted">{a.savedSheSees(saved.sheSees)}</span>}
          </p>
        )}
      </div>
    </section>
  )
}

interface ActionFormProps {
  id: string
  kind: NurseActionKind
  mother: Mother
  nurse: Nurse
  openReports: readonly Report[]
  members: readonly CircleMember[]
  onCancel: () => void
  onSaved: (saved: Saved) => void
}

function ActionForm({ id, kind, mother, nurse, openReports, members, onCancel, onSaved }: ActionFormProps) {
  const store = useStore()
  const now = useNow()
  const titleId = useId()
  const [slots] = useState(() => visitSlots(now))
  const helpers = members.filter((m) => m.consent.canBeAskedToHelp)
  const notAllowed = members.filter((m) => !m.consent.canBeAskedToHelp)

  const [callOutcome, setCallOutcome] = useState<CallOutcome>('reached')
  const [slotId, setSlotId] = useState(slots[0]?.id ?? '')
  const [visitPlace, setVisitPlace] = useState<VisitPlace>('home')
  const [sendPlace, setSendPlace] = useState<SendInPlace>('obstetrical-triage')
  const [helperId, setHelperId] = useState(helpers[0]?.id ?? '')
  const [task, setTask] = useState('')
  const [answersChoice, setAnswersChoice] = useState<boolean | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const slot = slots.find((s) => s.id === slotId) ?? slots[0]
  const helper = helpers.find((h) => h.id === helperId)
  const leaks = healthWordsIn(task)

  // What the care-team record says, and the default words on her phone; both follow the choices above.
  let record: string | undefined
  let defaultMessage: string
  switch (kind) {
    case 'called':
      record = a.record.called(a.callOutcomes[callOutcome])
      defaultMessage = callOutcome === 'reached' ? a.toMother.calledReached(nurse.name) : a.toMother.calledNoAnswer(nurse.name)
      break
    case 'booked-visit':
      record = a.record.bookedVisit(a.visitPlaces[visitPlace], slot?.label ?? '')
      defaultMessage = a.toMother.bookedVisit(nurse.name, a.placeInMessage[visitPlace], slot?.label.toLowerCase() ?? '')
      break
    case 'sent-in':
      record = a.record.sentIn(a.sendPlaces[sendPlace])
      defaultMessage = a.toMother.sentIn(nurse.name, a.placeInMessage[sendPlace])
      break
    case 'asked-circle':
      record = helper && task.trim() ? a.record.askedCircle(helper.name, task.trim()) : undefined
      defaultMessage = helper && task.trim() ? a.toMother.askedCircle(nurse.name, helper.name, task.trim()) : ''
      break
    case 'reviewed':
      record = undefined
      defaultMessage = openReports.length > 0 ? a.toMother.reviewedReport(nurse.name) : a.toMother.reviewedCheckIns(nurse.name)
      break
  }
  const sheSees = message ?? defaultMessage
  const defaultAnswers = openReports.length > 0 && kind !== 'asked-circle' && !(kind === 'called' && callOutcome === 'no-answer')
  const answers = answersChoice ?? defaultAnswers

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (kind === 'asked-circle') {
      if (!helper) return setError(a.circleNoHelpers)
      if (!task.trim()) return setError(a.taskEmpty)
      if (leaks.length > 0) return setError(a.healthWords(leaks.map((w) => `"${w}"`).join(', ')))
    }
    setBusy(true)
    try {
      if (kind === 'asked-circle' && helper) {
        await store.addCircleTask({ motherId: mother.id, memberId: helper.id, createdBy: nurse.id, text: task.trim() })
      }
      const savedActions = await recordNurseAction(store, {
        motherId: mother.id,
        nurseId: nurse.id,
        kind,
        note: [record, note.trim()].filter(Boolean).join(' · ') || undefined,
        noteToMother: sheSees.trim() || undefined,
        reportIds: answers ? openReports.map((r) => r.id) : [],
      })
      const first = savedActions[0]
      onSaved({ what: a.done[kind], when: first ? formatTimeOfDay(first.at) : '', sheSees: sheSees.trim() || undefined })
    } catch (err) {
      setError(a.error(err instanceof Error ? err.message : String(err)))
      setBusy(false)
    }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCancel()
    }
  }

  return (
    <form
      id={id}
      aria-labelledby={titleId}
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className="flex flex-col gap-4 rounded-card border border-line bg-card p-5 shadow-soft"
    >
      <h3 id={titleId} className="font-heading text-lead">
        {a.title[kind]} <span className="font-body text-small font-normal text-muted">· {mother.name}</span>
      </h3>

      {kind === 'called' && (
        <Choices legend={a.callOutcome} name="call" value={callOutcome} onChange={setCallOutcome} options={a.callOutcomes} autoFocus />
      )}

      {kind === 'booked-visit' && (
        <>
          <Choices
            legend={a.visitWhen}
            name="slot"
            value={slotId}
            onChange={setSlotId}
            options={Object.fromEntries(slots.map((s) => [s.id, s.label]))}
            autoFocus
          />
          <Choices legend={a.visitWhere} name="place" value={visitPlace} onChange={setVisitPlace} options={a.visitPlaces} />
          <p className="text-small text-muted">{a.visitStandIn}</p>
        </>
      )}

      {kind === 'sent-in' && <Choices legend={a.sendWhere} name="send" value={sendPlace} onChange={setSendPlace} options={a.sendPlaces} autoFocus />}

      {kind === 'asked-circle' && (
        <>
          {helpers.length > 0 ? (
            <Choices
              legend={a.circleWho}
              name="helper"
              value={helperId}
              onChange={setHelperId}
              options={Object.fromEntries(helpers.map((h) => [h.id, `${h.name} · ${t.circle.relationship[h.relationship]}`]))}
              autoFocus
            />
          ) : (
            <p className="text-small font-semibold">{a.circleNoHelpers}</p>
          )}
          {notAllowed.map((m) => (
            <p key={m.id} className="-mt-2 text-small text-muted">
              {t.circle.noTasks(m.name)}
            </p>
          ))}
          <TaskField task={task} onTask={setTask} leaks={leaks} />
        </>
      )}

      {openReports.length > 0 && (
        <label className="flex items-start gap-2 text-small">
          <input
            type="checkbox"
            checked={answers}
            onChange={(e) => setAnswersChoice(e.target.checked)}
            autoFocus={kind === 'reviewed'}
            className="mt-0.5 size-4 accent-[var(--plum)]"
          />
          <span>{a.answersReports(openReports.length)}</span>
        </label>
      )}

      <Field label={a.noteToMother} hint={a.noteToMotherHint}>
        {(fieldId, hintId) => (
          <textarea
            id={fieldId}
            aria-describedby={hintId}
            value={sheSees}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            className="w-full resize-y rounded-button border border-muted bg-card px-3 py-2 text-small text-ink"
          />
        )}
      </Field>

      <Field label={a.note} hint={a.noteHint}>
        {(fieldId, hintId) => (
          <textarea
            id={fieldId}
            aria-describedby={hintId}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="w-full resize-y rounded-button border border-muted bg-card px-3 py-2 text-small text-ink"
          />
        )}
      </Field>

      {error && (
        <p role="alert" className="rounded-button border border-plum px-3 py-2 text-small font-semibold">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="compact" disabled={busy}>
          {a.submit[kind]}
        </Button>
        <Button variant="quiet" size="compact" onClick={onCancel}>
          {a.cancel}
        </Button>
      </div>
    </form>
  )
}

function Field({ label, hint, children }: { label: string; hint: string; children: (id: string, hintId: string) => ReactNode }) {
  const id = useId()
  const hintId = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-small font-semibold">
        {label}
      </label>
      {children(id, hintId)}
      <p id={hintId} className="text-small text-muted">
        {hint}
      </p>
    </div>
  )
}

function Choices<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  autoFocus,
}: {
  legend: string
  name: string
  value: T
  onChange: (v: T) => void
  options: Record<T, string>
  autoFocus?: boolean
}) {
  const id = useId()
  const entries = Object.entries(options) as [T, string][]
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-small font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {entries.map(([key, label]) => (
          <label
            key={key}
            className={cx(
              'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-button border px-3 text-small',
              key === value ? 'border-plum font-semibold' : 'border-line',
            )}
          >
            <input
              type="radio"
              name={`${id}-${name}`}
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

function TaskField({ task, onTask, leaks }: { task: string; onTask: (v: string) => void; leaks: string[] }) {
  const id = useId()
  const hintId = useId()
  const warnId = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-semibold">
        {a.circleTask}
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={a.circleTask}>
        {a.circlePresets.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={task === p}
            onClick={() => onTask(p)}
            className={cx(
              'min-h-9 rounded-full border px-3 text-small',
              task === p ? 'border-plum bg-ground font-semibold' : 'border-line bg-card',
            )}
          >
            {p}
          </button>
        ))}
      </div>
      <input
        id={id}
        type="text"
        value={task}
        placeholder={a.circleCustom}
        onChange={(e) => onTask(e.target.value)}
        aria-describedby={`${hintId} ${warnId}`}
        aria-invalid={leaks.length > 0 || undefined}
        className="min-h-10 w-full rounded-button border border-muted bg-card px-3 text-small text-ink placeholder:text-muted"
      />
      <p id={hintId} className="text-small text-muted">
        {a.circleTaskHint}
      </p>
      <p id={warnId} aria-live="polite" className="text-small font-semibold">
        {leaks.length > 0 ? a.healthWords(leaks.map((w) => `"${w}"`).join(', ')) : ''}
      </p>
    </div>
  )
}
