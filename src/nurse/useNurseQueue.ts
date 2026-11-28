import { useMemo } from 'react'
import type { IsoDate, Nurse } from '@/domain'
import { DEMO_IDS, nurseById, useSnapshot, useToday, type StoreSnapshot } from '@/data'
import { buildNurseQueue, type QueueEntry } from '@/rules'
import { buildLists, type NurseLists, type NurseRow } from './nurseView'

/** The signed-in nurse. Sign-in is a stand-in: the demo nurse is Priya. */
export const NURSE_ID = DEMO_IDS.priya

/** Her mothers, most urgent first, from a snapshot and a day. Pure, so the live listener can use it too. */
export function queueFor(snapshot: StoreSnapshot, today: IsoDate, nurseId: string = NURSE_ID): QueueEntry[] {
  const mothers = snapshot.mothers.filter((m) => m.nurseId === nurseId)
  return buildNurseQueue({ ...snapshot, mothers, today })
}

/** Her mothers in the three list groups. Pure. */
export function listsFor(snapshot: StoreSnapshot, today: IsoDate, nurseId: string = NURSE_ID): NurseLists {
  return buildLists({ ...snapshot, queue: queueFor(snapshot, today, nurseId), today })
}

export function allRows(lists: NurseLists): NurseRow[] {
  return [...lists.now, ...lists.today, ...lists.fine]
}

export interface NurseQueue {
  snapshot: StoreSnapshot
  today: IsoDate
  nurse: Nurse | undefined
  lists: NurseLists
}

/** Live: re-renders when this tab, another tab or the demo clock changes the data. */
export function useNurseQueue(): NurseQueue {
  const snapshot = useSnapshot()
  const today = useToday()
  return useMemo(() => ({ snapshot, today, nurse: nurseById(snapshot, NURSE_ID), lists: listsFor(snapshot, today) }), [snapshot, today])
}
