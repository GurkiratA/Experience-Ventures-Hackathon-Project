import { ChevronDown, ChevronUp, Radio } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { dayFor, useStore } from '@/data'
import type { QueueEntry } from '@/rules'
import { toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { StatusDot, cx } from '@/ui'
import {
  announcementFor,
  changedRows,
  historyOf,
  lastSevenDays,
  latestActionToday,
  openReportsOf,
  rowSignature,
  rowSummary,
  shortWhen,
} from './nurseView'
import { nurseStrings as t } from './strings'
import { useFlip } from './useFlip'
import { queueFor, type NurseQueue } from './useNurseQueue'

export interface NurseListProps {
  data: NurseQueue
  selectedId?: string
}

/** Fresh rows: mother id → a stamp that restarts the wash when she changes again. */
type Fresh = ReadonlyMap<string, number>

/**
 * The urgency list. Mothers who need her are listed in queue order under plain group
 * headings; mothers who are fine are counted. Live: a change from any tab re-sorts the
 * list, rows glide to their place, a soft wash fades, "New" stays until she opens the row,
 * and a polite announcement tells a screen reader what moved.
 */
export function NurseList({ data, selectedId }: NurseListProps) {
  const store = useStore()
  const { snapshot, today, split } = data
  const listRef = useRef<HTMLDivElement>(null)
  const selectedRef = useRef(selectedId)
  const [fresh, setFresh] = useState<Fresh>(new Map())
  const [announcement, setAnnouncement] = useState('')
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [showFine, setShowFine] = useState(false)
  const fineId = useId()
  useFlip(listRef)

  useEffect(() => {
    selectedRef.current = selectedId
  }, [selectedId])

  // Watch the store directly so a change is compared with the list the nurse was looking at.
  useEffect(() => {
    const signaturesOf = () => {
      const s = store.getSnapshot()
      const day = toIsoDate(store.now())
      return queueFor(s, day).map((entry) => {
        const open = openReportsOf(s.reports, s.nurseActions, entry.mother.id)
        const history = historyOf(s.checkIns, entry.mother.id)
        return { entry, signature: rowSignature(entry, open), what: rowSummary(entry, history, open, day).what }
      })
    }
    let before = new Map(signaturesOf().map((r) => [r.entry.mother.id, r.signature]))
    return store.subscribe(() => {
      const after = signaturesOf()
      const changes = changedRows(before, after)
      before = new Map(after.map((r) => [r.entry.mother.id, r.signature]))
      if (changes.length === 0) return
      setFresh((prev) => {
        const next = new Map(prev)
        for (const c of changes) {
          if (c.position !== null && c.motherId !== selectedRef.current) next.set(c.motherId, (prev.get(c.motherId) ?? 0) + 1)
        }
        return next
      })
      setAnnouncement(announcementFor(changes))
      setUpdatedAt(formatTimeOfDay(store.now().toISOString()))
    })
  }, [store])

  const markSeen = (motherId: string) =>
    setFresh((prev) => {
      if (!prev.has(motherId)) return prev
      const next = new Map(prev)
      next.delete(motherId)
      return next
    })

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    const links = [...(listRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-row]') ?? [])]
    if (links.length === 0) return
    const i = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (i < 0) return
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : e.key === 'ArrowDown' ? Math.min(links.length - 1, i + 1) : Math.max(0, i - 1)
    e.preventDefault()
    links[next]?.focus()
  }

  const row = (entry: QueueEntry, compact = false) => {
    const id = entry.mother.id
    const history = historyOf(snapshot.checkIns, id)
    const open = openReportsOf(snapshot.reports, snapshot.nurseActions, id)
    const summary = rowSummary(entry, history, open, today)
    const action = latestActionToday(snapshot.nurseActions, id, today)
    const also = [...summary.also]
    if (action) also.push(t.row.lastAction(t.actions.done[action.kind], shortWhen(action.at, today)))
    const stamp = fresh.get(id)
    const isNew = stamp !== undefined && id !== selectedId
    const selected = id === selectedId
    return (
      <li key={id} data-flip-id={id} className="relative">
        <Link
          to={`/nurse/mother/${id}`}
          state={{ focusPanel: true }}
          data-row={id}
          aria-current={selected ? 'page' : undefined}
          aria-label={t.row.label({
            name: entry.mother.name,
            day: t.day(dayFor(entry.mother, today)),
            word: summary.word,
            what: summary.what,
            when: summary.when,
            also,
            isNew,
          })}
          onClick={() => markSeen(id)}
          className={cx(
            'relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 overflow-hidden rounded-tile border bg-card px-4 text-ink no-underline',
            compact ? 'py-2' : 'py-3',
            'transition-[filter,box-shadow] hover:brightness-[.98]',
            selected ? 'border-plum shadow-[inset_0_0_0_1px_var(--plum)]' : 'border-line',
          )}
        >
          {stamp !== undefined && <span key={stamp} aria-hidden="true" className="nurse-row-wash pointer-events-none absolute inset-0" />}
          <span className="relative flex min-w-0 items-baseline gap-2">
            <span className="truncate font-heading text-body font-semibold">{entry.mother.name}</span>
            <span className="shrink-0 text-small text-muted">{t.day(dayFor(entry.mother, today))}</span>
          </span>
          <span className="relative text-right text-small whitespace-nowrap text-muted">{summary.when}</span>
          <span className="relative col-span-2 flex min-w-0 items-start gap-2 text-small">
            <StatusDot tone={entry.tone} size="sm" label="" className="mt-[3px]" />
            <span className="min-w-0">
              <span className="font-semibold">{summary.word}</span> · {summary.what}
            </span>
          </span>
          {!compact && (also.length > 0 || isNew) && (
            <span className="relative col-span-2 flex min-w-0 items-center justify-between gap-2 pl-[22px] text-small text-muted">
              <span className="min-w-0">{also.join(' · ')}</span>
              {isNew && (
                <span className="shrink-0 rounded-full bg-apricot px-2 text-small font-semibold text-on-accent">{t.row.new}</span>
              )}
            </span>
          )}
          {!compact && (
            <span aria-hidden="true" className="relative col-span-2 flex items-center gap-[3px] pt-1 pl-[22px]">
              {lastSevenDays(entry.mother, history, today).map(({ date, tone }) =>
                tone ? (
                  <StatusDot key={date} tone={tone} size="sm" label="" className="size-[11px]" />
                ) : (
                  <span key={date} className="inline-block size-[11px]" />
                ),
              )}
            </span>
          )}
        </Link>
      </li>
    )
  }

  return (
    <section
      id="nurse-list"
      aria-labelledby="nurse-list-heading"
      tabIndex={-1}
      className="flex w-[22rem] shrink-0 flex-col overflow-y-auto border-r border-line focus-visible:outline-offset-[-3px]"
    >
      <header className="flex flex-col gap-1 px-5 pt-6 pb-3">
        <h1 id="nurse-list-heading" className="font-heading text-heading">
          {t.heading}
        </h1>
        <p className="text-small text-muted">{t.intro}</p>
        <p className="flex items-center gap-1.5 text-small text-muted">
          <Radio aria-hidden="true" size={14} />
          {updatedAt ? t.live(updatedAt) : t.liveIdle}
        </p>
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </header>

      <div ref={listRef} onKeyDown={onKeyDown} className="flex flex-col gap-4 px-5 pb-6">
        {split.groups.map(({ group, entries }) => (
          <section key={group} aria-labelledby={`nurse-group-${group}`} className="flex flex-col gap-2">
            <h2 id={`nurse-group-${group}`} className="flex items-baseline gap-2 font-body text-small font-semibold text-muted">
              {t.groups[group]}
              <span className="font-normal">({entries.length})</span>
            </h2>
            <ol className="flex flex-col gap-2">{entries.map((e) => row(e))}</ol>
          </section>
        ))}

        <section aria-labelledby="nurse-group-fine" className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="nurse-group-fine" className="flex items-center gap-2 font-body text-small font-semibold text-ink">
              <StatusDot tone="okay" size="sm" label="" />
              {t.fine.count(split.fine.length)}
            </h2>
            {split.fine.length > 0 && (
              <button
                type="button"
                aria-expanded={showFine}
                aria-controls={fineId}
                onClick={() => setShowFine((v) => !v)}
                className="inline-flex min-h-8 items-center gap-1 rounded-button px-2 text-small font-semibold text-ink underline-offset-4 hover:underline"
              >
                {showFine ? t.fine.hide : t.fine.show}
                {showFine ? <ChevronUp aria-hidden="true" size={16} /> : <ChevronDown aria-hidden="true" size={16} />}
              </button>
            )}
          </div>
          <p className="text-small text-muted">{t.fine.detail}</p>
          <div id={fineId} hidden={!showFine}>
            {showFine && <ol className="flex flex-col gap-2">{split.fine.map((e) => row(e, true))}</ol>}
          </div>
        </section>
      </div>
    </section>
  )
}
