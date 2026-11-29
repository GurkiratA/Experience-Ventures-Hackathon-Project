import { Check, ChevronDown, ChevronUp, CircleCheck, UserPlus } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { dayFor, useStore } from '@/data'
import { toIsoDate } from '@/lib/dates'
import { StatusDot, cx } from '@/ui'
import { announcementFor, changedRows, rowStates, type ListGroup, type NurseRow } from './nurseView'
import { nurseStrings as t } from './strings'
import { useFlip } from './useFlip'
import { allRows, listsFor, type NurseQueue } from './useNurseQueue'

export interface NurseListProps {
  data: NurseQueue
  selectedId?: string
}

/** Fresh rows: mother id → a stamp that restarts the wash when she changes again. */
type Fresh = ReadonlyMap<string, number>

/**
 * The list: "Needs you now", "Look today", and "Fine" folded to a count. One row per
 * mother: name, day, the status dot with a word, and one reason. Live: a change from
 * any tab re-sorts it, rows glide to their place, a soft wash fades, "New" stays until
 * she opens the row, and a polite announcement tells a screen reader what moved.
 */
export function NurseList({ data, selectedId }: NurseListProps) {
  const store = useStore()
  const { today, lists } = data
  const listRef = useRef<HTMLDivElement>(null)
  const selectedRef = useRef(selectedId)
  const [fresh, setFresh] = useState<Fresh>(new Map())
  const [announcement, setAnnouncement] = useState('')
  const [showFine, setShowFine] = useState(false)
  const fineId = useId()
  useFlip(listRef)

  useEffect(() => {
    selectedRef.current = selectedId
  }, [selectedId])

  // Keep the open mother in view inside the list (a new mother lands below the fold in "Fine").
  // Scrolls only this column: scrollIntoView would also move a /demo page around its frame.
  const sectionRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const box = sectionRef.current
    const row = selectedId ? box?.querySelector<HTMLElement>(`[data-row="${CSS.escape(selectedId)}"]`) : null
    if (!box || !row) return
    const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    const footer = box.querySelector<HTMLElement>('[data-list-footer]')?.offsetHeight ?? 0
    if (top < box.scrollTop) box.scrollTop = top - 16
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight - footer) box.scrollTop = top + row.offsetHeight - box.clientHeight + footer + 16
  }, [selectedId, lists])

  // Watch the store directly so a change is compared with the list the nurse was looking at.
  useEffect(() => {
    const rowsNow = () => allRows(listsFor(store.getSnapshot(), toIsoDate(store.now())))
    let before = rowStates(rowsNow())
    return store.subscribe(() => {
      const after = rowsNow()
      const changes = changedRows(before, after)
      before = rowStates(after)
      if (changes.length === 0) return
      setFresh((prev) => {
        const next = new Map(prev)
        for (const c of changes) {
          if ((c.position !== null || c.added) && c.motherId !== selectedRef.current) next.set(c.motherId, (prev.get(c.motherId) ?? 0) + 1)
        }
        return next
      })
      setAnnouncement(announcementFor(changes))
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

  const row = (r: NurseRow) => {
    const { mother } = r.entry
    const id = mother.id
    const stamp = fresh.get(id)
    const isNew = stamp !== undefined && id !== selectedId
    const selected = id === selectedId
    return (
      <li key={id} data-flip-id={id} className="relative">
        <Link
          to={`/nurse/mother/${id}`}
          state={{ focusPanel: true }}
          data-row={id}
          data-group={r.group}
          aria-current={selected ? 'page' : undefined}
          onClick={() => markSeen(id)}
          className={cx(
            'relative flex items-start gap-3 overflow-hidden rounded-tile border bg-card py-3 pr-3 pl-3.5 text-ink no-underline',
            'transition-[filter,box-shadow] hover:brightness-[.98]',
            selected ? 'border-plum shadow-[inset_0_0_0_1px_var(--plum)]' : 'border-line',
            r.done && !selected && 'bg-transparent',
          )}
        >
          {stamp !== undefined && <span key={stamp} aria-hidden="true" className="nurse-row-wash pointer-events-none absolute inset-0" />}
          {r.group === 'now' && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-urgent" />}
          <StatusDot tone={r.entry.tone} size="md" label="" className="relative mt-[3px]" />
          <span className="relative flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate font-heading text-lead leading-tight font-semibold">{mother.name}</span>
              <span className="shrink-0 text-small text-muted">{t.day(dayFor(mother, today))}</span>
              {r.when && <span className="ml-auto shrink-0 text-small whitespace-nowrap text-muted">{r.when}</span>}
            </span>
            <span className="flex min-w-0 items-start gap-1.5 text-small">
              <span className="shrink-0 font-semibold">{r.word}</span>
              <span aria-hidden="true" className="text-muted">
                ·
              </span>
              {r.done && <Check aria-hidden="true" size={14} className="mt-[3px] shrink-0" />}
              <span className="min-w-0">{r.reason}</span>
              {isNew && (
                <span className="ml-auto shrink-0 rounded-full bg-apricot px-2 text-small font-semibold text-on-accent">
                  {t.row.new}
                  <span className="sr-only"> {t.row.newDetail}</span>
                </span>
              )}
            </span>
          </span>
        </Link>
      </li>
    )
  }

  const selectedFine = lists.fine.find((r) => r.entry.mother.id === selectedId)

  return (
    <section
      ref={sectionRef}
      id="nurse-list"
      aria-labelledby="nurse-list-heading"
      tabIndex={-1}
      className="relative flex w-[23rem] shrink-0 flex-col overflow-y-auto border-r border-line focus-visible:outline-offset-[-3px]"
    >
      <header className="flex items-center justify-between gap-3 px-5 pt-6 pb-4">
        <h1 id="nurse-list-heading" className="font-heading text-heading">
          {t.heading}
        </h1>
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </header>

      <div ref={listRef} onKeyDown={onKeyDown} className="flex flex-1 flex-col gap-5 px-5 pb-4">
        <Group group="now" count={lists.now.length}>
          {lists.now.length > 0 ? (
            <ol className="flex flex-col gap-2">{lists.now.map(row)}</ol>
          ) : (
            <p className="flex items-center gap-2 px-1 text-body text-muted">
              <CircleCheck aria-hidden="true" size={18} className="shrink-0" />
              {t.nobodyNow}
            </p>
          )}
        </Group>

        {lists.today.length > 0 && (
          <Group group="today" count={lists.today.length}>
            <ol className="flex flex-col gap-2">{lists.today.map(row)}</ol>
          </Group>
        )}

        <section aria-labelledby="nurse-group-fine" className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="nurse-group-fine" className="flex items-center gap-2 font-heading text-lead">
              <StatusDot tone="okay" size="sm" label="" />
              {t.groups.fine}
              <span className="font-body text-body font-normal text-muted">{lists.fine.length}</span>
            </h2>
            {lists.fine.length > 0 && (
              <button
                type="button"
                aria-expanded={showFine}
                aria-controls={fineId}
                onClick={() => setShowFine((v) => !v)}
                className="inline-flex min-h-9 items-center gap-1 rounded-button px-2 text-small font-semibold text-ink underline-offset-4 hover:underline"
              >
                {showFine ? t.fineHide : t.fineShow}
                <span className="sr-only">{t.groups.fine}</span>
                {showFine ? <ChevronUp aria-hidden="true" size={16} /> : <ChevronDown aria-hidden="true" size={16} />}
              </button>
            )}
          </div>
          <div id={fineId}>
            {showFine ? (
              <ol className="flex flex-col gap-2">{lists.fine.map(row)}</ol>
            ) : (
              selectedFine && <ol className="flex flex-col gap-2">{row(selectedFine)}</ol>
            )}
          </div>
        </section>
      </div>

      <div data-list-footer className="sticky bottom-0 border-t border-line bg-ground px-5 py-3">
        <Link
          to="/nurse/add"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-button border border-line bg-card px-4 text-body font-semibold text-ink no-underline transition-[filter] hover:brightness-95"
        >
          <UserPlus aria-hidden="true" size={18} className="shrink-0" />
          {t.addMother}
        </Link>
      </div>
    </section>
  )
}

function Group({ group, count, children }: { group: Exclude<ListGroup, 'fine'>; count: number; children: ReactNode }) {
  return (
    <section aria-labelledby={`nurse-group-${group}`} className="flex flex-col gap-2">
      <h2 id={`nurse-group-${group}`} className="flex items-baseline gap-2 font-heading text-lead">
        {t.groups[group]}
        {count > 0 && <span className="font-body text-body font-normal text-muted">{count}</span>}
      </h2>
      {children}
    </section>
  )
}
