import { Send } from 'lucide-react'
import { type FormEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { IsoDate, Mother, Nurse } from '@/domain'
import { firstName, nurseThreadFor, useSnapshot, useStore } from '@/data'
import { MessageThread } from '@/messages'
import { Button } from '@/ui'
import { FoldCard } from './FoldCard'
import { recordNurseAction } from './recordAction'
import { nurseStrings as t } from './strings'

const m = t.messages

export interface NurseMessagesProps {
  mother: Mother
  nurse: Nurse
  today: IsoDate
  /** Open reports a reply answers: sending records "Messaged her" against them. */
  reportIds: readonly string[]
  open: boolean
  onToggle: () => void
  /** Changes when "Message her" asks for the reply box: it gets focus once open. */
  focusRequest: number
}

/**
 * "Ask your nurse", the nurse's end: the thread with her and the only reply box on the
 * nurse screen ("Message her" opens this one). A person writes every reply; the quick
 * replies only fill the box, the nurse still presses Send. A reply records "Messaged her".
 * Folded to one line with the message count; MotherPanel opens it while her question waits.
 */
export function NurseMessages({ mother, nurse, today, reportIds, open, onToggle, focusRequest }: NurseMessagesProps) {
  const store = useStore()
  const snapshot = useSnapshot()
  const thread = nurseThreadFor(snapshot, mother.id)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fieldId = useId()
  const name = firstName(mother)
  const threadRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  // "Message her" opened the card: land in the reply box (after the card is shown).
  useEffect(() => {
    if (focusRequest > 0) fieldRef.current?.focus()
  }, [focusRequest])

  // Keep the newest message in view inside the thread box only (never moves the page or a /demo parent).
  useLayoutEffect(() => {
    const box = threadRef.current
    if (box && open) box.scrollTop = box.scrollHeight
  }, [thread.length, open])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setError(null)
    setBusy(true)
    const why = (err: unknown) => (err instanceof Error ? err.message : String(err))
    try {
      await store.sendNurseMessage({ motherId: mother.id, from: 'nurse', nurseId: nurse.id, text })
      setText('')
    } catch (err) {
      setError(m.error(why(err)))
      setBusy(false)
      return
    }
    // Sent: record it as her next step done, so her row counts as handled.
    try {
      await recordNurseAction(store, { motherId: mother.id, nurseId: nurse.id, kind: 'messaged', reportIds })
    } catch (err) {
      setError(m.notRecorded(why(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FoldCard
      title={m.heading}
      summary={
        thread.length > 0 && (
          <>
            <span aria-hidden="true">{thread.length}</span>
            <span className="sr-only">{m.count(thread.length)}</span>
          </>
        )
      }
      open={open}
      onToggle={onToggle}
    >
      {thread.length > 0 && (
        <div ref={threadRef} className="max-h-44 overflow-y-auto border-b border-line pb-3">
          <MessageThread
            messages={thread}
            viewer="nurse"
            nurseName={nurse.name}
            motherName={name}
            density="compact"
            today={today}
            label={m.label(name)}
          />
        </div>
      )}
      <form onSubmit={send} className="flex flex-col gap-2">
        <div role="group" aria-label={m.quick} className="flex flex-wrap gap-2">
          {m.quickReplies.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setText(q)}
              className="min-h-9 rounded-full border border-line bg-ground px-3 text-small font-semibold text-ink hover:border-muted"
            >
              {q}
            </button>
          ))}
        </div>
        <label htmlFor={fieldId} className="sr-only">
          {m.reply(name)}
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id={fieldId}
            ref={fieldRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder={m.placeholder}
            className="min-w-0 flex-1 resize-y rounded-button border border-muted bg-card px-3 py-2 text-body text-ink placeholder:text-muted"
          />
          <Button type="submit" size="compact" icon={Send} disabled={busy || !text.trim()}>
            {m.send}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-small font-semibold">
            {error}
          </p>
        )}
      </form>
    </FoldCard>
  )
}
