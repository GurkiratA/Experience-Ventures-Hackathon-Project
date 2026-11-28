import { Keyboard, ListOrdered, MousePointerClick } from 'lucide-react'
import { Link, Route, Routes, useMatch, useParams } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import { formatClockTime } from '@/lib/format'
import { Logo } from '@/ui'
import { MotherPanel } from './MotherPanel'
import { NurseList } from './NurseList'
import { nurseStrings as t } from './strings'
import { type NurseQueue, useNurseQueue } from './useNurseQueue'
import './nurse.css'

/**
 * `/nurse`: what a postpartum nurse following many discharged mothers sees, at laptop
 * width. Plum rail, the urgency list, and the open mother beside it
 * (`/nurse/mother/:motherId`). Everything is read live from the store.
 */
export function NurseHome() {
  usePageTitle(t.pageTitle)
  const data = useNurseQueue()
  const selectedId = useMatch('/nurse/mother/:motherId')?.params.motherId

  return (
    <div className="flex h-dvh overflow-hidden bg-ground font-body text-small text-ink">
      <a
        href="#nurse-list"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-button focus:bg-card focus:px-3 focus:py-2"
      >
        {t.skipToList}
      </a>
      <Rail data={data} />
      <main className="flex min-w-0 flex-1">
        <NurseList data={data} selectedId={selectedId} />
        <div className="min-w-0 flex-1 overflow-y-auto">
          <Routes>
            <Route index element={<EmptyPanel />} />
            <Route path="mother/:motherId" element={<SelectedMother data={data} />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function Rail({ data }: { data: NurseQueue }) {
  const { nurse, split } = data
  return (
    <nav
      aria-label={t.rail.nav}
      className="flex w-16 shrink-0 flex-col items-center gap-6 bg-sheet px-2 py-6 text-on-sheet xl:w-52 xl:items-stretch xl:px-5"
    >
      <span className="hidden xl:block">
        <Logo variant="on-dark" height={30} />
      </span>
      <span className="xl:hidden">
        <Logo variant="mark" height={32} />
      </span>
      <Link
        to="/nurse"
        aria-current="page"
        className="flex items-center gap-2 rounded-button bg-on-sheet/10 p-2 text-body font-semibold text-on-sheet no-underline xl:px-3"
      >
        <ListOrdered aria-hidden="true" size={18} className="shrink-0" />
        <span className="sr-only xl:not-sr-only">{t.rail.list}</span>
      </Link>
      <dl className="hidden flex-col gap-1 text-small text-on-sheet-muted xl:flex">
        <dt className="sr-only">{t.rail.list}</dt>
        <dd className="font-semibold text-on-sheet">{t.rail.needYou(split.listedCount)}</dd>
        <dd>{t.rail.fine(split.fine.length)}</dd>
      </dl>
      {nurse && (
        <div className="mt-auto hidden flex-col gap-1 text-small xl:flex">
          <p className="font-semibold text-on-sheet">{t.rail.signedInAs(nurse.name)}</p>
          <p className="text-on-sheet-muted">{t.rail.readsBy(formatClockTime(nurse.readsBy))}</p>
          <p className="pt-2 text-on-sheet-muted">{t.rail.fictional}</p>
        </div>
      )}
    </nav>
  )
}

function SelectedMother({ data }: { data: NurseQueue }) {
  const { motherId = '' } = useParams()
  const entry = data.queue.find((e) => e.mother.id === motherId)
  if (!entry) {
    return (
      <p role="alert" className="m-6 rounded-tile border border-line bg-card px-4 py-3">
        {t.notFound(motherId)}
      </p>
    )
  }
  return <MotherPanel key={motherId} data={data} entry={entry} />
}

function EmptyPanel() {
  return (
    <section aria-labelledby="nurse-empty-heading" className="flex h-full items-center justify-center p-10">
      <div className="flex max-w-sm flex-col gap-3 text-muted">
        <MousePointerClick aria-hidden="true" size={28} className="text-ink" />
        <h2 id="nurse-empty-heading" className="font-heading text-heading text-ink">
          {t.empty.title}
        </h2>
        <p className="text-body">{t.empty.body}</p>
        <p className="flex items-start gap-2 text-small">
          <Keyboard aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          {t.empty.keys}
        </p>
      </div>
    </section>
  )
}
