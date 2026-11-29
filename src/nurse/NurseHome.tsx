import { MousePointerClick } from 'lucide-react'
import { Route, Routes, useMatch, useParams } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import { Avatar, Logo } from '@/ui'
import { MotherPanel } from './MotherPanel'
import { NurseList } from './NurseList'
import { Ready } from './Ready'
import { Setup } from './Setup'
import { nurseStrings as t } from './strings'
import { allRows, type NurseQueue, useNurseQueue } from './useNurseQueue'
import './nurse.css'

/**
 * `/nurse`: what a postpartum nurse following many discharged mothers sees, at laptop
 * width. A plum rail, the list, and the open mother beside it (`/nurse/mother/:id`),
 * or set-up (`/nurse/add`, then `/nurse/mother/:id/ready`). Everything is read live from the store.
 */
export function NurseHome() {
  usePageTitle(t.pageTitle)
  const data = useNurseQueue()
  const selectedId = useMatch('/nurse/mother/:motherId/*')?.params.motherId

  return (
    <div className="relative flex h-dvh overflow-hidden bg-ground font-body text-small text-ink">
      <a
        href="#nurse-list"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-button focus:bg-card focus:px-3 focus:py-2"
      >
        {t.skipToList}
      </a>
      <Rail data={data} />
      <main className="flex min-w-0 flex-1">
        <NurseList data={data} selectedId={selectedId} />
        <div className="relative min-w-0 flex-1 overflow-y-auto">
          <Routes>
            <Route index element={<EmptyPanel />} />
            <Route path="add" element={<Setup />} />
            <Route path="mother/:motherId" element={<SelectedMother data={data} />} />
            <Route path="mother/:motherId/ready" element={<SelectedMother data={data} ready />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function Rail({ data }: { data: NurseQueue }) {
  return (
    <nav aria-label={t.pageTitle} className="flex w-16 shrink-0 flex-col items-center justify-between bg-sheet py-6 text-on-sheet">
      <Logo variant="mark" height={34} />
      {data.nurse && (
        <span title={t.nurseName(data.nurse.name)} className="flex flex-col items-center gap-1">
          <Avatar name={data.nurse.name} tone="apricot" className="size-9 text-body" />
          <span className="sr-only">{t.nurseName(data.nurse.name)}</span>
        </span>
      )}
    </nav>
  )
}

function SelectedMother({ data, ready = false }: { data: NurseQueue; ready?: boolean }) {
  const { motherId = '' } = useParams()
  const row = allRows(data.lists).find((r) => r.entry.mother.id === motherId)
  if (!row) {
    return (
      <p role="alert" className="m-6 rounded-tile border border-line bg-card px-4 py-3">
        {t.notFound(motherId)}
      </p>
    )
  }
  if (ready) return <Ready mother={row.entry.mother} />
  return <MotherPanel key={motherId} data={data} row={row} />
}

function EmptyPanel() {
  return (
    <section className="flex h-full items-center justify-center p-10">
      <h2 className="flex items-center gap-3 font-heading text-heading text-muted">
        <MousePointerClick aria-hidden="true" size={28} />
        {t.empty}
      </h2>
    </section>
  )
}
