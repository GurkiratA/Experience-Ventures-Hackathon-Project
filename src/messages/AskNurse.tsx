import { ArrowLeft, Phone, SendHorizontal } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import {
  DEMO_LEAD_MOTHER_ID,
  firstName,
  hasUnreadNurseReply,
  motherById,
  nurseById,
  nurseThreadFor,
  useSnapshot,
  useStore,
  useToday,
} from '@/data'
import { formatClockTime } from '@/lib/format'
import { CARE_TEAM_LINE } from '@/mother/careTeam'
import { Button } from '@/ui'
import { messageStrings as t } from './strings'
import { MessageThread } from './Thread'

/**
 * `/mother/ask`: her messages with her nurse. She writes; a person on the nurse screen writes
 * every reply (nothing is generated). `?mother=` for another mother.
 */
export function AskNurse() {
  usePageTitle(t.pageTitle)
  const [params] = useSearchParams()
  const motherParam = params.get('mother')
  const snapshot = useSnapshot()
  const today = useToday()
  const store = useStore()
  const boxId = useId()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const mother = motherById(snapshot, motherParam ?? DEMO_LEAD_MOTHER_ID)
  const messages = mother ? nurseThreadFor(snapshot, mother.id) : []

  // Open on her screen means read: clears the mark on "Ask your nurse" at home, also for replies that arrive while she is here.
  const motherId = mother?.id
  const unread = motherId ? hasUnreadNurseReply(snapshot, motherId) : false
  useEffect(() => {
    if (!motherId || !unread) return
    store.markNurseMessagesRead({ motherId }).catch((e: unknown) => {
      console.warn(`AskNurse: could not mark messages read for ${motherId}`, e)
    })
  }, [store, motherId, unread])

  // Keep the newest message in view, inside this page only (scrollIntoView would also move a /demo parent page).
  const count = messages.length
  const seen = useRef(count)
  useLayoutEffect(() => {
    if (count === seen.current) return
    seen.current = count
    const root = document.scrollingElement
    if (root && root.scrollHeight > window.innerHeight) window.scrollTo({ top: root.scrollHeight })
  }, [count])

  if (!mother) {
    return (
      <Screen>
        <p className="py-6 text-body">{t.notFound}</p>
      </Screen>
    )
  }

  const nurse = nurseById(snapshot, mother.nurseId)
  const home = motherParam ? `/mother?mother=${encodeURIComponent(motherParam)}` : '/mother'
  const empty = text.trim() === ''

  async function send(event: FormEvent) {
    event.preventDefault()
    const body = text.trim()
    if (!body || sending || !mother) return
    setSending(true)
    setError(null)
    try {
      await store.sendNurseMessage({ motherId: mother.id, from: 'mother', text: body })
      setText('')
    } catch (e) {
      setError(t.notSent(e instanceof Error && e.message ? e.message : t.unknownError))
    } finally {
      setSending(false)
    }
  }

  return (
    <Screen>
      <Link
        to={home}
        className="-ml-2 inline-flex min-h-tap items-center gap-2 self-start rounded-button px-2 pr-4 text-lead font-semibold text-ink"
      >
        <ArrowLeft aria-hidden="true" size={24} className="shrink-0" />
        {t.home}
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-title">{t.heading}</h1>
        {nurse && <p className="text-body text-muted">{t.readsBy(nurse.name, formatClockTime(nurse.readsBy))}</p>}
      </header>
      <MessageThread
        messages={messages}
        viewer="mother"
        nurseName={nurse?.name}
        motherName={firstName(mother)}
        density="phone"
        today={today}
        label={t.threadLabel(nurse?.name)}
      />
      <form onSubmit={(e) => void send(e)} className="flex flex-col gap-3">
        <label htmlFor={boxId} className="sr-only">
          {t.boxLabel}
        </label>
        <textarea
          id={boxId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.boxPlaceholder}
          rows={2}
          className="min-h-tap w-full resize-y rounded-tile border-2 border-muted bg-card px-4 py-3 font-body text-lead text-ink placeholder:text-muted"
        />
        {error && (
          <p role="alert" className="text-body font-semibold text-ink">
            {error}
          </p>
        )}
        <Button type="submit" fullWidth icon={SendHorizontal} className="min-h-16" disabled={empty || sending}>
          {t.send}
        </Button>
      </form>
      <Button href={CARE_TEAM_LINE.href} variant="secondary" fullWidth icon={Phone} className="mt-auto">
        {t.urgentCall}
      </Button>
    </Screen>
  )
}

/** Phone-width page: misty ground, 16px gutters. */
function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh justify-center bg-ground font-body text-ink">
      <main className="flex min-h-dvh w-full max-w-[430px] flex-col gap-4 px-4 pt-3 pb-6">{children}</main>
    </div>
  )
}
