import type { NurseAction, NurseActionKind } from '@/domain'
import type { Store } from '@/data'

export interface RecordNurseActionInput {
  motherId: string
  nurseId: string
  kind: NurseActionKind
  /** Care-team record. She and her circle never see it. */
  note?: string
  /** Words on her phone. Absent keeps the action off her screen. */
  noteToMother?: string
  /** Open reports this decision answers. Empty leaves every report open. */
  reportIds: readonly string[]
}

/**
 * Save one nurse decision through the store. Answering several open reports saves one
 * action per report (the store links an action to one report); only the first carries
 * her message, so she sees it once. Returns the saved rows in order.
 */
export async function recordNurseAction(store: Pick<Store, 'addNurseAction'>, input: RecordNurseActionInput): Promise<NurseAction[]> {
  const { motherId, nurseId, kind, note, noteToMother, reportIds } = input
  const base = { motherId, nurseId, kind, ...(note ? { note } : {}) }
  if (reportIds.length === 0) return [await store.addNurseAction({ ...base, ...(noteToMother ? { noteToMother } : {}) })]
  const saved: NurseAction[] = []
  for (const [i, reportId] of reportIds.entries()) {
    saved.push(await store.addNurseAction({ ...base, reportId, ...(i === 0 && noteToMother ? { noteToMother } : {}) }))
  }
  return saved
}
